import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import net from "node:net";
import assert from "node:assert/strict";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const backend = resolve(process.env.KNOWLEDGE_BACKEND_DIR || resolve(root, "../BoardGameRules"));
const python = process.env.KNOWLEDGE_PYTHON || resolve(backend, process.platform === "win32" ? ".venv-cloud/Scripts/python.exe" : ".venv/bin/python");
const frontPort = Number(process.env.KNOWLEDGE_INTEGRATION_FRONTEND_PORT || 3013);
const backPort = Number(process.env.KNOWLEDGE_INTEGRATION_BACKEND_PORT || 8013);
const front = `http://127.0.0.1:${frontPort}`;
const back = `http://127.0.0.1:${backPort}`;
const children = [];
const smoke = process.argv.includes("--smoke");
let stopping = false;

function stop() {
  stopping = true;
  for (const child of children) child.kill();
}
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => { stop(); });
async function freePort(port) {
  assert(Number.isInteger(port) && port > 1023 && port < 65536, "Invalid integration port");
  await new Promise((done, reject) => {
    const server = net.createServer();
    server.once("error", () => reject(new Error(`Port ${port} is already in use; choose another integration port.`)));
    server.listen(port, "127.0.0.1", () => server.close(done));
  });
}
function start(command, args, cwd, env) {
  const child = spawn(command, args, { cwd, env, stdio: "inherit", windowsHide: true });
  children.push(child);
  child.on("error", error => { console.error(error.message); process.exitCode = 1; stop(); });
  child.on("exit", () => { if (!stopping) { console.error("Integration service stopped unexpectedly."); process.exitCode = 1; stop(); } });
}
async function ready(url) {
  let lastStatus = "unreachable";
  for (let attempt = 0; attempt < 90 && !stopping; attempt++) {
    try { const response = await fetch(url, {signal: AbortSignal.timeout(3000)}); if (response.ok) return; lastStatus = `${response.status}: ${(await response.text()).slice(0, 200)}`; } catch {}
    await delay(500);
  }
  throw new Error(`Integration service did not become ready: ${url}; last response ${lastStatus}`);
}
async function check() {
  const fixture = await (await fetch(`${back}/integration-fixture`)).json();
  const base = `${front}/api/rules/knowledge/games/${fixture.game_id}/editorial`;
  async function request(path, body, status = 200, admin = true) {
    const response = await fetch(base + path, {method: "POST", headers: {"Content-Type": "application/json", ...(admin ? {"X-Knowledge-Admin": "integration-only"} : {})}, body: JSON.stringify(body)});
    const result = await response.json();
    assert.equal(response.status, status, `${path}: ${JSON.stringify(result)}`);
    return result;
  }
  const current = await (await fetch(base)).json();
  const importPath = `/imports/${fixture.import_id}`;
  const initialSettings = await request(importPath + "/document", {kind:"base", edition:"integration-1"});
  const correctedSettings = await request(importPath + "/document", {kind:"base", edition:"integration-2", expected_settings_version:initialSettings.settings_version});
  assert.notEqual(correctedSettings.settings_version, initialSettings.settings_version);
  const oldSettings = await (await fetch(base + importPath + `/document?version=${initialSettings.settings_version}`, {headers:{"X-Knowledge-Admin":"integration-only"}})).json();
  assert.equal(oldSettings.document.edition, "integration-1");
  await request(importPath + "/document", {kind:"base", edition:"integration-3", expected_settings_version:initialSettings.settings_version}, 409);
  async function privateGet(path) {
    const response = await fetch(base + path, {headers:{"X-Knowledge-Admin":"integration-only"}});
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    return response.json();
  }
  const snapshot = await privateGet(importPath + "/draft");
  const originalSource = await privateGet(importPath + "/locations");
  const pageImage = `${base}${importPath}/pages/1/image?digest=${originalSource.digest}`;
  assert.equal((await fetch(pageImage)).status, 401);
  const renderedPage = await fetch(pageImage, {headers:{"X-Knowledge-Admin":"integration-only"}});
  assert.equal(renderedPage.status, 200);
  assert.equal(renderedPage.headers.get("cache-control"), "private, no-store");
  assert.equal(renderedPage.headers.get("content-type"), "image/png");
  assert.equal(Buffer.from(await renderedPage.arrayBuffer()).subarray(1,4).toString(), "PNG");
  const wrongPageSource = await fetch(pageImage.replace(originalSource.digest, "0".repeat(64)), {headers:{"X-Knowledge-Admin":"integration-only"}});
  assert.equal(wrongPageSource.status, 409);
  const wrongPageGame = await fetch(pageImage.replace("/games/knowledge-integration/", "/games/knowledge-integration-other/"), {headers:{"X-Knowledge-Admin":"integration-only"}});
  assert.equal(wrongPageGame.status, 404);
  const catalogueSession = `${front}/api/rules/knowledge/session`;
  const login = await fetch(catalogueSession, {method:"POST", headers:{"X-Knowledge-Admin":"integration-only", Origin:front}});
  assert.equal(login.status, 200);
  assert.equal((await login.json()).authenticated, true);
  const cookie = login.headers.get("set-cookie").split(";",1)[0];
  assert.equal((await fetch(`${front}/api/rules/knowledge/games`, {headers:{Cookie:cookie}})).status, 200);
  assert.equal((await fetch(pageImage, {headers:{Cookie:cookie}})).status, 200);
  // WP-6: Verify legacy write routes (games creation, rulebooks upload-url, import, multipart upload) across invalid, CSRF, valid, and revoked credentials
  const gamesRoute = `${front}/api/rules/knowledge/games`;
  const uploadUrlRoute = `${front}/api/rules/knowledge/games/${fixture.game_id}/rulebooks/upload-url`;
  const importRoute = `${front}/api/rules/knowledge/games/${fixture.game_id}/rulebooks/import`;
  const rulebooksRoute = `${front}/api/rules/knowledge/games/${fixture.game_id}/rulebooks`;
  // 1. Unauthenticated and invalid credentials -> 401
  assert.equal((await fetch(gamesRoute, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({id:"unauth-game", name:"Unauth"})})).status, 401);
  assert.equal((await fetch(gamesRoute, {method:"POST", headers:{"Content-Type":"application/json", "X-Knowledge-Admin":"wrong-password"}, body:JSON.stringify({id:"unauth-game", name:"Unauth"})})).status, 401);
  assert.equal((await fetch(uploadUrlRoute, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({filename:"test.pdf"})})).status, 401);
  assert.equal((await fetch(uploadUrlRoute, {method:"POST", headers:{"Content-Type":"application/json", "X-Knowledge-Admin":"wrong-password"}, body:JSON.stringify({filename:"test.pdf"})})).status, 401);
  assert.equal((await fetch(rulebooksRoute, {method:"POST", headers:{"X-Knowledge-Admin":"wrong-password"}, body:(() => { const fd = new FormData(); fd.set("file", new Blob(["%PDF-1.4"], {type:"application/pdf"}), "test.pdf"); return fd; })()})).status, 401);
  // 2. Cookie-authenticated mutation without Origin or with cross-site Origin -> 403
  assert.equal((await fetch(gamesRoute, {method:"POST", headers:{"Content-Type":"application/json", Cookie:cookie}, body:JSON.stringify({id:"csrf-game", name:"CSRF"})})).status, 403);
  assert.equal((await fetch(uploadUrlRoute, {method:"POST", headers:{"Content-Type":"application/json", Cookie:cookie, Origin:"https://evil.test"}, body:JSON.stringify({filename:"test.pdf"})})).status, 403);
  // 3. Valid cookie + same-site Origin passes auth gate
  const createdGameRes = await fetch(gamesRoute, {method:"POST", headers:{"Content-Type":"application/json", Cookie:cookie, Origin:front}, body:JSON.stringify({id:"wp6-verified-game", name:"WP6 Verified Game"})});
  assert.equal(createdGameRes.status, 200);
  assert.equal((await createdGameRes.json()).id, "wp6-verified-game");
  // upload-url with valid cookie passes auth gate and reaches backend (400 for non-pdf, 503 for unconfigured GCS bucket)
  assert.equal((await fetch(uploadUrlRoute, {method:"POST", headers:{"Content-Type":"application/json", Cookie:cookie, Origin:front}, body:JSON.stringify({filename:"rules.pdf"})})).status, 503);
  // import route in KNOWLEDGE_LOCAL_ONLY=true returns 410
  assert.equal((await fetch(importRoute, {method:"POST", headers:{"Content-Type":"application/json", Cookie:cookie, Origin:front}, body:JSON.stringify({object_name:"obj.pdf", filename:"rules.pdf"})})).status, 410);
  // 4. Logout revokes the session cookie for all legacy write routes -> 401
  assert.equal((await fetch(catalogueSession, {method:"DELETE", headers:{Cookie:cookie, Origin:front}})).status, 200);
  assert.equal((await fetch(pageImage, {headers:{Cookie:cookie}})).status, 401);
  assert.equal((await fetch(gamesRoute, {method:"POST", headers:{"Content-Type":"application/json", Cookie:cookie, Origin:front}, body:JSON.stringify({id:"revoked-game", name:"Revoked"})})).status, 401);
  assert.equal((await fetch(uploadUrlRoute, {method:"POST", headers:{"Content-Type":"application/json", Cookie:cookie, Origin:front}, body:JSON.stringify({filename:"rules.pdf"})})).status, 401);
  assert.equal((await fetch(rulebooksRoute, {method:"POST", headers:{Cookie:cookie, Origin:front}, body:(() => { const fd = new FormData(); fd.set("file", new Blob(["%PDF-1.4"], {type:"application/pdf"}), "test.pdf"); return fd; })()})).status, 401);
  assert.equal((await fetch(base + importPath + "/answers")).status, 401);
  const savedAnswers = await privateGet(importPath + "/answers?offset=0");
  assert.equal(savedAnswers.jobs[0].result.answer_id, fixture.feedback_answer_id);
  assert.equal(savedAnswers.jobs[0].question.version, snapshot.version);
  const feedback = {answer_id:fixture.feedback_answer_id, kind:"unclear", comment:"需要更清楚的說明"};
  await request(importPath + "/feedback", feedback, 401, false);
  assert.equal((await fetch(base + importPath + "/feedback")).status, 401);
  const savedFeedback = await request(importPath + "/feedback", feedback);
  assert.equal((await request(importPath + "/feedback", feedback)).id, savedFeedback.id);
  const feedbackHistory = await privateGet(importPath + "/feedback?offset=0");
  assert.equal(feedbackHistory.items.length, 1);
  assert.equal(feedbackHistory.items[0].record.question, "回饋測試問題");
  assert.equal(feedbackHistory.items[0].record.answer.model, "fixture-no-inference");
  assert.equal((await privateGet(importPath + "/quality")).candidates.length, 0);
  const contextBody = {settings_version:initialSettings.settings_version, expected_revision:0, confirmed_context:{players:"2", stage:"第一回合"}};
  await request(importPath + "/context", contextBody, 401, false);
  assert.equal((await fetch(base + importPath + `/context?settings_version=${initialSettings.settings_version}`)).status, 401);
  const savedContext = await request(importPath + "/context", contextBody);
  assert.equal(savedContext.revision, 1);
  assert.deepEqual(await privateGet(importPath + `/context?settings_version=${initialSettings.settings_version}`), savedContext);
  assert.deepEqual(await request(importPath + "/context", contextBody), savedContext);
  await request(importPath + "/context", {...contextBody, confirmed_context:{players:"3"}}, 409);
  assert.equal((await privateGet(importPath + `/context?settings_version=${correctedSettings.settings_version}`)).revision, 0);
  const backgroundQuestion = {question:"保存這個問題供稍後查閱", version:snapshot.version, settings_version:initialSettings.settings_version, request_id:"integration-question-001"};
  await request(importPath + "/questions", backgroundQuestion, 401, false);
  const queued = await request(importPath + "/questions", backgroundQuestion, 202);
  assert.equal(queued.status, "queued");
  assert.equal(queued.question.settings_version, initialSettings.settings_version);
  assert.deepEqual(await request(importPath + "/questions", backgroundQuestion, 202), queued);
  await request(importPath + "/questions", {...backgroundQuestion, question:"不同問題不覆寫原工作"}, 409);
  assert.deepEqual(await privateGet(importPath + `/questions/${queued.id}`), queued);
  assert.equal((await privateGet(importPath + "/questions?offset=0")).jobs[0].id, queued.id);
  assert.equal((await request(importPath + `/questions/${queued.id}/cancel`, {})).status, "cancelled");
  assert.equal((await privateGet(importPath + `/questions/${queued.id}`)).status, "cancelled");
  const locations = await (await fetch(base + importPath + "/locations", {headers:{"X-Knowledge-Admin":"integration-only"}})).json();
  assert.equal(locations.locations[0].block, 1);
  const crop = await fetch(base + importPath + "/pages/1/blocks/1/image", {headers:{"X-Knowledge-Admin":"integration-only"}});
  assert.equal(crop.status, 200);
  assert.equal(crop.headers.get("content-type"), "image/png");
  assert.equal(crop.headers.get("cache-control"), "private, no-store");
  assert.equal((await fetch(base + importPath + "/pages/1/blocks/1/image")).status, 401);
  assert.equal(current.version, fixture.version);
  await request("/drafts", {text:fixture.text, base_version:fixture.version}, 401, false);
  const pending = await request("/drafts", {text:fixture.text.replaceAll("已確認", "待確認"), base_version:fixture.version});
  await request("/publish", {version:pending.version, expected_version:fixture.version, confirmed:true}, 422);
  const question = {question:"支付多少資源？", version:fixture.version, request_id:"00000000-0000-4000-8000-000000000001"};
  const answer = await request("/ask", question);
  assert.equal(answer.kind, "faq");
  assert.deepEqual(answer.citations, ["R1"]);
  assert.deepEqual(await request("/ask", question), answer);
  await request("/ask", {...question, question:"別的問題"}, 409);
  const visual = fixture.document.blocks.find(b => b.kind === "圖片");
  const image = await fetch(`${base}/visuals/${visual.fields.資產}?version=${fixture.version}`);
  assert.equal(image.status, 200);
  assert.equal(image.headers.get("content-type"), "image/png");
  const other = await fetch(`${front}/api/rules/knowledge/games/knowledge-integration-other/editorial/visuals/${visual.fields.資產}?version=${fixture.version}`);
  assert.equal(other.status, 404);
  const zip = await fetch(base + "/visuals/export", {method:"POST", headers:{"Content-Type":"application/json", "X-Knowledge-Admin":"integration-only"}, body:JSON.stringify({document:fixture.document})});
  assert.equal(zip.status, 200);
  assert.equal(zip.headers.get("content-type"), "application/zip");
  assert.equal(Buffer.from(await zip.arrayBuffer()).subarray(0,2).toString(), "PK");
  const draft = await request("/drafts", {text:fixture.text, base_version:fixture.version});
  const chapters = await privateGet(`/review/${draft.version}`);
  for (const chapter of chapters.chapters) await request("/review", {version:draft.version, chapter:chapter.id, approved:true});
  await request("/publish", {version:draft.version, expected_version:fixture.version, confirmed:true});
  const publicCatalogue = await fetch(front + "/api/rules/knowledge/games?public=1");
  assert.equal(publicCatalogue.status, 200);
  const publicGames = (await publicCatalogue.json()).games;
  assert(publicGames.some(game => game.id === fixture.game_id));
  assert(publicGames.every(game => game.status === "published"));
  const published = await fetch(base + "?public=1");
  assert.equal(published.status, 200);
  assert.equal((await published.json()).version, draft.version);
  await request("/publish", {version:draft.version, expected_version:fixture.version, confirmed:true}, 409);
  console.log("PASS: real Next.js → FastAPI → isolated SQLite/storage: durable question submit/replay/conflict/history/cancel, settings correction/history/conflict, draft gates, publication/conflict, FAQ/replay, image isolation, digest-bound original page images and ZIP. No model inference.");
}

try {
  assert(existsSync(python), "Python not found. Set KNOWLEDGE_PYTHON to the backend virtualenv interpreter.");
  assert(existsSync(resolve(backend, "tests/rule_knowledge/integration_server.py")), "Integration backend fixture not found.");
  assert(frontPort !== backPort, "Frontend and backend ports must differ");
  await Promise.all([freePort(frontPort), freePort(backPort)]);
  const env = {...process.env, KNOWLEDGE_INTEGRATION_BACKEND_PORT:String(backPort), PYTHONDONTWRITEBYTECODE:"1"};
  start(python, ["tests/rule_knowledge/integration_server.py"], backend, env);
  await ready(`${back}/health`);
  start(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--hostname", "127.0.0.1", "--port", String(frontPort)], root, {
    ...env, BOARDGAME_RULES_API_URL:back, RULES_API_KEY:"", ADMIN_PASSWORD:"integration-only",
    KNOWLEDGE_PRIVATE_API_URL:back, KNOWLEDGE_PRIVATE_API_KEY:"integration-only", KNOWLEDGE_LOCAL_ONLY:"true",
    NEXT_PUBLIC_COMMUNITY_GOOGLE_CLIENT_ID:"", NEXT_PUBLIC_TURNSTILE_SITE_KEY:"", COMMUNITY_PROXY_SECRET:"integration-only",
    NOTION_TOKEN:"", NOTION_DATABASE_ID:"", VERCEL:"0",
  });
  await ready(`${front}/api/rules/knowledge/games/knowledge-integration/editorial`);
  console.log(`Isolated reader: ${front}/knowledge/knowledge-integration/reader?mode=published`);
  console.log("Local-only editorial password: integration-only. Stop with Ctrl+C; temporary database is retained for inspection.");
  if (smoke) { await check(); stop(); }
} catch (error) { console.error(error.message); process.exitCode = 1; stop(); }
