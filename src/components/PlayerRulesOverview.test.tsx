import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import PlayerRulesOverview from "./PlayerRulesOverview";
import type { EditorialDocument } from "@/lib/editorial";

const document: EditorialDocument = { blocks: [
  { kind: "規則", id: "setup", fields: { 大項: "開始遊戲", 標題: "放置棋子", 內容: "每人一枚。", PDF頁碼: "1" } },
  { kind: "規則", id: "turn", fields: { 大項: "進行遊戲", 標題: "輪流移動", 內容: "每次兩格。", PDF頁碼: "2" } },
  { kind: "規則", id: "other", fields: { 大項: "卡牌與配件", 標題: "卡牌效果", 內容: "依卡面。" } },
] };
const sourceHref = (page: number, blockId: string) => `/source?page=${page}&block=${blockId}`;
beforeEach(() => window.history.replaceState(null, "", "/knowledge/game/reader"));

it("shows only chapter names until a player opens one and keeps source references", () => {
  render(<PlayerRulesOverview document={document} questionHref="/questions" sourceHref={sourceHref} />);
  expect(screen.getByText("開局準備")).toBeVisible();
  expect(screen.getByText("回合怎麼玩")).toBeVisible();
  expect(screen.getByText("遊戲結束與計分")).toBeVisible();
  expect(screen.queryByText("放置棋子")).not.toBeInTheDocument();
  fireEvent.click(screen.getByText("開局準備"));
  // Native details toggle is dispatched by the browser after the click.
  fireEvent(screen.getByText("開局準備").closest("details")!, new Event("toggle"));
  expect(screen.getByRole("heading", { name: "放置棋子" })).toBeVisible();
  expect(screen.queryByText("輪流移動")).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "看原文 · 第 1 頁" })).toHaveAttribute("href", "/source?page=1&block=setup");
});

it("restores the opened chapter and does not guess where unclassified rules belong", async () => {
  window.history.replaceState(null, "", "/knowledge/game/reader?chapter=進行遊戲");
  render(<PlayerRulesOverview document={document} questionHref="/questions" sourceHref={sourceHref} />);
  expect(await screen.findByRole("heading", { name: "輪流移動" })).toBeVisible();
  expect(screen.queryByText("卡牌效果")).not.toBeInTheDocument();
});
