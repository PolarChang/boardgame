import { NextResponse } from "next/server";

const headers = { "Cache-Control": "private, no-store" };

export async function syncEditorialRelease(request: Request, gameId: string, admin: string) {
  const reply = (error: string, status: number) => NextResponse.json({ error }, { status, headers });
  if (!admin) return reply("請先管理登入", 401);
  if (!["GET", "POST"].includes(request.method)) return reply("找不到操作", 404);
  const requestUrl = new URL(request.url);
  const siteOrigin = `${requestUrl.protocol}//${request.headers.get("host") || requestUrl.host}`;
  if (request.method === "POST" && request.headers.get("origin") !== siteOrigin) {
    return reply("請從本站操作", 403);
  }
  const privateBase = process.env.KNOWLEDGE_PRIVATE_API_URL;
  const publicBase = process.env.BOARDGAME_RULES_API_URL;
  const syncKey = process.env.KNOWLEDGE_RELEASE_SYNC_KEY;
  if (!privateBase || !publicBase || new URL(privateBase).origin === new URL(publicBase).origin || !syncKey || syncKey.length < 32) {
    return reply("公開發布同步尚未設定", 503);
  }
  const path = "/api/knowledge/games/" + encodeURIComponent(gameId) + "/editorial";
  const privateHeaders = {
    "X-Knowledge-Admin": admin,
    "X-Rules-API-Key": process.env.KNOWLEDGE_PRIVATE_API_KEY || "",
    "Content-Type": "application/json",
  };
  const publicHeaders = {
    "X-Knowledge-Release-Sync": syncKey,
    "X-Rules-API-Key": process.env.RULES_API_KEY || "",
    "Content-Type": "application/json",
  };
  const init = { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(45000) } as const;
  const transfer = async (response: Response) => {
    const payload = await response.json();
    const detail = typeof payload.detail === "string" ? payload.detail : payload.detail?.message;
    return response.ok
      ? NextResponse.json({ version: payload.version, generation: payload.generation }, { headers })
      : reply(detail || "公開發布同步失敗", response.status);
  };
  try {
    const check = await fetch(privateBase + path + "/session", { ...init, headers: privateHeaders });
    if (!check.ok) return reply("無法驗證管理登入", check.status);
    const auth = await check.json();
    if (auth.authenticated !== true) return reply("請重新管理登入", 401);

    if (request.method === "GET") {
      return transfer(await fetch(publicBase + path + "/public-release", { ...init, headers: publicHeaders }));
    }
    const mutation = await request.json().catch(() => null);
    if (!mutation || !Number.isSafeInteger(mutation.expected_generation) || mutation.expected_generation < 0 ||
        !["publish", "withdraw"].includes(mutation.operation)) return reply("公開發布請求無效", 422);

    let release = { document: null, images: {} };
    if (mutation.operation === "publish") {
      if (typeof mutation.version !== "string" || !/^[a-f0-9]{64}$/.test(mutation.version)) {
        return reply("請選擇已審核版本", 422);
      }
      if (Object.keys(mutation.source_links ?? {}).some(id => !/^[a-f0-9]{64}$/.test(mutation.source_pdfs?.[id] ?? ""))) {
        return reply("請提供所選公開來源的核對原件", 422);
      }
      const exported = await fetch(privateBase + path + "/public-release/export", {
        ...init, method: "POST", headers: privateHeaders,
        body: JSON.stringify({ version: mutation.version, source_links: mutation.source_links ?? {}, source_pdfs: mutation.source_pdfs ?? {} }),
      });
      if (!exported.ok) return transfer(exported);
      release = await exported.json();
      if (!release.document) return reply("管理端沒有可公開的版本", 502);
    }
    return transfer(await fetch(publicBase + path + "/public-release", {
      ...init, method: "PUT", headers: publicHeaders,
      body: JSON.stringify({ document: release.document, images: release.images, expected_generation: mutation.expected_generation }),
    }));
  } catch {
    return reply("公開發布服務暫時無法使用", 502);
  }
}
