import { describe, expect, it } from "vitest";
import { parseDesigners } from "./designer";

describe("parseDesigners", () => {
  it("splits comma and Chinese comma separated names, trims, and deduplicates", () => {
    expect(
      parseDesigners("Alexander Pfister, Viktor Kobilke、Alexander Pfister，  ")
    ).toEqual(["Alexander Pfister", "Viktor Kobilke"]);
  });

  it("returns empty array for empty or missing input", () => {
    expect(parseDesigners("")).toEqual([]);
    expect(parseDesigners("   ")).toEqual([]);
    expect(parseDesigners(undefined)).toEqual([]);
    expect(parseDesigners(null)).toEqual([]);
  });
});
