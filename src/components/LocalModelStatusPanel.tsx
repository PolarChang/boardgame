"use client";

import { useCallback, useEffect, useState } from "react";
import { Cpu, RefreshCw, CheckCircle2, AlertTriangle, XCircle, Play } from "lucide-react";

type RoleCapability = {
  model: string;
  installed: boolean;
};

type InstalledModel = {
  name: string;
  size?: number | null;
  family?: string | null;
  parameter_size?: string | null;
  quantization_level?: string | null;
  context_length?: number | null;
  capabilities?: string[];
};

type BudgetFamily = {
  day_utc: string;
  used: { calls: number; tokens: number; seconds: number };
  caps: { calls: number; tokens: number; seconds: number };
};

type LocalModelsPayload = {
  status: "ready" | "models_missing" | "unavailable";
  cloud_fallback: boolean;
  inference_verified?: boolean;
  reason?: string;
  capabilities?: Record<string, RoleCapability>;
  installed_models?: InstalledModel[];
  budgets?: Record<string, BudgetFamily>;
};

type VerifyState = {
  status: "idle" | "running" | "ok" | "error";
  message?: string;
};

const ROLE_LABELS: Record<string, { label: string; env: string }> = {
  qa: { label: "規則問答（基準）", env: "LOCAL_QA_MODEL" },
  category: { label: "背景自動分類", env: "LOCAL_CATEGORY_MODEL" },
  import_text: { label: "規則書文字匯入", env: "LOCAL_IMPORT_TEXT_MODEL" },
  import_vision: { label: "規則書視覺辨識", env: "LOCAL_IMPORT_VISION_MODEL" },
  import_synthesis: { label: "手冊整理摘要", env: "LOCAL_IMPORT_SYNTHESIS_MODEL" },
};

const BUDGET_LABELS: Record<string, string> = {
  qa: "規則問答",
  category: "背景分類",
  import: "規則匯入",
};

function formatBytes(bytes?: number | null) {
  if (!bytes || bytes <= 0) return "";
  return `${(bytes / 1e9).toFixed(1)} GB`;
}

function formatContext(tokens?: number | null) {
  if (!tokens || tokens <= 0) return "";
  return `${Math.round(tokens / 1024)}K ctx`;
}

export default function LocalModelStatusPanel({
  authenticated,
}: {
  authenticated: boolean;
}) {
  const [data, setData] = useState<LocalModelsPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [verifyByModel, setVerifyByModel] = useState<Record<string, VerifyState>>({});

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/rules/knowledge/local-models", {
        cache: "no-store",
      });
      const payload = await response.json().catch(() => ({}));
      if (response.status === 401) {
        setData(null);
        setError("登入管理員後可檢視本機 Ollama 模型狀態與角色配置。");
        return;
      }
      if (!response.ok) {
        throw new Error(payload.detail || payload.error || "無法讀取本機模型狀態");
      }
      setData(payload as LocalModelsPayload);
    } catch (cause) {
      setData(null);
      setError(cause instanceof Error ? cause.message : "無法讀取本機模型狀態");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authenticated) {
      void loadStatus();
    } else {
      setData(null);
      setError("");
    }
  }, [authenticated, loadStatus]);

  async function runSmokeVerify(model: string) {
    setVerifyByModel((prev) => ({ ...prev, [model]: { status: "running" } }));
    try {
      const response = await fetch("/api/rules/knowledge/local-models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.verified) {
        throw new Error(payload.error || payload.detail || "推論測試失敗");
      }
      setVerifyByModel((prev) => ({
        ...prev,
        [model]: { status: "ok", message: "推論回應正常" },
      }));
    } catch (cause) {
      setVerifyByModel((prev) => ({
        ...prev,
        [model]: {
          status: "error",
          message: cause instanceof Error ? cause.message : "推論測試失敗",
        },
      }));
    }
  }

  const statusBadge =
    data?.status === "ready" ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
        <CheckCircle2 size={13} aria-hidden="true" />
        已就緒
      </span>
    ) : data?.status === "models_missing" ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
        <AlertTriangle size={13} aria-hidden="true" />
        缺少模型
      </span>
    ) : data?.status === "unavailable" ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">
        <XCircle size={13} aria-hidden="true" />
        未連線
      </span>
    ) : null;

  return (
    <section
      className="knowledge-panel rounded-xl p-5 sm:p-6"
      aria-labelledby="local-models-heading"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="local-models-heading"
          className="flex items-center gap-2 text-base font-semibold"
        >
          <Cpu size={18} aria-hidden="true" />
          本機模型狀態與配置
        </h2>
        <div className="flex items-center gap-2">
          {statusBadge}
          {authenticated && (
            <button
              type="button"
              onClick={() => void loadStatus()}
              disabled={loading}
              className="btn-euro inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 text-xs disabled:opacity-50"
              aria-label="重新檢查本機模型"
            >
              <RefreshCw
                size={13}
                className={loading ? "motion-safe:animate-spin" : ""}
                aria-hidden="true"
              />
              重新檢查
            </button>
          )}
        </div>
      </div>

      {!authenticated ? (
        <p className="knowledge-muted mt-3 text-sm">
          登入管理員後可檢視本機 Ollama 模型狀態與角色配置。
        </p>
      ) : loading && !data ? (
        <p role="status" className="knowledge-muted mt-3 text-sm">
          正在讀取本機模型清單…
        </p>
      ) : error ? (
        <div role="alert" className="knowledge-error mt-3 rounded-lg p-3 text-sm">
          {error}
        </div>
      ) : data ? (
        <div className="mt-4 space-y-4 text-sm">
          {data.reason && (
            <div role="alert" className="knowledge-error rounded-lg p-3 text-xs">
              {data.reason}
            </div>
          )}

          <p className="knowledge-muted text-xs">
            僅連線本機 Ollama（停用雲端回退）；清單檢查不消耗推論額度。
          </p>

          {data.capabilities && Object.keys(data.capabilities).length > 0 && (
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-light">
                任務角色配置
              </h3>
              <ul className="space-y-1.5">
                {Object.entries(data.capabilities).map(([role, item]) => {
                  const meta = ROLE_LABELS[role] || { label: role, env: "" };
                  return (
                    <li
                      key={role}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-grid-line px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold">{meta.label}</div>
                        {meta.env && (
                          <div className="knowledge-muted font-mono text-[11px]">
                            {meta.env}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <code className="rounded bg-black/5 px-1.5 py-0.5 font-mono text-[11px] dark:bg-white/10">
                          {item.model}
                        </code>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            item.installed
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {item.installed ? "已安裝" : "未安裝"}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {data.installed_models && data.installed_models.length > 0 && (
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-light">
                已安裝本機模型（{data.installed_models.length}）
              </h3>
              <ul className="space-y-2">
                {data.installed_models.map((model) => {
                  const verify = verifyByModel[model.name] || { status: "idle" };
                  const specs = [
                    model.parameter_size,
                    model.quantization_level,
                    formatContext(model.context_length),
                    formatBytes(model.size),
                  ].filter(Boolean);
                  return (
                    <li
                      key={model.name}
                      className="rounded-lg border border-grid-line p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-semibold">{model.name}</span>
                        <button
                          type="button"
                          onClick={() => void runSmokeVerify(model.name)}
                          disabled={verify.status === "running"}
                          className="btn-euro inline-flex min-h-8 items-center gap-1 rounded px-2 text-[11px] disabled:opacity-50"
                        >
                          <Play size={11} aria-hidden="true" />
                          {verify.status === "running" ? "測試中…" : "測試推論"}
                        </button>
                      </div>
                      {specs.length > 0 && (
                        <div className="knowledge-muted mt-1">{specs.join(" · ")}</div>
                      )}
                      {model.capabilities && model.capabilities.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {model.capabilities.map((cap) => (
                            <span
                              key={cap}
                              className="rounded bg-brass/15 px-1.5 py-0.5 text-[10px] font-medium text-ink"
                            >
                              {cap}
                            </span>
                          ))}
                        </div>
                      )}
                      {verify.status === "ok" && (
                        <div role="status" className="mt-1.5 text-[11px] text-emerald-700">
                          ✓ {verify.message}
                        </div>
                      )}
                      {verify.status === "error" && (
                        <div role="alert" className="mt-1.5 text-[11px] text-red-700">
                          ✗ {verify.message}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {data.budgets && Object.keys(data.budgets).length > 0 && (
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-light">
                今日推論額度（UTC）
              </h3>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                {Object.entries(BUDGET_LABELS).map(([family, label]) => {
                  const item = data.budgets?.[family];
                  if (!item) return null;
                  return (
                    <div
                      key={family}
                      className="rounded-lg border border-grid-line px-2 py-2"
                    >
                      <div className="knowledge-muted text-[11px]">{label}</div>
                      <div className="mt-0.5 font-semibold">
                        {item.used.calls} / {item.caps.calls}
                      </div>
                      <div className="knowledge-muted text-[10px]">次</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
