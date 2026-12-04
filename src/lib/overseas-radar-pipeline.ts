import { source } from "./overseas-radar";

export type RadarPipelineConfig = {
  googleEnabled?: boolean;
  googleApiKey?: string;
  googleBillingCheckUrl?: string;
  googleFreeParseUrl?: string;
  relayBaseUrl?: string;
  relayToken?: string;
  timeoutMs?: number;
};

export type ValidatedYouTubeVideo = {
  videoId: string;
  canonicalUrl: string;
  at: number;
};

export type RadarParseResult =
  | {
      status: "completed";
      provider: "google_free";
      video: ValidatedYouTubeVideo;
      draftText: string;
      model: string;
      message: string;
      googleCalls: number;
      localDispatches: number;
    }
  | {
      status: "local_queued";
      provider: "local_ollama";
      video: ValidatedYouTubeVideo;
      jobId: string;
      deduplicated: boolean;
      progress: string;
      googleReason: string;
      message: string;
      googleCalls: number;
      localDispatches: number;
    }
  | {
      status: "stopped";
      provider: "none";
      video?: ValidatedYouTubeVideo;
      reason: string;
      code:
        | "INVALID_URL"
        | "WORKER_OFFLINE"
        | "RELAY_UNAVAILABLE"
        | "RELAY_NOT_CONFIGURED";
      googleCalls: number;
      localDispatches: number;
    };

export type RadarJobStatus = {
  jobId: string;
  videoId: string;
  canonicalUrl: string;
  status: "queued" | "running" | "completed" | "failed" | "stopped";
  progress: string;
  draftText?: string;
  error?: string;
  model?: string;
};

export function validatePublicYouTubeUrl(raw: string): ValidatedYouTubeVideo {
  const parsed = source(raw);
  if (!parsed.key.startsWith("yt:")) {
    throw new Error("目前僅支援公開 YouTube 影片網址（請貼上 youtube.com 或 youtu.be 連結）。");
  }
  return {
    videoId: parsed.key.slice(3),
    canonicalUrl: parsed.url,
    at: parsed.at,
  };
}

export function enforceGameplayReviewTag(draftText: string): string {
  return draftText
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => {
      if (line.includes("[玩法]") && !line.includes("待人工核對")) {
        return line.replace("[玩法]", "[玩法｜待人工核對]") +
          "〔待人工核對：請核對誰做、誰得分或受影響、什麼條件才觸發〕";
      }
      return line;
    })
    .join("\n")
    .trim();
}

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function verifyGoogleFreeProject(
  config: RadarPipelineConfig,
  fetchImpl: typeof fetch = fetch
): Promise<{ eligible: true } | { eligible: false; reason: string }> {
  if (!config.googleApiKey || !config.googleBillingCheckUrl || !config.googleFreeParseUrl) {
    return {
      eligible: false,
      reason: "Google 免費專案帳單狀態不明（未設定即時免費專案查驗）",
    };
  }
  try {
    const res = await fetchWithTimeout(
      fetchImpl,
      config.googleBillingCheckUrl,
      {
        method: "GET",
        headers: {
          "x-api-key": config.googleApiKey,
          accept: "application/json",
        },
        cache: "no-store",
      },
      config.timeoutMs ?? 5000
    );
    if (!res.ok) {
      return {
        eligible: false,
        reason: "Google 免費專案帳單狀態無法即時確認",
      };
    }
    const data = (await res.json()) as Record<string, unknown>;
    const verifiedFree =
      data.ok === true &&
      data.billingEnabled === false &&
      data.projectIndependent === true &&
      data.freeTierConfirmed === true;
    if (!verifiedFree) {
      return {
        eligible: false,
        reason: "Google API 金鑰未確認為獨立未綁帳單免費專案",
      };
    }
    return { eligible: true };
  } catch {
    return {
      eligible: false,
      reason: "Google 免費專案帳單狀態無法即時確認",
    };
  }
}

export async function runGoogleFreeParse(
  config: RadarPipelineConfig,
  video: ValidatedYouTubeVideo,
  fetchImpl: typeof fetch = fetch
): Promise<
  | { ok: true; draftText: string; model: string }
  | { ok: false; reason: string; code: "GOOGLE_QUOTA_EXHAUSTED" | "GOOGLE_UNAVAILABLE" }
> {
  // Single attempt only: never retry Google and never fall back to any paid API.
  try {
    const res = await fetchWithTimeout(
      fetchImpl,
      config.googleFreeParseUrl!,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": config.googleApiKey!,
        },
        body: JSON.stringify({
          videoId: video.videoId,
          canonicalUrl: video.canonicalUrl,
        }),
        cache: "no-store",
      },
      config.timeoutMs ?? 20000
    );
    if (res.status === 429) {
      return {
        ok: false,
        code: "GOOGLE_QUOTA_EXHAUSTED",
        reason: "Google 免費額度已用完",
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        code: "GOOGLE_UNAVAILABLE",
        reason: "Google 免費服務目前不可用",
      };
    }
    const data = (await res.json()) as Record<string, unknown>;
    const draft = typeof data.draftText === "string" ? enforceGameplayReviewTag(data.draftText) : "";
    if (!draft) {
      return {
        ok: false,
        code: "GOOGLE_UNAVAILABLE",
        reason: "Google 免費服務未回傳有效草稿",
      };
    }
    return {
      ok: true,
      draftText: draft,
      model: typeof data.model === "string" && data.model ? data.model : "google-free",
    };
  } catch {
    return {
      ok: false,
      code: "GOOGLE_UNAVAILABLE",
      reason: "Google 免費服務目前不可用",
    };
  }
}

export async function startRadarParse(
  rawUrl: string,
  config: RadarPipelineConfig,
  fetchImpl: typeof fetch = fetch
): Promise<RadarParseResult> {
  let video: ValidatedYouTubeVideo;
  try {
    video = validatePublicYouTubeUrl(rawUrl);
  } catch (err) {
    return {
      status: "stopped",
      provider: "none",
      reason: err instanceof Error ? err.message : "請提供有效的公開 YouTube 網址。",
      code: "INVALID_URL",
      googleCalls: 0,
      localDispatches: 0,
    };
  }

  // Step 1: Phase 1 hard-disables Google parse unless explicitly enabled.
  let googleReason = "";
  let googleCalls = 0;

  if (config.googleEnabled === true) {
    const billing = await verifyGoogleFreeProject(config, fetchImpl);
    if (billing.eligible) {
      googleCalls = 1;
      const googleRes = await runGoogleFreeParse(config, video, fetchImpl);
      if (googleRes.ok) {
        return {
          status: "completed",
          provider: "google_free",
          video,
          draftText: googleRes.draftText,
          model: googleRes.model,
          message: "已由免費 Google 專案產生繁中草稿（玩法項目仍待人工核對，未自動公開）。",
          googleCalls,
          localDispatches: 0,
        };
      }
      googleReason = googleRes.reason;
    } else {
      googleReason = billing.reason;
    }
  } else {
    googleReason = "Google 解析已停用（直接走地端流程）";
  }

  // Step 2: Free relay -> Local Ollama worker (no paid fallback, no retries on Google).
  if (!config.relayBaseUrl) {
    return {
      status: "stopped",
      provider: "none",
      video,
      reason: `${googleReason}；未設定免費轉送服務。本次已停止，未使用付費服務。`,
      code: "RELAY_NOT_CONFIGURED",
      googleCalls,
      localDispatches: 0,
    };
  }

  try {
    const relayRes = await fetchWithTimeout(
      fetchImpl,
      `${config.relayBaseUrl.replace(/\/$/, "")}/jobs`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(config.relayToken ? { authorization: `Bearer ${config.relayToken}` } : {}),
        },
        body: JSON.stringify({
          videoId: video.videoId,
          canonicalUrl: video.canonicalUrl,
        }),
        cache: "no-store",
      },
      config.timeoutMs ?? 8000
    );

    const payload = (await relayRes.json().catch(() => ({}))) as Record<string, unknown>;
    if (relayRes.status === 503 && payload.code === "WORKER_OFFLINE") {
      return {
        status: "stopped",
        provider: "none",
        video,
        reason: `${googleReason}；本機目前未連線。本次已停止，未使用付費服務。`,
        code: "WORKER_OFFLINE",
        googleCalls,
        localDispatches: 0,
      };
    }
    if (!relayRes.ok || typeof payload.jobId !== "string") {
      return {
        status: "stopped",
        provider: "none",
        video,
        reason: `${googleReason}；免費轉送服務不可用。本次已停止，未使用付費服務。`,
        code: "RELAY_UNAVAILABLE",
        googleCalls,
        localDispatches: 0,
      };
    }

    const deduplicated = payload.deduplicated === true;
    return {
      status: "local_queued",
      provider: "local_ollama",
      video,
      jobId: payload.jobId,
      deduplicated,
      progress: typeof payload.progress === "string" ? payload.progress : "等待本機領取任務",
      googleReason,
      message: deduplicated
        ? `已切換到本機 Ollama（沿用進行中的同一支影片任務，不重複派送）。`
        : `已切換到本機 Ollama 處理（${googleReason}）。解析可能需要幾分鐘，請稍候，不用重貼網址。`,
      googleCalls,
      localDispatches: deduplicated ? 0 : 1,
    };
  } catch {
    return {
      status: "stopped",
      provider: "none",
      video,
      reason: `${googleReason}；免費轉送服務不可用。本次已停止，未使用付費服務。`,
      code: "RELAY_UNAVAILABLE",
      googleCalls,
      localDispatches: 0,
    };
  }
}

export async function pollLocalRelayJob(
  jobId: string,
  config: RadarPipelineConfig,
  fetchImpl: typeof fetch = fetch
): Promise<RadarJobStatus> {
  if (!config.relayBaseUrl) {
    return {
      jobId,
      videoId: "",
      canonicalUrl: "",
      status: "stopped",
      progress: "已停止",
      error: "未設定免費轉送服務。本次已停止，未使用付費服務。",
    };
  }
  try {
    const res = await fetchWithTimeout(
      fetchImpl,
      `${config.relayBaseUrl.replace(/\/$/, "")}/jobs/${encodeURIComponent(jobId)}`,
      {
        method: "GET",
        headers: {
          accept: "application/json",
          ...(config.relayToken ? { authorization: `Bearer ${config.relayToken}` } : {}),
        },
        cache: "no-store",
      },
      config.timeoutMs ?? 8000
    );
    if (!res.ok) {
      return {
        jobId,
        videoId: "",
        canonicalUrl: "",
        status: "stopped",
        progress: "已停止",
        error: "免費轉送服務不可用或任務已逾時過期。本次已停止，未使用付費服務。",
      };
    }
    const data = (await res.json()) as Record<string, unknown>;
    const draftText =
      typeof data.draftText === "string" && data.draftText
        ? enforceGameplayReviewTag(data.draftText)
        : undefined;
    return {
      jobId: String(data.jobId || jobId),
      videoId: String(data.videoId || ""),
      canonicalUrl: String(data.canonicalUrl || ""),
      status: (data.status as RadarJobStatus["status"]) || "running",
      progress: String(data.progress || "本機處理中"),
      draftText,
      error: typeof data.error === "string" ? data.error : undefined,
      model: typeof data.model === "string" ? data.model : undefined,
    };
  } catch {
    return {
      jobId,
      videoId: "",
      canonicalUrl: "",
      status: "stopped",
      progress: "已停止",
      error: "免費轉送服務不可用。本次已停止，未使用付費服務。",
    };
  }
}

export function readPipelineConfigFromEnv(): RadarPipelineConfig {
  return {
    // Phase 1: Google parse is hard-disabled by default (not merely blank key).
    googleEnabled: process.env.RADAR_GOOGLE_ENABLED === "true",
    googleApiKey: process.env.RADAR_GOOGLE_API_KEY?.trim() || undefined,
    googleBillingCheckUrl: process.env.RADAR_GOOGLE_BILLING_CHECK_URL?.trim() || undefined,
    googleFreeParseUrl: process.env.RADAR_GOOGLE_FREE_PARSE_URL?.trim() || undefined,
    relayBaseUrl: process.env.RADAR_RELAY_URL?.trim() || undefined,
    relayToken: process.env.RADAR_RELAY_TOKEN?.trim() || undefined,
  };
}
