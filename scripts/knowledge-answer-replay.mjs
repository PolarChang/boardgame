import { spawnSync } from "node:child_process";
import { resolve, join } from "node:path";
import { existsSync } from "node:fs";

const root = resolve(import.meta.dirname, "..");
const backend = resolve(process.env.KNOWLEDGE_BACKEND_DIR || join(root,"../BoardGameRules"));
const python = process.env.KNOWLEDGE_PYTHON || join(backend,process.platform === "win32" ? ".venv-cloud/Scripts/python.exe" : ".venv/bin/python");
if (!existsSync(python)) throw new Error("Missing backend Python; set KNOWLEDGE_PYTHON.");
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => /^(PATH|SYSTEMROOT|WINDIR|TEMP|TMP|COMSPEC|PATHEXT|USERPROFILE|APPDATA|LOCALAPPDATA)$/i.test(key)));
const result = spawnSync(python,["-X","utf8",join(root,"scripts/knowledge-answer-replay.py"),"--backend",backend,...process.argv.slice(2)],{
  cwd:root,env:{...env,KNOWLEDGE_DISABLE_LOCAL_ENV:"true",PYTHONDONTWRITEBYTECODE:"1"},
  windowsHide:true,stdio:"inherit",timeout:60000,
});
if (result.error) console.error(result.error.message);
process.exitCode = result.status ?? 1;
