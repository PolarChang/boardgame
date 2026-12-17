import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "精選推薦",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
