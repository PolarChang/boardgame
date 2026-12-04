#!/usr/bin/env node
/**
 * Ephemeral local relay for "Free Google -> Local Ollama -> Stop".
 * Stores ONLY minimal job metadata & draft output with short TTL (never stores full transcripts).
 * Designed with the same HTTP contract as a Cloudflare Workers Free relay.
 */
import http from "node:http";
import crypto from "node:crypto";

const HOST = process.env.RADAR_RELAY_HOST || "127.0.0.1";
const PORT = Number(process.env.RADAR_RELAY_PORT || 3045);
const TOKEN = (process.env.RADAR_RELAY_TOKEN || "").trim();
const JOB_TTL_MS = Number(process.env.RADAR_RELAY_TTL_MS || 15 * 60 * 1000);
const WORKER_HEARTBEAT_TTL_MS = Number(process.env.RADAR_WORKER_TTL_MS || 15_000);

const jobs = new Map();
let lastWorkerHeartbeat = 0;
let activeJobId = null;
let totalDispatched = 0;

function purgeExpired() {
  const now = Date.now();
  for (const [id, job] of jobs.entries()) {
    if (job.expiresAt <= now) {
      if (activeJobId === id) activeJobId = null;
      jobs.delete(id);
    }
  }
}

function isWorkerOnline() {
  return Date.now() - lastWorkerHeartbeat <= WORKER_HEARTBEAT_TTL_MS;
}

function isAuthorized(req) {
  if (!TOKEN) return true;
  const auth = req.headers.authorization || "";
  return auth === `Bearer ${TOKEN}`;
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 256_000) throw new Error("PAYLOAD_TOO_LARGE");
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  purgeExpired();
  const url = new URL(req.url || "/", `http://${HOST}:${PORT}`);
  const path = url.pathname;

  if (path === "/health" && req.method === "GET") {
    return sendJson(res, 200, {
      ok: true,
      workerOnline: isWorkerOnline(),
      totalDispatched,
      activeJobs: jobs.size,
    });
  }

  if (!isAuthorized(req)) {
    return sendJson(res, 401, { error: "未授權的轉送請求。" });
  }

  try {
    // Worker heartbeat (PC actively reaches out; no open router ports needed)
    if (path === "/worker/heartbeat" && req.method === "POST") {
      lastWorkerHeartbeat = Date.now();
      return sendJson(res, 200, { ok: true, workerOnline: true });
    }

    // Enqueue a job from website API
    if (path === "/jobs" && req.method === "POST") {
      const body = await readJson(req);
      const videoId = typeof body.videoId === "string" ? body.videoId.trim() : "";
      const canonicalUrl = typeof body.canonicalUrl === "string" ? body.canonicalUrl.trim() : "";
      if (!/^[\w-]{11}$/.test(videoId) || !canonicalUrl) {
        return sendJson(res, 400, { error: "無效的 YouTube 影片識別碼。" });
      }

      // Deduplicate active or running job for the same videoId
      for (const existing of jobs.values()) {
        if (existing.videoId === videoId && (existing.status === "queued" || existing.status === "running")) {
          return sendJson(res, 200, {
            jobId: existing.jobId,
            deduplicated: true,
            status: existing.status,
            progress: existing.progress,
          });
        }
      }

      if (!isWorkerOnline()) {
        return sendJson(res, 503, {
          code: "WORKER_OFFLINE",
          error: "本機目前未連線。",
        });
      }

      const jobId = `job_${crypto.randomBytes(6).toString("hex")}`;
      const now = Date.now();
      const job = {
        jobId,
        videoId,
        canonicalUrl,
        status: "queued",
        progress: "已排入本機佇列，等待本機領取",
        draftText: undefined,
        error: undefined,
        model: undefined,
        createdAt: now,
        expiresAt: now + JOB_TTL_MS,
      };
      jobs.set(jobId, job);
      totalDispatched += 1;
      return sendJson(res, 201, {
        jobId,
        deduplicated: false,
        status: job.status,
        progress: job.progress,
      });
    }

    // Worker claims strictly 1 job at a time
    if (path === "/jobs/claim" && req.method === "POST") {
      lastWorkerHeartbeat = Date.now();
      if (activeJobId && jobs.has(activeJobId) && jobs.get(activeJobId).status === "running") {
        return sendJson(res, 200, { job: null });
      }
      for (const job of jobs.values()) {
        if (job.status === "queued") {
          job.status = "running";
          job.progress = "本機已領取，準備讀取合法字幕";
          activeJobId = job.jobId;
          return sendJson(res, 200, {
            job: {
              jobId: job.jobId,
              videoId: job.videoId,
              canonicalUrl: job.canonicalUrl,
            },
          });
        }
      }
      return sendJson(res, 200, { job: null });
    }

    // Job status polling or worker progress/completion update
    const jobMatch = path.match(/^\/jobs\/([\w-]{4,64})$/);
    if (jobMatch) {
      const job = jobs.get(jobMatch[1]);
      if (!job) {
        return sendJson(res, 404, { error: "找不到任務或已過期清除。" });
      }
      if (req.method === "GET") {
        return sendJson(res, 200, {
          jobId: job.jobId,
          videoId: job.videoId,
          canonicalUrl: job.canonicalUrl,
          status: job.status,
          progress: job.progress,
          draftText: job.draftText,
          error: job.error,
          model: job.model,
        });
      }
      if (req.method === "PATCH") {
        lastWorkerHeartbeat = Date.now();
        const body = await readJson(req);
        if (typeof body.progress === "string") job.progress = body.progress.slice(0, 120);
        if (typeof body.status === "string" && ["running", "completed", "failed", "stopped"].includes(body.status)) {
          job.status = body.status;
          if (body.status !== "running" && activeJobId === job.jobId) activeJobId = null;
        }
        if (typeof body.draftText === "string") job.draftText = body.draftText;
        if (typeof body.error === "string") job.error = body.error;
        if (typeof body.model === "string") job.model = body.model;
        job.expiresAt = Date.now() + JOB_TTL_MS;
        return sendJson(res, 200, { ok: true });
      }
    }

    return sendJson(res, 404, { error: "Not found" });
  } catch (err) {
    return sendJson(res, 500, { error: err instanceof Error ? err.message : "Relay error" });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`RADAR_RELAY_READY http://${HOST}:${PORT}`);
});
