import { describe, expect, it } from "vitest";
import { aliases, catalogueType, editionTitle, recommendation } from "./catalogue-notes";

describe("collection identity and provenance", () => {
  it("keeps localized searches tied to specific BGG editions", () => {
    expect(aliases[462479]).toBe("時代縱橫");
    expect(aliases[281442]).toBe("赫耳墨斯鍊金術");
    expect([300300,302098,302312,313301].map(id => editionTitle(id, "推理事件簿")))
      .toEqual(["推理事件簿 · 1400","推理事件簿 · 1900","推理事件簿 · 2400","推理事件簿 · 時光擴充"]);
    expect(catalogueType(313301, "Base")).toBe("Expansion");
    expect(catalogueType(300300, "Base")).toBe("Base");
  });
  it("requires a source for Timespan solo and rejects out of range votes", () => {
    expect(recommendation(462479, "1", 1, 5, "").bestPlayers).toBe("");
    expect(recommendation(462479, "1", 1, 5, "BGG")).toEqual({bestPlayers:"1", recommendationSource:"社群推薦"});
    expect(recommendation(1, "1", 1, 4, "館主").recommendationSource).toBe("館主推薦");
    expect(recommendation(1, "1", 2, 4, "BGG").bestPlayers).toBe("");
    expect(recommendation(1, "", 1, 4, "").bestPlayers).toBe("");
  });
});
