import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { PlaneClient, resolveState, stripHtml } from "./client.mjs";

const root = resolve(import.meta.dirname, "../..");
const stateDir = resolve(root, "tmp/plane");
const activeItemFile = resolve(stateDir, "active-item.json");

function loadDotEnvFile(filePath) {
  if (!existsSync(filePath)) return;
  const content = readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function parseArgs(argv) {
  const [command = "help", ...rest] = argv;
  const opts = {
    title: "",
    stage: "",
    id: "",
    comment: "",
    file: "",
    priority: "medium",
    optional: false,
    noActivate: false,
    embed: false,
  };
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === "--title" && rest[i + 1]) opts.title = rest[++i];
    else if (a === "--stage" && rest[i + 1]) opts.stage = rest[++i];
    else if (a === "--id" && rest[i + 1]) opts.id = rest[++i];
    else if (a === "--comment" && rest[i + 1]) opts.comment = rest[++i];
    else if (a === "--file" && rest[i + 1]) opts.file = rest[++i];
    else if (a === "--priority" && rest[i + 1]) opts.priority = rest[++i];
    else if (a === "--optional") opts.optional = true;
    else if (a === "--no-activate") opts.noActivate = true;
    else if (a === "--embed") opts.embed = true;
  }
  return { command, opts };
}

function getConfig() {
  return {
    baseUrl: process.env.PLANE_BASE_URL || "https://api.plane.so",
    workspaceSlug: process.env.PLANE_WORKSPACE_SLUG || "",
    projectId: process.env.PLANE_PROJECT_ID || "",
    apiKey: process.env.PLANE_API_KEY || "",
  };
}

function readActiveItemId() {
  if (!existsSync(activeItemFile)) return "";
  try {
    const parsed = JSON.parse(readFileSync(activeItemFile, "utf8"));
    return parsed?.id || "";
  } catch {
    return "";
  }
}

function saveActiveItem(item, config) {
  mkdirSync(stateDir, { recursive: true });
  writeFileSync(
    activeItemFile,
    JSON.stringify(
      {
        id: item.id,
        sequenceId: item.sequence_id ?? null,
        name: item.name ?? "",
        workspaceSlug: config.workspaceSlug,
        projectId: config.projectId,
        updatedAt: new Date().toISOString(),
      },
      null,
      2
    ) + "\n",
    "utf8"
  );
}

function readMarkdownInput(opts) {
  const parts = [];
  if (opts.comment) parts.push(opts.comment);
  if (opts.file) {
    const abs = resolve(process.cwd(), opts.file);
    parts.push(readFileSync(abs, "utf8"));
  }
  return parts.join("\n\n").trim();
}

function printHelp() {
  console.log(
    [
      "Usage: npm run plane -- <command> [options]",
      "",
      "Commands:",
      "  check                                Verify Plane env config & list project states",
      "  projects                             List projects in workspace (to find PLANE_PROJECT_ID)",
      "  list                                 List recent work items in this project",
      "  read [--id <uuid|BOARD-1>]           Read a work item's description & comments (default: active item)",
      "  create --title <t> [--stage todo] [--file desc.md] [--priority medium]",
      "  stage  --stage <todo|in_progress|in_review|done> [--id <uuid>] [--comment <md>] [--file <path>]",
      "  comment --comment <md> | --file <path> [--id <uuid>]",
      "  attach --file <path> [--id <uuid>]   Upload a screenshot/file attachment to the work item",
      "",
      "Options:",
      "  --optional   Exit 0 gracefully if PLANE_API_KEY is not configured yet",
    ].join("\n")
  );
}

async function main() {
  loadDotEnvFile(resolve(root, ".env.local"));
  const { command, opts } = parseArgs(process.argv.slice(2));

  if (command === "help" || command === "--help" || command === "-h") {
    printHelp();
    return 0;
  }

  const config = getConfig();
  if (!config.apiKey || !config.workspaceSlug) {
    const msg =
      "Plane sync is not configured yet. Set PLANE_API_KEY, PLANE_WORKSPACE_SLUG, and PLANE_PROJECT_ID in .env.local.";
    if (opts.optional) {
      console.log(`[plane:skip] ${msg}`);
      return 0;
    }
    console.error(`[plane:error] ${msg}`);
    return 1;
  }

  const client = new PlaneClient(config);

  if (command === "projects") {
    const projects = await client.listProjects();
    console.log(`Workspace "${config.workspaceSlug}" projects (${projects.length}):`);
    for (const p of projects) {
      console.log(`  - ${p.name} | id=${p.id} | identifier=${p.identifier ?? "-"}`);
    }
    return 0;
  }

  if (!config.projectId) {
    const msg =
      "PLANE_PROJECT_ID is not set in .env.local. Run `npm run plane -- projects` to look up your project UUID.";
    if (opts.optional) {
      console.log(`[plane:skip] ${msg}`);
      return 0;
    }
    console.error(`[plane:error] ${msg}`);
    return 1;
  }

  if (command === "check") {
    const states = await client.listStates();
    console.log(`Plane connection OK (${config.baseUrl} | workspace=${config.workspaceSlug})`);
    console.log(`Project states (${states.length}):`);
    for (const s of states) {
      console.log(`  - ${s.name} (group=${s.group ?? "-"}, id=${s.id})`);
    }
    for (const logical of ["todo", "in_progress", "in_review", "done"]) {
      const matched = resolveState(states, logical);
      console.log(
        `  Stage "${logical}" -> ${matched ? `${matched.name}${matched.fallback ? " [fallback]" : ""}` : "UNMAPPED"}`
      );
    }
    return 0;
  }

  if (command === "list") {
    const [items, states] = await Promise.all([client.listWorkItems(), client.listStates()]);
    const stateById = new Map(states.map((s) => [s.id, s.name]));
    console.log(`Project work items (${items.length}):`);
    for (const item of items.slice(0, 20)) {
      const stateName = stateById.get(item.state) ?? item.state ?? "-";
      const seq = item.sequence_id != null ? `#${item.sequence_id}` : item.id.slice(0, 8);
      console.log(`  - [${seq}] (${stateName}) ${item.name} | id=${item.id}`);
    }
    return 0;
  }

  if (command === "read") {
    let targetId = opts.id || readActiveItemId();
    if (!targetId) {
      console.error("[plane:error] Provide --id <uuid|BOARD-1> or create an active item first");
      return 1;
    }
    // Allow shorthand like BOARD-1 or #1
    const seqMatch = targetId.match(/^(?:[A-Z]+-|#)?(\d+)$/i);
    if (seqMatch) {
      const seqNum = Number(seqMatch[1]);
      const items = await client.listWorkItems();
      const matched = items.find((i) => Number(i.sequence_id) === seqNum);
      if (!matched) {
        console.error(`[plane:error] Work item ${targetId} not found in this project`);
        return 1;
      }
      targetId = matched.id;
    }
    const [item, comments, states] = await Promise.all([
      client.getWorkItem(targetId),
      client.listComments(targetId),
      client.listStates(),
    ]);
    const stateName = states.find((s) => s.id === item.state)?.name ?? item.state ?? "-";
    console.log(`=== [#${item.sequence_id ?? "?"}] ${item.name} ===`);
    console.log(`ID: ${item.id}`);
    console.log(`State: ${stateName} | Priority: ${item.priority ?? "-"}`);
    const desc = stripHtml(item.description_html || item.description || "");
    if (desc) {
      console.log("\n--- Description ---\n" + desc);
    }
    if (comments.length > 0) {
      console.log(`\n--- Comments (${comments.length}) ---`);
      for (const c of comments) {
        console.log(`\n[${c.created_at ?? ""}]\n${stripHtml(c.comment_html || c.comment || "")}`);
      }
    }
    return 0;
  }

  if (command === "create") {
    if (!opts.title) {
      console.error("[plane:error] --title is required for create");
      return 1;
    }
    const states = await client.listStates();
    const targetState = opts.stage ? resolveState(states, opts.stage) : resolveState(states, "todo");
    const descriptionMd = readMarkdownInput(opts);
    const created = await client.createWorkItem({
      name: opts.title,
      descriptionMd,
      stateId: targetState?.id,
      priority: opts.priority,
    });
    if (!opts.noActivate) {
      saveActiveItem(created, config);
    }
    console.log(`Created Plane work item: ${created.name} (id=${created.id}, state=${targetState?.name ?? "default"})`);
    return 0;
  }

  if (command === "stage") {
    const workItemId = opts.id || readActiveItemId();
    if (!workItemId) {
      console.error("[plane:error] No --id provided and no active item in tmp/plane/active-item.json");
      return 1;
    }
    if (!opts.stage) {
      console.error("[plane:error] --stage is required (e.g. todo, in_progress, in_review, done)");
      return 1;
    }
    const states = await client.listStates();
    const targetState = resolveState(states, opts.stage);
    if (!targetState) {
      console.error(`[plane:error] Could not map stage "${opts.stage}" to any Plane state in this project.`);
      return 1;
    }
    await client.updateWorkItem(workItemId, { state: targetState.id });
    console.log(
      `Updated Plane work item ${workItemId} -> state "${targetState.name}"${targetState.fallback ? " (fallback)" : ""}`
    );

    const commentMd = readMarkdownInput(opts);
    if (commentMd) {
      await client.addComment(workItemId, commentMd);
      console.log(`Posted comment to Plane work item ${workItemId}`);
    }
    return 0;
  }

  if (command === "attach") {
    const workItemId = opts.id || readActiveItemId();
    if (!workItemId) {
      console.error("[plane:error] No --id provided and no active item in tmp/plane/active-item.json");
      return 1;
    }
    if (!opts.file) {
      console.error("[plane:error] Provide --file <path> for attach");
      return 1;
    }
    const abs = resolve(process.cwd(), opts.file);
    const buffer = readFileSync(abs);
    const name = abs.split(/[\\/]/).pop() || "attachment.png";
    const ext = name.toLowerCase().split(".").pop();
    const mimeType =
      ext === "jpg" || ext === "jpeg"
        ? "image/jpeg"
        : ext === "webp"
          ? "image/webp"
          : ext === "pdf"
            ? "application/pdf"
            : "image/png";
    const uploaded = await client.uploadAttachment(workItemId, { name, buffer, mimeType });
    console.log(`Attached ${uploaded.name} to Plane work item ${workItemId} (assetId=${uploaded.assetId})`);
    if (opts.embed) {
      const caption = opts.comment || uploaded.name;
      const html = `<p><strong>${caption}</strong></p><image-component src="${uploaded.assetId}" width="100%"></image-component>`;
      await client.addRawCommentHtml(workItemId, html);
      console.log(`Embedded inline image comment for ${uploaded.name}`);
    }
    return 0;
  }

  if (command === "comment") {
    const workItemId = opts.id || readActiveItemId();
    if (!workItemId) {
      console.error("[plane:error] No --id provided and no active item in tmp/plane/active-item.json");
      return 1;
    }
    const commentMd = readMarkdownInput(opts);
    if (!commentMd) {
      console.error("[plane:error] Provide --comment or --file for comment");
      return 1;
    }
    await client.addComment(workItemId, commentMd);
    console.log(`Posted comment to Plane work item ${workItemId}`);
    return 0;
  }

  console.error(`[plane:error] Unknown command: ${command}`);
  printHelp();
  return 1;
}

main()
  .then((code) => {
    process.exitCode = code ?? 0;
  })
  .catch((err) => {
    console.error("[plane:error]", err.message);
    process.exitCode = 1;
  });
