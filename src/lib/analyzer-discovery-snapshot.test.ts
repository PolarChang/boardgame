import { describe, it, expect } from "vitest";
import snapshot from "./analyzer-discovery-snapshot.json";
import catalogue from "./analyzer-public-catalogue.json";
describe("official discovery metadata snapshot", () => {
  it("contains unique verified base games with both raw BGG label dimensions", () => {
    expect(snapshot.source).toContain("BGG official ranks ZIP");
    expect(snapshot.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(new Set(snapshot.games.map(g=>g.id)).size).toBe(snapshot.games.length);
    for(const g of snapshot.games) {
      expect(Number.isSafeInteger(g.id)&&g.id>0&&g.id!==280885).toBe(true);
      expect(g.baseVerified).toBe(true);
      expect(g.sourceType).toBe("boardgame");
      expect(g.tags.categories.length).toBeGreaterThan(0);
      expect(g.tags.mechanics.length).toBeGreaterThan(0);
      expect(g.title.length).toBeGreaterThan(0);
      if("weight" in g) expect(g.weight).toBeGreaterThanOrEqual(1);
      if("weight" in g) expect(g.weight).toBeLessThanOrEqual(5);
    }
  });
  it("reports actual verified candidate and owned metadata counts, not ranks ZIP universe",()=>{
    const current=new Set(catalogue.map(g=>g.bggId));
    const owned=snapshot.games.filter(g=>current.has(g.id)).length;
    const external=snapshot.games.length-owned;
    expect(owned).toBe(snapshot.verifiedOwnedMetadata);
    expect(external).toBe(snapshot.verifiedCandidates);
    expect(snapshot.missingCount).toBe(snapshot.requestedCandidates+snapshot.requestedOwnedMetadata-snapshot.games.length);
    expect(external).toBeGreaterThanOrEqual(200);
    expect(snapshot.requestedCandidates).toBeLessThanOrEqual(280);
  });
});
