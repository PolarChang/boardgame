import { describe, it, expect, vi } from "vitest";
import { markdownToSimpleHtml, resolveState, PlaneClient, stripHtml } from "./client.mjs";

describe("Plane client helpers", () => {
  it("converts markdown headings, lists, tables, and escapes raw HTML safely", () => {
    const md = [
      "# Release Review",
      "",
      "- **Status**: `PASS`",
      "- Unsafe <script>alert(1)</script>",
      "",
      "| Step | Result |",
      "| --- | --- |",
      "| SIT | **PASS** |",
    ].join("\n");

    const html = markdownToSimpleHtml(md);
    expect(html).toContain("<h1>Release Review</h1>");
    expect(html).toContain("<ul>");
    expect(html).toContain("<li><strong>Status</strong>: <code>PASS</code></li>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("<script>");
    expect(html).toContain("<table><thead><tr><th>Step</th><th>Result</th></tr></thead><tbody>");
    expect(html).toContain("<tr><td>SIT</td><td><strong>PASS</strong></td></tr>");
  });

  it("resolves logical stages to matching Plane states and falls back cleanly", () => {
    const states = [
      { id: "11111111-1111-1111-1111-111111111111", name: "Backlog", group: "backlog" },
      { id: "22222222-2222-2222-2222-222222222222", name: "Todo", group: "unstarted" },
      { id: "33333333-3333-3333-3333-333333333333", name: "In Progress", group: "started" },
      { id: "44444444-4444-4444-4444-444444444444", name: "Done", group: "completed" },
    ];

    expect(resolveState(states, "todo")?.id).toBe("22222222-2222-2222-2222-222222222222");
    expect(resolveState(states, "in_progress")?.id).toBe("33333333-3333-3333-3333-333333333333");
    expect(resolveState(states, "done")?.id).toBe("44444444-4444-4444-4444-444444444444");

    // When project lacks an explicit "In Review" state, falls back to started group
    const review = resolveState(states, "in_review");
    expect(review?.id).toBe("33333333-3333-3333-3333-333333333333");
    expect(review?.fallback).toBe(true);
  });

  it("sends X-API-Key header and uses Plane v1 work-items endpoints", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      text: async () => JSON.stringify({ id: "wi-123", name: "Add search filter" }),
    });

    const client = new PlaneClient({
      baseUrl: "https://api.plane.so/",
      workspaceSlug: "my-ws",
      projectId: "proj-1",
      apiKey: "plane_secret_key",
      fetchImpl: fetchMock,
    });

    const created = await client.createWorkItem({
      name: "Add search filter",
      descriptionMd: "- AC-1: Works on mobile",
      stateId: "state-1",
    });

    expect(created.id).toBe("wi-123");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.plane.so/api/v1/workspaces/my-ws/projects/proj-1/work-items/");
    expect(init.method).toBe("POST");
    expect(init.headers["X-API-Key"]).toBe("plane_secret_key");
    const parsedBody = JSON.parse(init.body);
    expect(parsedBody.name).toBe("Add search filter");
    expect(parsedBody.state).toBe("state-1");
    expect(parsedBody.description_html).toContain("<li>AC-1: Works on mobile</li>");
  });

  it("strips HTML tags cleanly when reading Plane work items and comments", () => {
    const plain = stripHtml("<h2>驗收標準</h2><ul><li>AC-1 &amp; AC-2</li></ul><p>PASS</p>");
    expect(plain).toContain("驗收標準");
    expect(plain).toContain("AC-1 & AC-2");
    expect(plain).toContain("PASS");
    expect(plain).not.toContain("<");
  });
});
