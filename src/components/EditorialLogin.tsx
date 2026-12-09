"use client";
import { useEffect, useRef, useState } from "react";
import { getCollectionAdmin, lockCollectionAdmin, verifyCollectionAdmin } from "@/lib/collection-admin";

type LoginProps = { gameId?: string; onLogin: (active: boolean) => void; embedded?: boolean };

export default function EditorialLogin(props: LoginProps) {
  return <GameLogin key={props.gameId || "catalogue"} {...props} />;
}

function GameLogin({ onLogin, embedded = false }: LoginProps) {
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const [password, setPassword] = useState(""), [active, setActive] = useState(false), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const requestVersion = useRef(0);
  useEffect(() => {
    let current = true;
    const version = requestVersion.current;
    onLogin(false);
    getCollectionAdmin().then(authenticated => {
      if (current && version === requestVersion.current) {
        setActive(authenticated);
        onLogin(authenticated);
      }
    }).catch(() => {
      if (current && version === requestVersion.current) {
        setActive(false);
        onLogin(false);
        setError("無法確認登入狀態，請重新登入。");
      }
    });
    return () => { current = false; };
  }, [onLogin]);
  async function login() {
    ++requestVersion.current;
    setBusy(true); setError("");
    try {
      const valid = await verifyCollectionAdmin(password);
      if (!mounted.current) return;
      if (!valid) { setError("管理密碼不正確，請重新輸入。"); return; }
      setPassword(""); setActive(true); onLogin(true);
    } catch { if (mounted.current) setError("無法完成管理登入，請稍後重試。"); } finally { if (mounted.current) setBusy(false); }
  }
  async function logout() {
    ++requestVersion.current;
    setBusy(true); setError("");
    try {
      await lockCollectionAdmin();
      if (!mounted.current) return;
      setActive(false); onLogin(false);
    } catch { if (mounted.current) setError("登出失敗，請重試"); }
    finally { if (mounted.current) setBusy(false); }
  }
  return <section className={embedded ? "text-sm" : "card-euro my-4 rounded-lg p-4"} aria-label="管理登入">
    {active ? <div className="flex flex-wrap items-center justify-between gap-2"><p role="status">管理員已登入</p><button className="btn-euro min-h-11 rounded-lg px-4" disabled={busy} onClick={() => void logout()}>登出管理存取</button></div> : <><label className="block">管理登入密碼<input type="password" autoComplete="current-password" className="input-euro my-2 block min-h-11 w-full rounded-lg px-3" value={password} onChange={e => setPassword(e.target.value)} /></label><button className="btn-euro min-h-11 rounded-lg px-4" disabled={busy || !password} onClick={() => void login()}>{busy ? "驗證中…" : "登入"}</button></>}
    {error && <p role="alert" className="mt-2 text-red-800">{error}</p>}
  </section>;
}
