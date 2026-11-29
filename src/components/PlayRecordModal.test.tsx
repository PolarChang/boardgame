import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PlayRecordModal, { getPlayWinnerInfo, parsePlayScoreSegments } from "./PlayRecordModal";

describe("PlayRecordModal score parsing and form validation", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.startsWith("/api/plays?gameId=")) {
          return {
            ok: true,
            status: 200,
            json: async () => [
              {
                id: "play-1",
                date: "2026-11-20",
                gameId: "game-1",
                players: [
                  { id: "p1", name: "小林" },
                  { id: "p2", name: "小陳" },
                  { id: "p3", name: "小張" },
                ],
                scores: "小林: 75, 小陳: 118 👑, 小張: 92",
              },
            ],
          };
        }
        if (url === "/api/players") {
          return {
            ok: true,
            status: 200,
            json: async () => [
              { id: "p1", name: "小林" },
              { id: "p2", name: "小陳" },
            ],
          };
        }
        if (url === "/api/meet") {
          return { ok: true, status: 200, json: async () => ({ admin: true, events: [] }) };
        }
        if (url === "/api/plays" && init?.method === "POST") {
          return { ok: true, status: 201, json: async () => ({ id: "new-play" }) };
        }
        return { ok: true, status: 200, json: async () => [] };
      })
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("parses comma-separated and newline-separated score strings accurately for Hall of Fame and winner crown", async () => {
    const segments = parsePlayScoreSegments("小林: 75, 小陳: 118 👑, 小張: 92");
    expect(segments).toEqual([
      { raw: "小林: 75", playerName: "小林", score: 75, markedWinner: false },
      { raw: "小陳: 118", playerName: "小陳", score: 118, markedWinner: true },
      { raw: "小張: 92", playerName: "小張", score: 92, markedWinner: false },
    ]);
    const winner = getPlayWinnerInfo({
      id: "play-1",
      date: "2026-11-20",
      gameId: "game-1",
      players: [],
      scores: "小林: 75, 小陳: 118 👑, 小張: 92",
    });
    expect(winner).toEqual({ winners: ["小陳"], maxScore: 118 });

    render(<PlayRecordModal open onClose={() => {}} gameId="game-1" gameName="伯明翰" isAdmin />);
    expect(await screen.findByText("👑 歷史最高分: 118")).toBeInTheDocument();
    expect(screen.getByText(/小陳: 118 👑/)).toHaveClass("text-yellow-600");
    expect(screen.getByText(/^小林: 75/)).not.toHaveClass("text-yellow-600");
  });

  it("keeps player names containing commas intact and highlights the full winner name", async () => {
    const commaScoreString = "Chen, Yu: 118 👑, Lin: 75";
    const segments = parsePlayScoreSegments(commaScoreString);
    expect(segments).toEqual([
      { raw: "Chen, Yu: 118", playerName: "Chen, Yu", score: 118, markedWinner: true },
      { raw: "Lin: 75", playerName: "Lin", score: 75, markedWinner: false },
    ]);
    const winner = getPlayWinnerInfo({
      id: "play-comma",
      date: "2026-11-21",
      gameId: "game-1",
      players: [
        { id: "p1", name: "Chen, Yu" },
        { id: "p2", name: "Lin" },
      ],
      scores: commaScoreString,
    });
    expect(winner).toEqual({ winners: ["Chen, Yu"], maxScore: 118 });
  });

  it("validates missing player selection inline without calling window.alert and supplies default location when blank", async () => {
    const alertSpy = vi.spyOn(window, "alert");
    render(<PlayRecordModal open onClose={() => {}} gameId="game-1" gameName="伯明翰" isAdmin />);
    await screen.findByText("👑 歷史最高分: 118");

    fireEvent.click(screen.getByRole("button", { name: "新增紀錄" }));
    fireEvent.click(screen.getByRole("button", { name: "送出紀錄" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("請至少選擇一位參與玩家。");
    expect(alertSpy).not.toHaveBeenCalled();

    // Select a player, leave location empty, and submit
    const selects = screen.getAllByRole("combobox");
    const playerSelect = selects.find((el) => el.textContent?.includes("選擇玩家"))!;
    fireEvent.change(playerSelect, { target: { value: "p2" } });
    fireEvent.click(screen.getByRole("button", { name: "送出紀錄" }));

    await waitFor(() => {
      const postCall = vi.mocked(fetch).mock.calls.find(([u, i]) => u === "/api/plays" && i?.method === "POST");
      expect(postCall).toBeDefined();
      expect(JSON.parse(String(postCall![1]!.body))).toMatchObject({
        gameId: "game-1",
        location: "未註明",
        playerScores: [{ playerId: "p2", score: 0, isWinner: false, firstPlay: false }],
      });
    });
    expect(alertSpy).not.toHaveBeenCalled();
  });
});
