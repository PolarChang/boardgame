import { describe, it, expect } from "vitest";
import {
  finalizeNumericDraft,
  isValidNumericDraft,
  parseNumericDraft,
  stepNumericDraft,
} from "./numeric-input";

describe("numeric input draft helpers", () => {
  it("allows empty string and intermediate minus sign while editing", () => {
    expect(isValidNumericDraft("")).toBe(true);
    expect(isValidNumericDraft("-")).toBe(true);
    expect(isValidNumericDraft("-12")).toBe(true);
    expect(isValidNumericDraft("45")).toBe(true);
    expect(isValidNumericDraft("abc")).toBe(false);
    expect(isValidNumericDraft("12.5")).toBe(false);
  });

  it("blocks negative sign when allowNegative is false", () => {
    expect(isValidNumericDraft("-", { allowNegative: false })).toBe(false);
    expect(isValidNumericDraft("-5", { allowNegative: false })).toBe(false);
    expect(isValidNumericDraft("", { allowNegative: false })).toBe(true);
    expect(isValidNumericDraft("60", { allowNegative: false })).toBe(true);
  });

  it("returns null for empty or intermediate drafts instead of snapping to fallback", () => {
    expect(parseNumericDraft("")).toBeNull();
    expect(parseNumericDraft("-")).toBeNull();
    expect(parseNumericDraft("45")).toBe(45);
    expect(parseNumericDraft("-8")).toBe(-8);
    expect(parseNumericDraft("0")).toBe(0);
  });

  it("finalizes empty or invalid drafts to fallback and clamps to min/max on blur", () => {
    expect(finalizeNumericDraft("", { fallback: 60, min: 1 })).toBe(60);
    expect(finalizeNumericDraft("0", { fallback: 60, min: 1 })).toBe(1);
    expect(finalizeNumericDraft("45", { fallback: 60, min: 1 })).toBe(45);
    expect(finalizeNumericDraft("150", { fallback: 1, min: 1, max: 100 })).toBe(100);
    expect(finalizeNumericDraft("-", { fallback: 0 })).toBe(0);
    expect(finalizeNumericDraft("-15", { fallback: 0 })).toBe(-15);
  });

  it("steps numeric drafts via ArrowUp/ArrowDown while respecting bounds and empty drafts", () => {
    expect(stepNumericDraft("45", 1, { fallback: 60, min: 1 })).toBe(46);
    expect(stepNumericDraft("45", -1, { fallback: 60, min: 1 })).toBe(44);
    expect(stepNumericDraft("1", -1, { fallback: 60, min: 1 })).toBe(1);
    expect(stepNumericDraft("", 1, { fallback: 60, min: 1 })).toBe(61);
    expect(stepNumericDraft("", -1, { fallback: 0 })).toBe(-1);
    expect(stepNumericDraft("0", -1, { fallback: 0, allowNegative: false })).toBe(0);
    expect(stepNumericDraft("100", 1, { fallback: 1, min: 1, max: 100 })).toBe(100);
  });
});
