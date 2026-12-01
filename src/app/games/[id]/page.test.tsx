import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import GamePage from "./page";

const { getGames } = vi.hoisted(() => ({ getGames: vi.fn() }));
vi.mock("@/lib/collection-games", () => ({ getCollectionGames: getGames }));
vi.mock("@/components/GameRulesEntry", () => ({ default: () => null }));
vi.mock("@/components/GamePlayRecords", () => ({ default: () => null }));

const props = { params: Promise.resolve({ id: "one" }), searchParams: Promise.resolve({}) };
beforeEach(() => getGames.mockReset());

it.each(["", "   "])("hides the note section when its content is blank", async comment => {
  getGames.mockResolvedValue([{ pageId: "one", name: "測試遊戲", comment }]);
  render(await GamePage(props));
  expect(screen.queryByRole("heading", { name: "收藏筆記" })).not.toBeInTheDocument();
});

it("shows a written collection note on the game page", async () => {
  getGames.mockResolvedValue([{ pageId: "one", name: "測試遊戲", comment: "適合四人同樂" }]);
  render(await GamePage(props));
  expect(screen.getByRole("heading", { name: "收藏筆記" })).toBeInTheDocument();
  expect(screen.getByText("適合四人同樂")).toBeInTheDocument();
});

it("shows clickable designer links when designer data exists", async () => {
  getGames.mockResolvedValue([{ pageId: "one", name: "測試遊戲", designer: "Mathias Wigge, Uwe Rosenberg" }]);
  render(await GamePage(props));
  expect(screen.getByRole("link", { name: "Mathias Wigge" })).toHaveAttribute("href", "/?designer=Mathias+Wigge");
  expect(screen.getByRole("link", { name: "Uwe Rosenberg" })).toHaveAttribute("href", "/?designer=Uwe+Rosenberg");
});
