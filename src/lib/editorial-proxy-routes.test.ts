import { describe, expect, it } from "vitest";
import {
  isAllowedEditorialAction,
  isPdfSourceAction,
  isPngStreamAction,
  isPublicReadAction,
} from "./editorial-proxy-routes";
import {
  hasFullRulesQueryParams,
  reconcileRestoredLocationSearch,
  resolveInitialPendingId,
} from "./editorial-reader";

describe("editorial proxy route matchers", () => {
  const jobId = "a".repeat(32);
  const hash64 = "b".repeat(64);

  it("permits only documented GET, PUT, and POST editorial actions and blocks worker internal endpoints", () => {
    expect(isAllowedEditorialAction("GET", "")).toBe(true);
    expect(isAllowedEditorialAction("GET", "pending")).toBe(true);
    expect(isAllowedEditorialAction("GET", `imports/${jobId}/pages/12/image`)).toBe(true);
    expect(isAllowedEditorialAction("GET", `imports/${jobId}/pages/0/image`)).toBe(false);
    expect(isAllowedEditorialAction("POST", "drafts")).toBe(true);
    expect(isAllowedEditorialAction("POST", `imports/${jobId}/questions/${hash64}/cancel`)).toBe(true);
    expect(isAllowedEditorialAction("POST", "imports/claim")).toBe(false);
    expect(isAllowedEditorialAction("POST", `imports/${jobId}/questions/${hash64}/finish`)).toBe(false);
    expect(isAllowedEditorialAction("PUT", `imports/staged/${hash64}/15`)).toBe(true);
    expect(isAllowedEditorialAction("PUT", `imports/staged/${hash64}/100`)).toBe(false);
    expect(isAllowedEditorialAction("DELETE", "drafts")).toBe(false);
  });

  it("identifies public read boundaries and binary stream actions accurately", () => {
    const pub = new URLSearchParams("public=1");
    const priv = new URLSearchParams();
    expect(isPublicReadAction("GET", "pending", pub)).toBe(true);
    expect(isPublicReadAction("GET", "history", pub)).toBe(false);
    expect(isPublicReadAction("POST", "ask", pub)).toBe(true);
    expect(isPublicReadAction("POST", "publish", pub)).toBe(false);
    expect(isPublicReadAction("GET", "pending", priv)).toBe(false);

    expect(isPngStreamAction("GET", `visuals/${hash64}`)).toBe(true);
    expect(isPngStreamAction("GET", `imports/${jobId}/pages/2/blocks/3/image`)).toBe(true);
    expect(isPngStreamAction("POST", `visuals/${hash64}`)).toBe(false);
    expect(isPdfSourceAction("GET", `imports/${jobId}/source`)).toBe(true);
    expect(isPdfSourceAction("POST", `imports/${jobId}/source`)).toBe(false);
  });
});

describe("editorial reader state helpers", () => {
  it("resolves pending version selection across formal and pending-only releases", () => {
    const pendingList = [{ id: "p1", submitted_at: "2026-11-21" }, { id: "p2", submitted_at: "2026-11-22" }];
    expect(resolveInitialPendingId("questions", false, pendingList, "p1")).toBe("");
    expect(resolveInitialPendingId("rules", true, pendingList, "")).toBe("");
    expect(resolveInitialPendingId("rules", true, pendingList, "p2")).toBe("p2");
    expect(resolveInitialPendingId("rules", true, pendingList, "unknown")).toBe("");
    expect(resolveInitialPendingId("rules", false, pendingList, "")).toBe("p1");
  });

  it("reconciles saved scroll and search state without overwriting explicit deep links", () => {
    const restored = reconcileRestoredLocationSearch("https://site.test/knowledge/brass/reader?library=Brass", {
      search: "?q=鐵路&topic=build",
      y: 320,
    });
    expect(restored?.restoredY).toBe(320);
    expect(restored?.updatedUrl.searchParams.get("q")).toBe("鐵路");
    expect(restored?.updatedUrl.searchParams.get("library")).toBe("Brass");

    const explicit = reconcileRestoredLocationSearch("https://site.test/knowledge/brass/reader?q=煤礦&library=Brass", {
      search: "?q=鐵路",
      y: 320,
    });
    expect(explicit).toBeNull();
    expect(hasFullRulesQueryParams(new URLSearchParams("library=Brass"))).toBe(false);
    expect(hasFullRulesQueryParams(new URLSearchParams("block=R1"))).toBe(true);
  });
});
