import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import SiteNavigation from "./SiteNavigation";

vi.mock("next/navigation", () => ({ usePathname: () => "/knowledge/example/reader" }));

describe("SiteNavigation", () => {
  it("marks the parent section active when reading a nested page", () => {
    render(<SiteNavigation />);
    expect(screen.getByRole("link", { name: "規則庫" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "找遊戲" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "遊玩紀錄" })).toHaveAttribute("href", "/dashboard");
  });
});
