import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "海外雷達",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
