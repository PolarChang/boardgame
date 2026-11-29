const endpoint = "/api/collection/session";

export async function getCollectionAdmin(): Promise<boolean> {
  try { localStorage.removeItem("boardgame_auth_token"); } catch { /* Legacy storage is optional. */ }
  try { sessionStorage.removeItem("boardgame_admin_pw"); } catch { /* Legacy storage is optional. */ }
  const response = await fetch(endpoint, { cache: "no-store" });
  return response.ok && (await response.json()).authenticated === true;
}

export async function verifyCollectionAdmin(password: string): Promise<boolean> {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({ password }),
  });
  if (response.status === 401) return false;
  if (!response.ok) throw new Error("無法驗證管理登入，請稍後重試");
  return true;
}

export async function lockCollectionAdmin(): Promise<void> {
  const response = await fetch(endpoint, { method: "DELETE", cache: "no-store" });
  if (!response.ok) throw new Error("無法登出管理登入，請稍後重試");
}
