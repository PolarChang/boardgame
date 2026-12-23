// Disposable Next application snapshot. No production API handlers or credentials.
import { cp, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import net from "node:net";
import { games, picksData, release, sourceHtml } from "./fixtures.mjs";
import { qaQuestion, qaAnswer, qaRelease, qaSourceHtml } from "./qa-fixture.mjs";

const root = resolve(import.meta.dirname, "../..");
const port = Number(process.env.VERIFICATION_CALIBRATION_PORT ?? 3026);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("Invalid fixture port");
await new Promise((done, reject) => {
  const probe = net.createServer();
  probe.once("error", reject);
  probe.listen(port, "127.0.0.1", () => probe.close(done));
});
const fault = process.env.VERIFICATION_FAULT || "none";
if (!["none", "ignore-time", "wrong-source"].includes(fault)) throw new Error("Unknown calibration fault");
await mkdir(join(root, "tmp/verification"), { recursive: true });
const snapshot = await mkdtemp(join(root, "tmp/verification/app-"));
const hashes = {};
await cp(join(root, "src"), join(snapshot, "src"), { recursive: true, filter: async path => {
  const relative = path.slice(root.length + 1).replaceAll("\\", "/");
  if (relative === "src/app/api" || /\.(test|spec)\.[^.]+$/.test(path)) return false;
  try { const bytes = await readFile(path); hashes[relative] = createHash("sha256").update(bytes).digest("hex"); } catch (error) { if (error.code !== "EISDIR" && error.code !== "EPERM") throw error; }
  return true;
} });
for (const file of ["tsconfig.json", "tailwind.config.ts", "postcss.config.mjs"]) {
  await cp(join(root, file), join(snapshot, file));
  hashes[file] = createHash("sha256").update(await readFile(join(root,file))).digest("hex");
}
for (const file of ["package.json", "package-lock.json", "scripts/verification/fixtures.mjs", "scripts/verification/flows.e2e.ts", "scripts/verification/playwright.config.ts", "scripts/verification/server.mjs", "scripts/verification/calibrate.mjs"]) {
  hashes[file] = createHash("sha256").update(await readFile(join(root,file))).digest("hex");
}
await writeFile(join(snapshot, "package.json"), JSON.stringify({ private: true }));
await writeFile(join(snapshot, "next.config.mjs"), `export default { devIndicators: false, experimental: { externalDir: true }, turbopack: { root: ${JSON.stringify(root)} } };`);
// Keep the real Home logic; swap only its external data adapter.
for (const path of ["src/app/page.tsx", "src/app/games/[id]/page.tsx", "src/app/picks/page.tsx"]) {
  const file = join(snapshot, path);
  const page = await readFile(file, "utf8");
  const collectionImport = /from ["']@\/lib\/collection-games["']/;
  if (!collectionImport.test(page)) throw new Error(`Collection adapter changed in ${path}`);
  let nextPage = page.replace(collectionImport, 'from "@/lib/verification-data"');
  if (path === "src/app/picks/page.tsx") {
    const picksImport = /from ["']@\/lib\/picks-source["']/;
    if (!picksImport.test(nextPage)) throw new Error("Picks adapter changed");
    nextPage = nextPage.replace(picksImport, 'from "@/lib/verification-data"');
  }
  await writeFile(file, nextPage);
}
await writeFile(join(snapshot, "src/lib/verification-data.ts"), `export async function getCollectionGames() { return ${JSON.stringify(games)}; }\nexport async function getPicks() { return ${JSON.stringify(picksData)}; }`);
// Analyzer coverage uses the tracked public catalogue snapshot, not a live collection.
const analyzerPage = join(snapshot, "src/app/analyzer/page.tsx");
const analyzerSource = await readFile(analyzerPage, "utf8");
const analyzerImport = /^[\t ]*import\s*\{\s*getCollectionGames\s*,?\s*\}\s*from\s*(['"])@\/lib\/collection-games\1[\t ]*;?[\t ]*\r?$/gm;
if (analyzerSource.match(analyzerImport)?.length !== 1 || analyzerSource.match(/(['"])@\/lib\/collection-games\1/g)?.length !== 1) throw new Error("Analyzer collection adapter changed");
await writeFile(analyzerPage, analyzerSource.replace(analyzerImport, "async function getCollectionGames(): Promise<import('@/lib/types').NotionGame[]> { throw new Error('Fixture collection provider unavailable'); }"));
// Avoid font downloads; retain the real layout, navigation and CSS. Not a typography test.
let layout = await readFile(join(snapshot, "src/app/layout.tsx"), "utf8");
layout = layout.replace(/^import .* from "next\/font\/google";\r?\n/m, "");
for (const name of ["cinzel", "dmSans", "cormorant", "notoSansTC"]) {
  const pattern = new RegExp(`const ${name} = [\\s\\S]*?\\n\\}\\);`);
  if (!pattern.test(layout)) throw new Error(`Font adapter changed: ${name}`);
  layout = layout.replace(pattern, `const ${name} = { variable: "" };`);
}
await writeFile(join(snapshot, "src/app/layout.tsx"), layout);
if (fault === "ignore-time") {
  const file = join(snapshot, "src/components/GameGallery.tsx");
  const source = await readFile(file, "utf8");
  const trigger = "game.playTime !== 0 && game.playTime > maxPlayTime";
  if (!source.includes(trigger)) throw new Error("Calibration mutation no longer matches");
  await writeFile(file, source.replace(trigger, "false"));
}
// Reader metadata uses the public knowledge catalogue server-side.
const readerLayout = join(snapshot, "src/app/knowledge/[gameId]/reader/layout.tsx");
const readerSource = await readFile(readerLayout, "utf8");
await writeFile(readerLayout, readerSource.replace(
  'import { fetchPublicKnowledgeGames } from "@/lib/site-discovery";',
  'async function fetchPublicKnowledgeGames() { return [{ id: "harbor", name: "驗證港灣", chineseName: undefined }]; }',
));
const published = release(`http://127.0.0.1:${port}`);
const qaPublished = qaRelease(`http://127.0.0.1:${port}`);
const qaImage = await readFile(join(root, "scripts/verification/assets/hegemony-page-16.png"));
for (const file of ["scripts/verification/qa-fixture.mjs", "scripts/verification/qa.e2e.ts"]) hashes[file] = createHash("sha256").update(await readFile(join(root, file))).digest("hex");
hashes["qa-original-image"] = createHash("sha256").update(qaImage).digest("hex");
if (fault === "wrong-source") published.document.blocks.find(block => block.id === "S1").fields.網址 = `http://127.0.0.1:${port}/verification-source#page-1`;
const api = join(snapshot, "src/app/api/[...path]");
await mkdir(api, { recursive: true });
await writeFile(join(api, "route.ts"), `export async function GET(request: Request) {
 const p = new URL(request.url).pathname;
 if (p === '/api/games') return Response.json(${JSON.stringify(games)});
 if (p === '/api/rules/knowledge/games') return Response.json({games:[{id:'harbor',name:'驗證港灣'},{id:'hegemony',name:'Hegemony'}]});
 if (p === '/api/rules/knowledge/games/harbor/editorial') return Response.json(${JSON.stringify(published)});
 if (p === '/api/rules/knowledge/games/hegemony/editorial') return Response.json(${JSON.stringify(qaPublished)});
 return Response.json({error:'Isolated fixture: no handler'}, {status:404});
}
export async function POST(request: Request) {
 if (new URL(request.url).pathname === '/api/rules/knowledge/games/hegemony/editorial/ask') {
   const body = await request.json();
   if (body.question === ${JSON.stringify(qaQuestion)}) return Response.json({answer:${JSON.stringify(qaAnswer)},citations:['R1'],kind:'faq'});
   if (body.question === '服務失敗測試') return Response.json({error:'測試問答服務不可用'}, {status:503});
   return Response.json({answer:'請補充判斷時點與公司工資等級，不能直接判定。',citations:[],kind:'clarification',missing_context:['stage']});
 }
 return Response.json({error:'Writes disabled'}, {status:403});
}
export const PUT = POST, PATCH = POST, DELETE = POST;`);
await mkdir(join(snapshot, "src/app/verification-source"), { recursive: true });
await writeFile(join(snapshot, "src/app/verification-source/route.ts"), `export function GET() { return new Response(${JSON.stringify(sourceHtml)}, {headers:{'content-type':'text/html; charset=utf-8'}}); }`);
await mkdir(join(snapshot, "src/app/verification-hegemony-source"), { recursive: true });
await writeFile(join(snapshot, "src/app/verification-hegemony-source/route.ts"), `export function GET() { return new Response(${JSON.stringify(qaSourceHtml)}, {headers:{'content-type':'text/html; charset=utf-8'}}); }`);
await mkdir(join(snapshot, "public"), { recursive: true });
await writeFile(join(snapshot, "public/verification-hegemony-original.png"), qaImage);
try {
  await cp(join(root, "public/knowledge/visuals"), join(snapshot, "public/knowledge/visuals"), { recursive: true });
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
const metadata = { port, head: execFileSync("git", ["rev-parse", "HEAD"], {cwd:root, encoding:"utf8"}).trim(),
  scope: "browser E2E with fixture adapters; not real backend integration", snapshot, fault, sourceHashes: hashes,
  fixtureHash: createHash("sha256").update(JSON.stringify({games, release:published,sourceHtml,qaPublished,qaQuestion,qaAnswer,qaSourceHtml})).digest("hex"),
  adapters: ["Home data import", "Analyzer collection provider unavailable", "Google fonts disabled", "API handlers replaced", "synthetic HTML original"] };
await writeFile(join(root, "tmp/verification/version.json"), JSON.stringify(metadata, null, 2));
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => /^(PATH|SYSTEMROOT|WINDIR|TEMP|TMP|COMSPEC|PATHEXT|USERPROFILE|APPDATA|LOCALAPPDATA)$/i.test(key)));
const child = spawn(process.execPath, [join(root,"node_modules/next/dist/bin/next"), "dev", snapshot, "--hostname", "127.0.0.1", "--port", String(port)], { cwd: snapshot, env: {...env, NEXT_TELEMETRY_DISABLED:"1"}, stdio:"inherit", windowsHide:true });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill());
child.on("error", error => { console.error(error); process.exitCode = 1; });
child.on("exit", code => { process.exitCode = code ?? 1; });
