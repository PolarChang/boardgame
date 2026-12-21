import { describe, expect, it, vi } from "vitest";
import { fetchBggBatch, bggBatches, parseBggTags } from "./analyzer-bgg-metadata";
const item = (id: number, type = "boardgame") => '<item id="' + id + '" type="' + type + '"><link type="boardgamecategory" value="Economic"/><link type="boardgamemechanic" value="Hand Management"/><link type="boardgamemechanic" value="Hand Management"/></item>';
describe("automatic BGG analyzer metadata", () => {
  it("dedupes/ranges requests without rotating existing groups", () => {
    const ids = Array.from({length: 42}, (_, i) => i + 1).reverse().concat(-1, 2, 3.5);
    const groups = bggBatches(ids);
    expect(groups.map(b => b.length)).toEqual([20,20,2]);
    expect(groups.flat()).toEqual(Array.from({length:42},(_,i)=>i+1));
    expect(bggBatches([])).toEqual([]);
    expect(bggBatches(Array.from({length:80},(_,i)=>i+1)).flat()).toHaveLength(60);
  });
  it("accepts only requested game IDs, dedupes names, and leaves missing/expansion unknown", () => {
    const xml = "<items>" + item(42) + item(43, "boardgameexpansion") + item(44) + "</items>";
    expect(parseBggTags(xml, [42,43,45])).toEqual({42:{categories:["Economic"],mechanics:["Hand Management"]}});
  });
  it("does not turn invalid, unsafe, or missing data into confirmed negative", () => {
    for(const xml of ["<items>", "<!DOCTYPE items><items/>", "<errors><error>try later</error></errors>", "<items><item id='42' type='boardgame'/></items>"])
      expect(() => parseBggTags(xml,[42])).toThrow();
  });
  it("sends the token only to the fixed server origin and avoids calls without credentials", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response("<items>"+item(42)+"</items>"));
    expect(await fetchBggBatch([42],"",request)).toEqual({});
    expect(request).not.toHaveBeenCalled();
    await expect(fetchBggBatch([42],"fake-token",request)).resolves.toHaveProperty("42");
    expect(request).toHaveBeenCalledWith("https://boardgamegeek.com/xmlapi2/thing?id=42&type=boardgame",
      expect.objectContaining({headers:{Authorization:"Bearer fake-token"},redirect:"error",signal:expect.any(AbortSignal)}));
  });
  it.each([202,401,429,503])("rejects HTTP %s without false negatives", async status => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response("",{status}));
    await expect(fetchBggBatch([42],"fake-token",request)).rejects.toThrow("temporarily unavailable");
  });
  it("aborts an oversized response instead of buffering it all", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response("x".repeat(1_000_001)));
    await expect(fetchBggBatch([42],"fake-token",request)).rejects.toThrow("too large");
  });
  it("propagates transport failures for the server to keep unknown", async () => {
    const request = vi.fn<typeof fetch>().mockRejectedValue(new DOMException("Timed out","TimeoutError"));
    await expect(fetchBggBatch([42],"fake-token",request)).rejects.toThrow("Timed out");
  });
});
