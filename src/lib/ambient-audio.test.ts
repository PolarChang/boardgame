import { describe, expect, it } from "vitest";
import {
  AMBIENT_TRACKS,
  clampVolume,
  getAmbientTrackById,
} from "./ambient-audio";

describe("ambient-audio helpers", () => {
  it("clamps volume between 0 and 1 and falls back on NaN", () => {
    expect(clampVolume(0.5)).toBe(0.5);
    expect(clampVolume(-0.2)).toBe(0);
    expect(clampVolume(1.8)).toBe(1);
    expect(clampVolume(Number.NaN)).toBe(0.35);
  });

  it("resolves known track IDs and falls back to the first European medieval track", () => {
    expect(getAmbientTrackById("castle-harp").id).toBe("castle-harp");
    expect(getAmbientTrackById("unknown").id).toBe(AMBIENT_TRACKS[0].id);
    expect(getAmbientTrackById(null).id).toBe(AMBIENT_TRACKS[0].id);
  });
});
