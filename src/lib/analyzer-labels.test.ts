import { describe, expect, it } from "vitest";
import snapshot from "./analyzer-bgg-snapshot.json";
import { analyzerBggLabel } from "./analyzer-labels";

describe("Taiwanese BGG display terminology", () => {
  it("covers every exact BGG label currently present in both groups", () => {
    for (const group of ["categories", "mechanics"] as const) {
      const labels = new Set(Object.values(snapshot.games).flatMap(game => game[group]));
      for (const english of labels) {
        const label = analyzerBggLabel(group, english);
        expect(label.zh, english).toBeTruthy();
        expect(label.english).toBe(english);
        expect(label.bilingual).toContain(english);
      }
    }
  });
  it("preserves original English and leaves genuinely unknown tags intact", () => {
    expect(analyzerBggLabel("mechanics", "Worker Placement")).toEqual({
      zh: "工人擺放", english: "Worker Placement", bilingual: "工人擺放（Worker Placement）",
    });
    expect(analyzerBggLabel("categories", "Unknown New Tag").bilingual).toBe("Unknown New Tag");
    expect(analyzerBggLabel("mechanics", "constructor").zh).toBeUndefined();
  });
});

