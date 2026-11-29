import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import EditorialCommunity from "./EditorialCommunity";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("uses the active management session to read and moderate pending discussion", async () => {
  vi.stubEnv("NEXT_PUBLIC_COMMUNITY_GOOGLE_CLIENT_ID", "");
  const items = [{ id: "pending-rule", content: "待核對的補充", votes: 0, status: "pending" }];
  const fetch = vi.fn(async (_url: string, options?: RequestInit) => Response.json(
    options?.method === "POST" ? { status: "visible" } : { items },
  ));
  vi.stubGlobal("fetch", fetch);
  vi.spyOn(window, "prompt").mockReturnValue("已核對來源");

  render(<EditorialCommunity gameId="game" sessionActive />);
  fireEvent.click(screen.getByRole("button", { name: "讀取審核佇列" }));
  expect(await screen.findByText("待核對的補充")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "公開討論" }));

  const review = "/api/rules/knowledge/games/game/editorial/community/review";
  await waitFor(() => expect(fetch).toHaveBeenCalledWith(review, expect.objectContaining({ method: "POST" })));
  expect(fetch.mock.calls[0]).toEqual([review, { headers: {} }]);
  const sent = fetch.mock.calls.find(([, options]) => options?.method === "POST")?.[1];
  expect(new Headers(sent?.headers).has("X-Knowledge-Admin")).toBe(false);
  expect(JSON.parse(String(sent?.body))).toMatchObject({ target: "pending-rule", decision: "visible", reason: "已核對來源" });
  expect(await screen.findByText("操作已保存。")).toBeVisible();
});

it("keeps the moderation controls unavailable without a management session", () => {
  vi.stubEnv("NEXT_PUBLIC_COMMUNITY_GOOGLE_CLIENT_ID", "");
  render(<EditorialCommunity gameId="game" />);
  expect(screen.queryByRole("button", { name: "讀取審核佇列" })).not.toBeInTheDocument();
});
