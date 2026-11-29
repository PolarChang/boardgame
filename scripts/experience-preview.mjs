// Local-only UI fixture proxy. No API request is forwarded to Notion or any other service.
import http from "node:http";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import net from "node:net";

const port = 3014, nextPort = 3015;
const log = { id: "experience-fixture", gameId: "fixture-brass", gameName: "示例：工業桌遊", date: "2026-11-18", durationMinutes: 90, location: "示例桌遊店", notes: "這是隔離體驗預覽資料，不是正式遊玩紀錄。", players: [{ name: "示例玩家", score: 80, isWinner: true }] };
const fixtures = { "/api/dashboard/plays": [log], "/api/games": [{ pageId: "fixture-brass", name: log.gameName, scoreFields: [], victoryConditions: [] }], "/api/players": [{ id: "fixture-player", name: "示例玩家" }] };
let child;
const server = http.createServer((request, response) => {
  const path = new URL(request.url, `http://127.0.0.1:${port}`).pathname;
  if (path.startsWith("/api/")) {
    response.setHeader("content-type", "application/json; charset=utf-8");
    response.setHeader("cache-control", "no-store");
    if (request.method !== "GET" || !(path in fixtures)) { response.writeHead(403); response.end(JSON.stringify({ error: "隔離體驗預覽不允許此 API 操作" })); return; }
    response.end(JSON.stringify(fixtures[path])); return;
  }
  // Only the dashboard and Next's assets are available, including its RSC navigation.
  if (path !== "/dashboard" && !path.startsWith("/_next/") && path !== "/favicon.ico") { response.writeHead(404); response.end("Open /dashboard for the isolated experience preview."); return; }
  const upstream = http.request({ hostname: "127.0.0.1", port: nextPort, path: request.url, method: request.method, headers: { ...request.headers, host: `127.0.0.1:${nextPort}` } }, result => {
    response.writeHead(result.statusCode || 502, result.headers); result.pipe(response);
  });
  upstream.on("error", () => { if (!response.headersSent) response.writeHead(502); response.end("Preview is starting. Reload shortly."); });
  request.pipe(upstream);
});
server.on("upgrade", (request, socket, head) => {
  if (!request.url.startsWith("/_next/")) { socket.destroy(); return; }
  const upstream = net.connect(nextPort, "127.0.0.1", () => {
    const headers = { ...request.headers, host: `127.0.0.1:${nextPort}` };
    upstream.write(`${request.method} ${request.url} HTTP/${request.httpVersion}\r\n${Object.entries(headers).map(([key, value]) => `${key}: ${value}`).join("\r\n")}\r\n\r\n`);
    if (head.length) upstream.write(head);
    socket.pipe(upstream).pipe(socket);
  });
  upstream.on("error", () => socket.destroy()); socket.on("error", () => upstream.destroy());
});
function stop() { child?.kill(); server.close(); }
process.on("SIGINT", stop); process.on("SIGTERM", stop);
server.on("error", error => { console.error(error.message); stop(); process.exitCode = 1; });
server.listen(port, "127.0.0.1", () => {
  child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--hostname", "127.0.0.1", "--port", String(nextPort)], { cwd: resolve(import.meta.dirname, ".."), stdio: "inherit", windowsHide: true });
  child.on("error", error => { console.error(error.message); stop(); process.exitCode = 1; });
  child.on("exit", () => server.close());
  console.log(`Isolated experience preview: http://127.0.0.1:${port}/dashboard; fixture data only; API writes blocked. Stop with Ctrl+C.`);
});
