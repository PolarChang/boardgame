"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Grid2X2, Sparkles, ChartNoAxesCombined, Users } from "lucide-react";

const items = [
  { href: "/", label: "找遊戲", icon: Grid2X2, staticDoc: false },
  { href: "/knowledge", label: "規則庫", icon: BookOpen, staticDoc: false },
  { href: "/picks", label: "精選推薦", icon: Sparkles, staticDoc: false },
  { href: "/dashboard", label: "遊玩紀錄", icon: ChartNoAxesCombined, staticDoc: false },
  { href: "/radar", label: "海外雷達", icon: BookOpen, staticDoc: false },
  { href: "/deep-dive", label: "遊戲深挖", icon: Sparkles, staticDoc: false },
  { href: "/meet/index.html", label: "聚會", icon: Users, staticDoc: true },
];

export default function SiteNavigation() {
  const pathname = usePathname();

  return (
    <nav aria-label="主要導覽" className="site-navigation">
      {items.map(({ href, label, icon: Icon, staticDoc }) => {
        if (staticDoc) {
          return (
            <a key={href} href={href}>
              <Icon size={20} aria-hidden="true" />
              <span>{label}</span>
            </a>
          );
        }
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
