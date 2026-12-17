import type { Metadata } from "next";
import { SITE_URL } from "@/lib/site-discovery";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_TITLE_TEMPLATE } from "@/lib/site-metadata";
import Link from "next/link";
import { Search } from "lucide-react";
import SiteNavigation from "@/components/SiteNavigation";
import ThemeToggle from "@/components/ThemeToggle";
import AmbientMusicPlayer from "@/components/AmbientMusicPlayer";
import { Cinzel, DM_Sans, Cormorant_Garamond, Noto_Sans_TC } from "next/font/google";
import "./globals.css";

const cinzel = Cinzel({
  subsets: ["latin"],
  variable: "--font-cinzel",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-cormorant",
  display: "swap",
});

const notoSansTC = Noto_Sans_TC({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-noto-sans-tc",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: SITE_TITLE_TEMPLATE },
  description: SITE_DESCRIPTION,
  openGraph: { type: "website", locale: "zh_TW", siteName: SITE_NAME },
  twitter: { card: "summary_large_image", images: ["/opengraph-image"] },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-TW"
      className={`h-full ${cinzel.variable} ${dmSans.variable} ${cormorant.variable} ${notoSansTC.variable}`}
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
        <header className="site-header relative z-40 border-b border-grid-line bg-parchment-light/95 backdrop-blur">
          <div className="mx-auto flex w-full min-w-0 max-w-7xl items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-8 sm:py-4">
            <Link
              href="/"
              className="shrink-0 font-heading text-sm font-bold tracking-wider text-ink hover:text-brass transition-colors"
            >
              <span className="site-brand-mark" aria-hidden="true">拾</span> 桌遊拾間
            </Link>
            <SiteNavigation />
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <Link
                href="/search"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-grid-line px-2.5 text-sm font-medium text-ink transition-colors hover:border-brass hover:bg-brass/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass sm:px-3"
              >
                <Search size={16} aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">全站搜尋</span>
              </Link>
              <AmbientMusicPlayer />
              <ThemeToggle />
            </div>
          </div>
        </header>
        <div id="site-content" tabIndex={-1}>{children}</div>
      </body>
    </html>
  );
}
