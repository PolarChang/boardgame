/**
 * Zero-dependency Plane REST API v1 client and formatting helpers.
 * Works with Plane Cloud (https://api.plane.so) and self-hosted Plane instances.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const STAGE_MATCHERS = {
  backlog: { names: ["backlog"], groups: ["backlog"] },
  todo: { names: ["todo", "to do", "unstarted", "ready"], groups: ["unstarted", "backlog"] },
  in_progress: { names: ["in progress", "doing", "active", "wip"], groups: ["started"] },
  in_review: { names: ["in review", "review", "qa", "ready for release", "release review"], groups: ["started"] },
  done: { names: ["done", "completed", "released", "closed"], groups: ["completed"] },
  cancelled: { names: ["cancelled", "canceled"], groups: ["cancelled"] },
};

export function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatInline(text) {
  let out = escapeHtml(text);
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  return out;
}

/**
 * Convert simple Markdown (headings, bullets, tables, paragraphs) into clean HTML
 * suitable for Plane's `description_html` and `comment_html` fields.
 * @param {string} markdown
 * @returns {string}
 */
export function markdownToSimpleHtml(markdown) {
  const lines = String(markdown ?? "").replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let inList = false;
  let inTable = false;
  let tableHeaderDone = false;

  const closeList = () => {
    if (inList) {
      blocks.push("</ul>");
      inList = false;
    }
  };
  const closeTable = () => {
    if (inTable) {
      blocks.push("</tbody></table>");
      inTable = false;
      tableHeaderDone = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeList();
      closeTable();
      continue;
    }

    // Markdown table row
    if (line.startsWith("|") && line.endsWith("|")) {
      closeList();
      const cells = line
        .slice(1, -1)
        .split("|")
        .map((c) => c.trim());
      if (cells.every((c) => /^:?-+:?$/.test(c))) {
        continue;
      }
      if (!inTable) {
        blocks.push("<table><thead><tr>" + cells.map((c) => `<th>${formatInline(c)}</th>`).join("") + "</tr></thead><tbody>");
        inTable = true;
        tableHeaderDone = true;
      } else if (tableHeaderDone) {
        blocks.push("<tr>" + cells.map((c) => `<td>${formatInline(c)}</td>`).join("") + "</tr>");
      }
      continue;
    }

    closeTable();

    // Standalone Markdown image: ![alt](https://...)
    const imgMatch = line.match(/^!\[([^\]]*)\]\((https:\/\/[^)\s]+)\)$/);
    if (imgMatch) {
      closeList();
      blocks.push(`<p><img src="${escapeHtml(imgMatch[2])}" alt="${escapeHtml(imgMatch[1])}" /></p>`);
      continue;
    }

    // Headings
    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      closeList();
      const level = headingMatch[1].length;
      blocks.push(`<h${level}>${formatInline(headingMatch[2])}</h${level}>`);
      continue;
    }

    // Blockquote
    if (line.startsWith(">")) {
      closeList();
      blocks.push(`<blockquote><p>${formatInline(line.replace(/^>\s?/, ""))}</p></blockquote>`);
      continue;
    }

    // Bullet list
    const listMatch = line.match(/^[-*]\s+(.+)$/);
    if (listMatch) {
      if (!inList) {
        blocks.push("<ul>");
        inList = true;
      }
      blocks.push(`<li>${formatInline(listMatch[1])}</li>`);
      continue;
    }

    closeList();
    blocks.push(`<p>${formatInline(line)}</p>`);
  }

  closeList();
  closeTable();
  return blocks.join("\n");
}

/**
 * Resolve a logical stage name ("todo", "in_progress", "in_review", "done"),
 * exact Plane state name, or UUID to the matching Plane state object.
 * @param {Array<{ id: string, name: string, group?: string }>} states
 * @param {string} stageOrName
 * @returns {{ id: string, name: string, group?: string, fallback?: boolean } | null}
 */
export function resolveState(states, stageOrName) {
  if (!stageOrName || !Array.isArray(states) || states.length === 0) return null;
  const query = String(stageOrName).trim();
  if (UUID_RE.test(query)) {
    return states.find((s) => s.id.toLowerCase() === query.toLowerCase()) ?? { id: query, name: query };
  }

  const lower = query.toLowerCase();
  const exact = states.find((s) => String(s.name ?? "").trim().toLowerCase() === lower);
  if (exact) return exact;

  const normalizedKey = lower.replace(/[\s-]+/g, "_");
  const matcher = STAGE_MATCHERS[normalizedKey];
  if (!matcher) return null;

  for (const name of matcher.names) {
    const found = states.find((s) => String(s.name ?? "").trim().toLowerCase() === name);
    if (found) return found;
  }

  for (const group of matcher.groups) {
    const found = states.find((s) => String(s.group ?? "").trim().toLowerCase() === group);
    if (found) return { ...found, fallback: true };
  }

  return null;
}

export class PlaneClient {
  /**
   * @param {{ baseUrl?: string, workspaceSlug: string, projectId?: string, apiKey: string, fetchImpl?: typeof fetch }} config
   */
  constructor({ baseUrl = "https://api.plane.so", workspaceSlug, projectId = "", apiKey, fetchImpl = fetch }) {
    this.baseUrl = String(baseUrl || "https://api.plane.so").replace(/\/+$/, "");
    this.workspaceSlug = workspaceSlug;
    this.projectId = projectId;
    this.apiKey = apiKey;
    this.fetchImpl = fetchImpl;
  }

  async request(method, path, body = undefined) {
    const url = `${this.baseUrl}${path}`;
    const headers = {
      "X-API-Key": this.apiKey,
      Accept: "application/json",
    };
    const init = { method, headers };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(body);
    }

    const res = await this.fetchImpl(url, init);
    const text = await res.text();
    let parsed = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = text;
    }

    if (!res.ok) {
      const detail = typeof parsed === "string" ? parsed.slice(0, 200) : JSON.stringify(parsed)?.slice(0, 200);
      throw new Error(`Plane API ${method} ${path} failed (${res.status}): ${detail}`);
    }
    return parsed;
  }

  async listProjects() {
    const data = await this.request("GET", `/api/v1/workspaces/${this.workspaceSlug}/projects/`);
    return Array.isArray(data) ? data : data?.results ?? [];
  }

  async listStates(projectId = this.projectId) {
    const data = await this.request(
      "GET",
      `/api/v1/workspaces/${this.workspaceSlug}/projects/${projectId}/states/`
    );
    return Array.isArray(data) ? data : data?.results ?? [];
  }

  async createWorkItem({ name, descriptionMd = "", stateId = /** @type {string | undefined} */ (undefined), priority = "medium", projectId = this.projectId }) {
    const payload = {
      name,
      priority,
    };
    if (descriptionMd) {
      payload.description_html = markdownToSimpleHtml(descriptionMd);
    }
    if (stateId) {
      payload.state = stateId;
    }
    return this.request(
      "POST",
      `/api/v1/workspaces/${this.workspaceSlug}/projects/${projectId}/work-items/`,
      payload
    );
  }

  async updateWorkItem(workItemId, fields, projectId = this.projectId) {
    return this.request(
      "PATCH",
      `/api/v1/workspaces/${this.workspaceSlug}/projects/${projectId}/work-items/${workItemId}/`,
      fields
    );
  }

  async addComment(workItemId, commentMd, projectId = this.projectId) {
    return this.request(
      "POST",
      `/api/v1/workspaces/${this.workspaceSlug}/projects/${projectId}/work-items/${workItemId}/comments/`,
      { comment_html: markdownToSimpleHtml(commentMd) }
    );
  }

  async addRawCommentHtml(workItemId, commentHtml, projectId = this.projectId) {
    return this.request(
      "POST",
      `/api/v1/workspaces/${this.workspaceSlug}/projects/${projectId}/work-items/${workItemId}/comments/`,
      { comment_html: commentHtml }
    );
  }

  async listWorkItems(projectId = this.projectId) {
    const data = await this.request(
      "GET",
      `/api/v1/workspaces/${this.workspaceSlug}/projects/${projectId}/work-items/`
    );
    return Array.isArray(data) ? data : data?.results ?? [];
  }

  async getWorkItem(workItemId, projectId = this.projectId) {
    return this.request(
      "GET",
      `/api/v1/workspaces/${this.workspaceSlug}/projects/${projectId}/work-items/${workItemId}/`
    );
  }

  async listComments(workItemId, projectId = this.projectId) {
    const data = await this.request(
      "GET",
      `/api/v1/workspaces/${this.workspaceSlug}/projects/${projectId}/work-items/${workItemId}/comments/`
    );
    return Array.isArray(data) ? data : data?.results ?? [];
  }

  /**
   * Upload a binary file attachment to a Plane work item via v1/v2 presigned storage flow.
   * @param {string} workItemId
   * @param {{ name: string, buffer: Buffer, mimeType?: string }} file
   */
  async uploadAttachment(workItemId, { name, buffer, mimeType = "image/png" }, projectId = this.projectId) {
    const initPath = `/api/v1/workspaces/${this.workspaceSlug}/projects/${projectId}/work-items/${workItemId}/attachments/`;
    const initPayload = { name, size: buffer.length, type: mimeType };

    let initRes;
    try {
      initRes = await this.request("POST", initPath, initPayload);
    } catch {
      const v2Path = `/api/v2/workspaces/${this.workspaceSlug}/projects/${projectId}/work-items/${workItemId}/attachments/`;
      initRes = await this.request("POST", v2Path, initPayload);
    }

    const uploadData = initRes?.upload_data;
    const assetId = initRes?.asset_id || initRes?.id;
    if (!uploadData?.url || !assetId) {
      throw new Error(`Unexpected Plane attachment init response: ${JSON.stringify(initRes).slice(0, 200)}`);
    }

    const form = new FormData();
    if (uploadData.fields && typeof uploadData.fields === "object") {
      for (const [k, v] of Object.entries(uploadData.fields)) {
        form.append(k, String(v));
      }
    }
    form.append("file", new Blob([buffer], { type: mimeType }), name);

    const uploadRes = await this.fetchImpl(uploadData.url, {
      method: "POST",
      body: form,
    });
    if (!uploadRes.ok) {
      const errText = await uploadRes.text();
      throw new Error(`Presigned upload failed (${uploadRes.status}): ${errText.slice(0, 200)}`);
    }

    // Best-effort confirm (v1 uses PATCH on attachment or POST confirm depending on Plane version)
    const confirmCandidates = [
      { method: "PATCH", path: `/api/v1/workspaces/${this.workspaceSlug}/projects/${projectId}/work-items/${workItemId}/attachments/${assetId}/`, body: { is_uploaded: true } },
      { method: "POST", path: `/api/v2/workspaces/${this.workspaceSlug}/projects/${projectId}/work-items/${workItemId}/attachments/${assetId}/confirm/`, body: {} },
    ];
    for (const c of confirmCandidates) {
      try {
        await this.request(c.method, c.path, c.body);
        break;
      } catch {
        // Try next confirm endpoint format
      }
    }

    const inlineUrl = `https://app.plane.so/api/assets/v2/workspaces/${this.workspaceSlug}/projects/${projectId}/${assetId}/`;
    return {
      assetId,
      assetUrl: initRes?.asset_url || "",
      inlineUrl,
      name,
    };
  }
}

export function stripHtml(html) {
  return String(html ?? "")
    .replace(/<\/(p|div|li|h[1-6]|tr|blockquote)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
