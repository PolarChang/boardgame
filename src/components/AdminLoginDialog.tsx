"use client";

import { useEffect, useId, useRef, useState } from "react";
import { verifyCollectionAdmin } from "@/lib/collection-admin";

interface AdminLoginDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  title?: string;
}

export default function AdminLoginDialog({
  open,
  onClose,
  onSuccess,
  title = "管理員登入",
}: AdminLoginDialogProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const requestVersion = useRef(0);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setError("");
      setPassword("");
      if (typeof dialog.showModal === "function" && !dialog.open) {
        dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
      inputRef.current?.focus();
    } else {
      ++requestVersion.current;
      setChecking(false);
      setPassword("");
      setError("");
      if (typeof dialog.close === "function" && dialog.open) {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    }
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="card-euro m-auto w-[min(90vw,24rem)] rounded-lg p-5 backdrop:bg-black/40"
      onCancel={(event) => {
        if (checking) event.preventDefault();
      }}
      onClose={() => {
        ++requestVersion.current;
        setChecking(false);
        setPassword("");
        setError("");
        onClose();
      }}
    >
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (!password || checking) return;
          const version = ++requestVersion.current;
          setChecking(true);
          setError("");
          try {
            const valid = await verifyCollectionAdmin(password);
            if (version !== requestVersion.current) return;
            if (!valid) {
              setError("管理密碼不正確，請重新輸入。");
              return;
            }
            onSuccess();
          } catch {
            if (version === requestVersion.current) {
              setError("無法完成管理登入，請稍後重試。");
            }
          } finally {
            if (version === requestVersion.current) {
              setChecking(false);
            }
          }
        }}
      >
        <h2 id={titleId} className="text-xl font-semibold">
          {title}
        </h2>
        <label className="mt-4 block text-sm">
          管理員密碼
          <input
            ref={inputRef}
            className="input-euro mt-2 min-h-11 w-full rounded-lg px-3"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {error && (
          <p className="mt-3 text-sm text-wax-red" role="alert">
            {error}
          </p>
        )}
        <div className="mt-4 flex justify-end gap-3">
          <button
            type="button"
            className="btn-euro min-h-11 rounded-lg px-3"
            disabled={checking}
            onClick={onClose}
          >
            取消
          </button>
          <button
            type="submit"
            className="btn-euro-primary min-h-11 rounded-lg px-3"
            disabled={checking}
          >
            {checking ? "驗證中…" : "登入"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
