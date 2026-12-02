import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 text-center">
      <h1 className="font-heading text-2xl font-bold text-ink">找不到這個頁面或遊戲</h1>
      <p className="mt-3 text-sm text-ink-light">
        連結可能已失效，或該款桌遊尚未收錄於館藏中。
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="btn-euro-primary inline-flex min-h-11 items-center rounded-lg px-5 text-sm"
        >
          返回找遊戲
        </Link>
        <Link
          href="/search"
          className="btn-euro inline-flex min-h-11 items-center rounded-lg px-5 text-sm"
        >
          前往全站搜尋
        </Link>
      </div>
    </main>
  );
}
