import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "遊玩紀錄",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
