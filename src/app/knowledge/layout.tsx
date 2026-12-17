import type { Metadata } from "next";
import { SITE_TITLE_TEMPLATE } from "@/lib/site-metadata";

export const metadata: Metadata = {
  title: { default: "規則庫", template: SITE_TITLE_TEMPLATE },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
