import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import editions from "@/lib/published-rule-pages.json";
import PlayerRuleImages, { publishedPageImages } from "./PlayerRuleImages";

it("shows the wealth example only for its game, source edition and matching rule", () => {
  const source = { kind: "來源", id: "SRC-001", fields: { 名稱: "Hegemony_-_English_Rulebook_v1.2_-_Highlighted_Changes.pdf", 版本: "v1.2", 網址: "https://example.com/book.pdf" } };
  const props = { gameId: "bgg-321608", version: "test", document: { blocks: [source] }, block: { kind: "FAQ", id: "HEG-053", fields: {} } };
  const view = render(<PlayerRuleImages {...props} />);
  expect(screen.getByRole("img")).toHaveAttribute("src", "/knowledge/hegemony/wealth-example-v1-2.png");
  view.rerender(<PlayerRuleImages {...props} gameId="other" />);
  expect(screen.queryByRole("img")).toBeNull();
  view.rerender(<PlayerRuleImages {...props} document={{ blocks: [] }} />);
  expect(screen.queryByRole("img")).toBeNull();
});

it("resolves a FAQ through its own cited rule and refuses stale editions and wrong sources", () => {
  const game = "bgg-202976";
  const edition = editions[game];
  const source = { kind: "來源", id: "SRC-001", fields: { 名稱: "手冊", 網址: "https://example.com/book.pdf" } };
  const rule = { kind: "規則", id: "RULE-003", fields: { 標題: "範例", PDF頁碼: "7", 來源: source.id } };
  const faq = { kind: "FAQ", id: "FAQ-1", fields: { 引用: rule.id } };
  const doc = { blocks: [source, rule, faq] };
  const images = publishedPageImages(game, doc, faq, edition.version);
  expect(images.map(image => image.label)).toEqual(["第 7 頁局部", "第 7 頁"]);
  expect(images.every(image => image.sourceHref?.endsWith("#page=7"))).toBe(true);
  expect(publishedPageImages(game, doc, faq, "old")).toEqual([]);
  expect(publishedPageImages(game, { blocks: [rule] }, rule, edition.version)).toEqual([]);
});
