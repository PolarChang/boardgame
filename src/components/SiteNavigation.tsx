"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Grid2X2, Sparkles, ChartNoAxesCombined } from "lucide-react";

const items = [
  { href: "/", label: "找遊戲", icon: Grid2X2 },
  { href: "/knowledge", label: "規則庫", icon: BookOpen },
  { href: "/picks", label: "精選推薦", icon: Sparkles },
  { href: "/dashboard", label: "遊玩紀錄", icon: ChartNoAxesCombined },
];

export default function SiteNavigation() {
  const pathname = usePathname();

  return (
    <nav aria-label="主要導覽" className="site-navigation">
      {items.map(({ href, label, icon: Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}>
            <Icon size={20} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
