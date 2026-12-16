import { describe, expect, it } from "vitest";
import robots from "@/app/robots";

describe("robots.txt metadata route", () => {
  it("explicitly allows Google-Extended, Googlebot, and general crawlers on public routes and declares sitemap", () => {
    const config = robots();
    const rules = Array.isArray(config.rules) ? config.rules : [config.rules];

    for (const agent of ["Google-Extended", "Googlebot", "*"]) {
      const rule = rules.find((entry) => entry.userAgent === agent);
      expect(rule, `missing robots rule for ${agent}`).toBeDefined();
      expect(rule?.allow).toBe("/");
      expect(rule?.disallow).toEqual(["/api/", "/knowledge/admin"]);
    }

    expect(config.sitemap).toMatch(/\/sitemap\.xml$/);
  });
});
