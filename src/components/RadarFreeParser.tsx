"use client";

import { useEffect, useRef, useState } from "react";
import { source } from "@/lib/overseas-radar";

type ActiveJob = {
  jobId: string;
  videoId: string;
  canonicalUrl: string;
  message: string;
  progress: string;
};

type Props = {
  onImportDraft: (draftText: string, canonicalUrl: string) => void;
};

const ACTIVE_JOB_KEY = "boardgame.overseas.activeJob.v1";
const field = "block w-full rounded border border-grid-line bg-parchment-light p-3";
const button = "min-h-11 rounded border border-grid-line px-3 py-2 font-medium";

function tsToSeconds(ts: string): number {
  const parts = ts.split(":").map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return parts[0] * 60 + parts[1];
}

function buildJumpUrl(canonicalUrl: string, ts: string): string {
  try {
    const parsed = source(canonicalUrl);
    if (!parsed.key.startsWith("yt:")) return canonicalUrl;
    const videoId = parsed.key.slice(3);
    const sec = tsToSeconds(ts);
    return `https://www.youtube.com/watch?v=${videoId}&t=${sec}s`;
  } catch {
    return canonicalUrl;
  }
}

export default function RadarFreeParser({ onImportDraft }: Props) {
  const [rawUrl, setRawUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [progressText, setProgressText] = useState("");
  const [providerLabel, setProviderLabel] = useState("");
  const [draftText, setDraftText] = useState("");
  const [resolvedUrl, setResolvedUrl] = useState("");
  const [activeJob, setActiveJob] = useState<ActiveJob | null>(null);
  const inFlightRef = useRef(false);

  // Resume active local job on page reload without re-pasting or re-dispatching
  useEffect(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_JOB_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved) as ActiveJob;
      if (parsed?.jobId && parsed?.canonicalUrl) {
        setActiveJob(parsed);
        setRawUrl(parsed.canonicalUrl);
        setResolvedUrl(parsed.canonicalUrl);
        setProviderLabel("本機 Ollama（重整後續接進度）");
        setStatusText(parsed.message || "已切換到本機 Ollama 處理中…");
        setProgressText(parsed.progress || "本機處理中…");
      }
    } catch {
      // ignore corrupted local job cache
    }
  }, []);

  // Poll active local job
  useEffect(() => {
    if (!activeJob) return;
    let cancelled = false;

    async function poll() {
      if (!activeJob || cancelled) return;
      try {
        const res = await fetch(`/api/radar/parse/${encodeURIComponent(activeJob.jobId)}`, {
          cache: "no-store",
        });
        const data = (await res.json()) as {
          status?: string;
          progress?: string;
          draftText?: string;
          error?: string;
          canonicalUrl?: string;
          model?: string;
        };
        if (cancelled) return;
        if (data.status === "completed" && data.draftText) {
          localStorage.removeItem(ACTIVE_JOB_KEY);
          setActiveJob(null);
          setDraftText(data.draftText);
          setResolvedUrl(data.canonicalUrl || activeJob.canonicalUrl);
          setProviderLabel(`本機 Ollama（${data.model || "local"}）`);
          setProgressText(data.progress || "本機整理完成");
          setStatusText("已由本機 Ollama 產生繁中草稿（玩法項目仍待人工核對，未自動公開）。");
        } else if (data.status === "failed" || data.status === "stopped") {
          localStorage.removeItem(ACTIVE_JOB_KEY);
          setActiveJob(null);
          setProgressText("已停止");
          setStatusText(data.error || "本機處理已停止，未使用付費服務。");
        } else {
          setProgressText(data.progress || "本機處理中…");
        }
      } catch {
        if (!cancelled) {
          setProgressText("等待轉送服務回應…");
        }
      }
    }

    poll();
    const timer = setInterval(poll, 2000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [activeJob]);

  async function handleSubmit() {
    if (inFlightRef.current || submitting) return;

    // Step 1: Validate YouTube URL locally BEFORE calling any service.
    let canonicalUrl = "";
    try {
      const parsed = source(rawUrl);
      if (!parsed.key.startsWith("yt:")) {
        throw new Error("目前僅支援公開 YouTube 影片網址（請貼上 youtube.com 或 youtu.be 連結）。");
      }
      canonicalUrl = parsed.url;
    } catch (err) {
      setStatusText(err instanceof Error ? err.message : "請貼上有效的公開 YouTube 網址。");
      setProgressText("");
      return;
    }

    // If same video is already active locally, do not re-dispatch
    if (activeJob && activeJob.canonicalUrl === canonicalUrl) {
      setStatusText("同一支影片已在處理中，請稍候，不會重複派送。");
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);
    setDraftText("");
    setProviderLabel("");
    setProgressText("檢查免費路徑中…");
    setStatusText("");

    try {
      const res = await fetch("/api/radar/parse", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: canonicalUrl }),
      });
      const data = (await res.json()) as {
        status?: string;
        provider?: string;
        draftText?: string;
        model?: string;
        message?: string;
        reason?: string;
        jobId?: string;
        progress?: string;
        video?: { videoId: string; canonicalUrl: string };
      };

      if (data.status === "completed" && data.draftText) {
        setProviderLabel(`免費 Google（${data.model || "google-free"}）`);
        setDraftText(data.draftText);
        setResolvedUrl(data.video?.canonicalUrl || canonicalUrl);
        setProgressText("完成");
        setStatusText(data.message || "已由免費 Google 產生繁中草稿（玩法仍待人工核對，未自動公開）。");
      } else if (data.status === "local_queued" && data.jobId) {
        const nextJob: ActiveJob = {
          jobId: data.jobId,
          videoId: data.video?.videoId || "",
          canonicalUrl: data.video?.canonicalUrl || canonicalUrl,
          message: data.message || "已切換到本機 Ollama 處理。",
          progress: data.progress || "等待本機領取任務",
        };
        localStorage.setItem(ACTIVE_JOB_KEY, JSON.stringify(nextJob));
        setActiveJob(nextJob);
        setResolvedUrl(nextJob.canonicalUrl);
        setProviderLabel("已切換到本機 Ollama");
        setStatusText(nextJob.message);
        setProgressText(nextJob.progress);
      } else {
        setProviderLabel("已停止（未使用付費服務）");
        setProgressText("已停止");
        setStatusText(data.reason || "本次已停止，未使用付費服務。");
      }
    } catch {
      setProviderLabel("已停止（未使用付費服務）");
      setProgressText("已停止");
      setStatusText("無法連線到整理服務。本次已停止，未使用付費服務。");
    } finally {
      setSubmitting(false);
      inFlightRef.current = false;
    }
  }

  return (
    <section
      aria-label="免費影片草稿整理"
      className="space-y-3 rounded-lg border border-grid-line p-4"
    >
      <h3 className="text-xl font-bold">貼上 YouTube 網址整理草稿</h3>
      <p className="text-sm">
        本階段 Google 解析已停用，直接由地端讀取公開字幕 → 本機 Ollama 整理繁中草稿 → 停止。不切付費 API，草稿只留本機、玩法標註待人工核對。
      </p>
      <label className="block">
        公開 YouTube 影片網址
        <input
          type="url"
          className={field}
          placeholder="https://www.youtube.com/watch?v=..."
          value={rawUrl}
          onChange={(e) => setRawUrl(e.target.value)}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={button}
          disabled={submitting}
          onClick={handleSubmit}
        >
          {submitting ? "送出中…" : "開始免費整理"}
        </button>
        {resolvedUrl && (
          <a className="inline-flex min-h-11 items-center underline" href={resolvedUrl}>
            跳回原片 ↗
          </a>
        )}
      </div>
      {providerLabel && <p className="text-sm font-semibold">目前路徑：{providerLabel}</p>}
      {progressText && <p className="text-sm">進度：{progressText}</p>}
      {statusText && (
        <p aria-live="polite" data-testid="radar-free-status" className="text-sm">
          {statusText}
        </p>
      )}
      {draftText && (
        <div className="space-y-2 rounded border border-grid-line p-3">
          <p className="text-sm font-semibold">繁中草稿（未自動公開，玩法請人工核對）</p>
          <ul data-testid="radar-free-draft" className="space-y-2 text-sm">
            {draftText
              .split("\n")
              .filter(Boolean)
              .map((line, idx) => {
                const match = line.match(/^((?:\d+:)?\d{1,3}:\d{2})\s+(.*)$/);
                if (!match) {
                  return (
                    <li key={idx} className="whitespace-pre-wrap break-words">
                      {line}
                    </li>
                  );
                }
                const [, ts, rest] = match;
                return (
                  <li key={idx} className="whitespace-pre-wrap break-words">
                    <a
                      className="mr-2 inline-block font-mono font-semibold underline"
                      href={buildJumpUrl(resolvedUrl || rawUrl, ts)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {ts} ↗
                    </a>
                    <span>{rest}</span>
                  </li>
                );
              })}
          </ul>
          <button
            type="button"
            className={button}
            onClick={() => onImportDraft(draftText, resolvedUrl || rawUrl)}
          >
            存成本機字幕摘記草稿
          </button>
        </div>
      )}
    </section>
  );
}
