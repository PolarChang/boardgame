import { describe, expect, it } from "vitest";
import {
  decodeHtmlEntities,
  formatBestPlayers,
  formatComplexity,
  parseValidBestPlayers,
} from "./game-display";

describe("decodeHtmlEntities", () => {
  it("decodes numeric apostrophes and common named HTML entities into plain text", () => {
    expect(decodeHtmlEntities("Darwin&#039;s Journey")).toBe("Darwin's Journey");
    expect(decodeHtmlEntities("Darwin&#39;s Journey")).toBe("Darwin's Journey");
    expect(decodeHtmlEntities("Darwin&#x27;s Journey")).toBe("Darwin's Journey");
    expect(decodeHtmlEntities("Brass: Birmingham &amp; Lancashire")).toBe("Brass: Birmingham & Lancashire");
    expect(decodeHtmlEntities("&quot;Ark Nova&quot; &ndash; Deluxe")).toBe('"Ark Nova" – Deluxe');
  });

  it("handles empty or plain text without alteration and keeps angle brackets as plain text", () => {
    expect(decodeHtmlEntities("")).toBe("");
    expect(decodeHtmlEntities(undefined)).toBe("");
    expect(decodeHtmlEntities("Gentes")).toBe("Gentes");
    expect(decodeHtmlEntities("&lt;script&gt;alert(1)&lt;/script&gt;")).toBe("<script>alert(1)</script>");
  });
});

describe("formatComplexity", () => {
  it("formats positive numbers to one decimal place without mutating raw values", () => {
    expect(formatComplexity(3.1688)).toBe("3.2");
    expect(formatComplexity(2)).toBe("2.0");
    expect(formatComplexity(4.24)).toBe("4.2");
  });

  it("returns fallback instead of 0 or NaN for missing or invalid values", () => {
    expect(formatComplexity(0)).toBe("待補");
    expect(formatComplexity(-1)).toBe("待補");
    expect(formatComplexity(Number.NaN)).toBe("待補");
    expect(formatComplexity(undefined)).toBe("待補");
    expect(formatComplexity(0, "-")).toBe("-");
  });
});

describe("parseValidBestPlayers and formatBestPlayers", () => {
  it("rejects out-of-range best player counts while keeping valid playable counts", () => {
    // Reported production cases: 3-8, 4-12, 2-5 with bestPlayers="1"
    expect(formatBestPlayers("1", 3, 8)).toBeNull();
    expect(formatBestPlayers("1", 4, 12)).toBeNull();
    expect(formatBestPlayers("1", 2, 5)).toBeNull();
    expect(formatBestPlayers("4", 2, 2)).toBeNull();

    // Control group: Mage Knight (1-4 players, best 1)
    expect(formatBestPlayers("1", 1, 4)).toBe("1人");
  });

  it("filters partially out-of-range lists and compacts consecutive valid counts", () => {
    expect(formatBestPlayers("1,3,4", 2, 4)).toBe("3–4人");
    expect(formatBestPlayers("2,4", 2, 5)).toBe("2、4人");
    expect(formatBestPlayers("2-4", 2, 4)).toBe("2–4人");
    expect(formatBestPlayers("1-3", 2, 5)).toBe("2–3人");
    expect(formatBestPlayers("5+", 3, 8)).toBe("5+人");
    expect(formatBestPlayers("5+", 2, 4)).toBeNull();
  });

  it("returns null for empty or non-numeric values", () => {
    expect(parseValidBestPlayers("", 2, 4)).toBeNull();
    expect(parseValidBestPlayers("   ", 2, 4)).toBeNull();
    expect(parseValidBestPlayers("abc", 2, 4)).toBeNull();
    expect(parseValidBestPlayers("0", 1, 4)).toBeNull();
  });
});
