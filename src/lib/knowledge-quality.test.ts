import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { inspectQualitySuite } from "../../scripts/check-knowledge-quality.mjs";

const original = JSON.parse(readFileSync("docs/knowledge-quality/hegemony-cases.json", "utf8"));
describe("quality acceptance readiness", () => {
  it("keeps all candidate questions pending rather than counting them as verified answers", () => {
    expect(inspectQualitySuite(original)).toEqual({errors:[],reviewed:0,pending:80});
  });
  it("rejects incomplete manual signoff and missing pinned publication", () => {
    const suite = structuredClone(original);
    suite.cases[0].review_status = "reviewed";
    const result = inspectQualitySuite(suite);
    expect(result.reviewed).toBe(0);
    expect(result.errors.some(e => e.includes("人工核對者"))).toBe(true);
    expect(result.errors.some(e => e.includes("正式版本"))).toBe(true);
  });
  it("rejects duplicate ids and a changed holdout allocation", () => {
    const suite = structuredClone(original);
    suite.cases[1].id = suite.cases[0].id;
    suite.cases[0].split = "development";
    expect(inspectQualitySuite(suite).errors).toEqual(expect.arrayContaining(["題目編號重複", "保留驗收題必須為 20 題"]));
  });
});
