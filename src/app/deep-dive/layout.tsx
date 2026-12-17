import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "遊戲深挖",
  robots: { index: false, follow: true },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
