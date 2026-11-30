import type { Metadata } from "next";
import Link from "next/link";
import SiteNavigation from "@/components/SiteNavigation";
import "@fontsource-variable/cinzel";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/cormorant-garamond";
import "@fontsource-variable/noto-sans-tc";
import "./globals.css";

export const metadata: Metadata = {
  title: "桌遊拾間 · 找到下一場好遊戲",
  description:
    "BoardGameGeek collection showcase and tracker — Premium Euro-Classic Edition",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-TW"
      className="h-full"
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var theme = localStorage.getItem('boardgame-theme');
                  if (theme === 'dark' || (!theme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                    document.documentElement.classList.add('dark');
                  }
                } catch(e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="min-h-full parchment-bg text-ink antialiased" style={{ fontFamily: "var(--font-noto-sans-tc), var(--font-dm-sans), system-ui, sans-serif" }}>
        <a href="#site-content" className="skip-navigation">跳到主要內容</a>
        <header className="site-header border-b border-grid-line bg-parchment-light/95 backdrop-blur">
          <div className="mx-auto flex w-full min-w-0 max-w-7xl flex-col items-start gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-4">
            <Link
              href="/"
              className="font-heading text-sm font-bold tracking-wider text-ink hover:text-brass transition-colors"
            >
              <span className="site-brand-mark" aria-hidden="true">拾</span> 桌遊拾間
            </Link>
            <Link href="/search" className="inline-flex min-h-11 items-center text-sm underline">全站搜尋</Link>
            <SiteNavigation />
          </div>
        </header>
        <div id="site-content" tabIndex={-1}>{children}</div>
      </body>
    </html>
  );
}
