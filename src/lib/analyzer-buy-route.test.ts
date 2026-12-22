import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "../app/api/analyzer/buy-candidate/route";
import { loadBuyCandidate } from "./analyzer-buy-bgg-server";

vi.mock("./analyzer-buy-bgg-server", () => ({ loadBuyCandidate: vi.fn() }));
const loader = vi.mocked(loadBuyCandidate);
const url = "http://localhost/api/analyzer/buy-candidate";
afterEach(() => loader.mockReset());

describe("買前比較 HTTP 入口", () => {
  it.each(["", "?id=123&extra=1", "?id=123&id=456", "?id=0123", "?id=280885", "?id=-1"])("rejects unsafe or unsupported query %s before BGG", async suffix => {
    const response = await GET(new Request(url + suffix));
    expect(response.status).toBe(400);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(loader).not.toHaveBeenCalled();
  });
  it("returns only candidate data and never leaks provider exceptions", async () => {
    const game = {id:123,title:"Game",english:"Game",tags:null};
    loader.mockResolvedValueOnce(game);
    const response = await GET(new Request(url + "?id=123"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({game});
    expect(loader).toHaveBeenCalledWith(123);
    loader.mockRejectedValueOnce(new Error("private_provider_secret"));
    const failed = await GET(new Request(url + "?id=123"));
    expect(failed.status).toBe(503);
    expect(await failed.text()).not.toContain("private_provider_secret");
  });
});