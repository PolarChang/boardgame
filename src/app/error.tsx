"use client";

import Link from "next/link";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 text-center">
      <h1 className="font-heading text-2xl font-bold text-ink">頁面暫時無法載入</h1>
      <p className="mt-3 text-sm text-ink-light">
        讀取資料時發生非預期錯誤，請重試或先返回首頁。
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="btn-euro-primary min-h-11 rounded-lg px-5 text-sm"
        >
          重新載入
        </button>
        <Link
          href="/"
          className="btn-euro inline-flex min-h-11 items-center rounded-lg px-5 text-sm"
        >
          返回找遊戲
        </Link>
      </div>
    </main>
  );
}
