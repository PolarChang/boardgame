"use client";

import { useState } from "react";

type Status = { configured: boolean; balances: { currency: string; granted_balance: string; topped_up_balance: string; total_balance: string }[]; usage_note: string };

export default function DeepSeekUsage({ gameId, password }: { gameId: string; password: string }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function refresh() {
    setBusy(true); setError(""); setStatus(null);
    try {
      const response = await fetch(`/api/rules/knowledge/games/${encodeURIComponent(gameId)}/editorial/deepseek-usage`, { cache: "no-store", headers: { "X-Knowledge-Admin": password } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "讀取失敗");
      setStatus(data);
    } catch (e) { setError(e instanceof Error ? e.message : "讀取失敗"); }
    finally { setBusy(false); }
  }
  return <section className="card-euro my-6 rounded-lg p-5" aria-label="DeepSeek 用量">
    <h2 className="text-xl font-semibold">DeepSeek 用量與餘額</h2>
    <p className="my-3 text-sm">目前限用免費額度，模型自動整合尚未啟用。餘額為整個 API 帳戶共用。</p>
    <button disabled={!password || busy} className="btn-euro min-h-11 rounded-lg px-4 disabled:opacity-50" onClick={() => void refresh()}>{busy ? "讀取中…" : "更新帳戶餘額"}</button>
    {!password && <p className="mt-2 text-sm">請先填寫本頁管理密碼。</p>}
    {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
    {status && <div className="mt-4" role="status">
      <p>{status.configured ? "API 金鑰已設定" : "尚未設定 API 金鑰"}</p>
      {status.balances.map(balance => <dl key={balance.currency} className="my-3 grid grid-cols-2 gap-2 text-sm"><dt>贈送餘額（{balance.currency}）</dt><dd>{balance.granted_balance}</dd><dt>儲值餘額（{balance.currency}）</dt><dd>{balance.topped_up_balance}</dd><dt>總餘額（{balance.currency}）</dt><dd>{balance.total_balance}</dd></dl>)}
      <p className="text-sm">Token 用量：{status.usage_note}</p>
    </div>}
  </section>;
}
