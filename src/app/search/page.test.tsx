import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import SearchPage from "./page";
import { clearCachedSiteSearchCatalog } from "@/lib/site-search-cache";

describe("SearchPage", () => {
  beforeEach(() => {
    clearCachedSiteSearchCatalog();
    sessionStorage.clear();
    localStorage.clear();
    window.history.replaceState(null, "", "/search");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads aggregated search index once, reuses cache on clear/retype, and filters by designer", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === "/api/games") {
        return new Response(
          JSON.stringify([
            {
              pageId: "g1",
              name: "Ark Nova",
              chineseName: "方舟動物園",
              designer: "Mathias Wigge",
              description: "建立現代動物園",
            },
            {
              pageId: "g2",
              name: "Agricola",
              chineseName: "農家樂",
              designer: "Uwe Rosenberg",
              description: "經營農場",
            },
          ]),
          { status: 200 }
        );
      }
      if (url.startsWith("/api/search/knowledge")) {
        return new Response(
          JSON.stringify({
            entries: [
              {
                title: "回合流程",
                topic: "方舟動物園",
                kind: "規則",
                content: "執行行動卡",
                href: "/knowledge/bgg-342942/reader?block=R1",
                designers: ["Mathias Wigge"],
              },
            ],
            errors: [],
          }),
          { status: 200 }
        );
      }
      return new Response("not found", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<SearchPage />);

    const designerSelect = await screen.findByLabelText("作者");
    await waitFor(() => expect(designerSelect).not.toBeDisabled());
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Filter by designer alone
    fireEvent.change(designerSelect, { target: { value: "Mathias Wigge" } });
    expect(await screen.findByRole("link", { name: "方舟動物園" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "回合流程" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "農家樂" })).not.toBeInTheDocument();

    // Clear designer and type/clear/retype text: should NOT re-fetch
    fireEvent.change(designerSelect, { target: { value: "" } });
    const input = screen.getByLabelText("搜尋遊戲、規則內文與本機紀錄");
    fireEvent.change(input, { target: { value: "農場" } });
    expect(await screen.findByRole("link", { name: "農家樂" })).toBeInTheDocument();

    fireEvent.change(input, { target: { value: "" } });
    fireEvent.change(input, { target: { value: "Uwe Rosenberg" } });
    expect(await screen.findByRole("link", { name: "農家樂" })).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
