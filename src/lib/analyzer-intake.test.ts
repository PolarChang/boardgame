import { beforeEach, describe, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({ collection: vi.fn(), tags: vi.fn() }));
vi.mock("@/lib/collection-games", () => ({getCollectionGames: mock.collection}));
vi.mock("@/lib/analyzer-bgg-server", () => ({supplementAnalyzerTags: mock.tags}));
vi.mock("@/app/analyzer/AnalyzerClient", () => ({default: () => null}));
import Page from "@/app/analyzer/page";

const owned = { bggId: 42, name: "Known", type: "Base", ownership: "Owned" };
const newGame = { ...owned, bggId: 9000001, name: "New game" };
const label = {categories:["Economic"], mechanics:["Hand Management"]};
describe("analyzer intake from the collection", () => {
  beforeEach(() => {
    mock.collection.mockReset();
    mock.tags.mockReset().mockResolvedValue({});
  });
  it("enriches only missing owned base games, shows new IDs, and dedupes", async () => {
    mock.collection.mockResolvedValue([owned,newGame,newGame,{...newGame,bggId:9000002,type:"Expansion"},
      {...newGame,bggId:9000003,ownership:"Want"}, {...newGame,bggId:0}]);
    mock.tags.mockResolvedValue({9000001:label});
    const p = (await Page()).props;
    expect(mock.tags).toHaveBeenCalledWith([9000001]);
    expect(p.usingSnapshot).toBe(false);
    expect(p.games).toHaveLength(2);
    expect(p.newIds).toEqual([9000001]);
    expect(p.games.find((g:{id:number})=>g.id===9000001).tags).toEqual(label);
  });
  it("preserves new game as rateable but tag unknown when the API does not return it", async () => {
    mock.collection.mockResolvedValue([newGame]);
    const p = (await Page()).props;
    expect(p.games).toMatchObject([{id:9000001,tags:null}]);
    expect(p.newIds).toEqual([9000001]);
  });
  it("keeps the fallback without calling BGG or treating fallback games as new", async () => {
    mock.collection.mockRejectedValue(new Error("Notion unavailable"));
    const p = (await Page()).props;
    expect(p.usingSnapshot).toBe(true);
    expect(p.games.length).toBeGreaterThan(0);
    expect(p.newIds).toEqual([]);
    expect(mock.tags).not.toHaveBeenCalled();
  });
});
