"""Background queue runner for B-class (scanned / low-text) rulebook draft imports.

Processes a JSON queue manifest sequentially using either local Ollama or a reused
Colab T4 runtime (`colab-rulebook-cli.py run-bg`), saving durable per-page checkpoints
and optionally returning completed pages to the private import API as `review` drafts.
Never auto-publishes or marks blocks as confirmed.
"""

import argparse
import hashlib
import json
import os
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

SCRIPTS_DIR = Path(__file__).resolve().parent


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def load_state(path: Path) -> dict:
    if path.is_file():
        return json.loads(path.read_text(encoding="utf-8"))
    return {"updated_at": utc_now(), "jobs": {}}


def save_state(path: Path, state: dict) -> None:
    state["updated_at"] = utc_now()
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(path)


def inspect_pdf(pdf_path: Path) -> dict:
    import fitz

    raw = pdf_path.read_bytes()
    sha = hashlib.sha256(raw).hexdigest()
    with fitz.open(stream=raw, filetype="pdf") as pdf:
        total = len(pdf)
        text_pages = sum(len(p.get_text().strip()) >= 100 for p in pdf)
    return {"sha256": sha, "pages": total, "text_pages": text_pages}


def resolve_pages(entry: dict, total_pages: int) -> list[int]:
    spec = entry.get("pages", "all")
    if spec == "all":
        return list(range(1, total_pages + 1))
    if isinstance(spec, list) and all(isinstance(p, int) for p in spec):
        return sorted(set(spec))
    raise ValueError(f"Invalid pages spec: {spec!r}")


def resolve_backend_python(backend: Path) -> str:
    for candidate in (
        backend / ".venv" / "Scripts" / "python.exe",
        backend / ".venv" / "bin" / "python",
    ):
        if candidate.is_file():
            return str(candidate)
    return sys.executable


def run_local_job(entry: dict, pdf_info: dict, pages: list[int], backend: Path, out_root: Path) -> list[Path]:
    cmd = [
        resolve_backend_python(backend),
        str(SCRIPTS_DIR / "colab-rulebook-batch.py"),
        str(backend),
        str(Path(entry["pdf"]).resolve()),
        str(out_root.resolve()),
        "--job",
        entry["job"],
        "--game",
        entry["game"],
        "--source-sha256",
        pdf_info["sha256"],
        "--pages",
        *[str(p) for p in pages],
    ]
    if entry.get("glossary"):
        cmd.extend(["--glossary", str(Path(entry["glossary"]).resolve())])
    if entry.get("skip_images"):
        cmd.append("--skip-images")
    env = {
        **os.environ,
        "LOCAL_IMPORT_WORK_CALLS": str(entry.get("max_calls", 60)),
        "LOCAL_IMPORT_WORK_TOKENS": str(entry.get("max_tokens", 800000)),
        "LOCAL_IMPORT_WORK_SECONDS": str(entry.get("max_seconds", 3600)),
        "PYTHONUNBUFFERED": "1",
    }
    subprocess.run(cmd, check=True, env=env)
    job_dir = out_root / entry["job"] / pdf_info["sha256"]
    return [job_dir / f"page-{p:04d}.json" for p in pages if (job_dir / f"page-{p:04d}.json").is_file()]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", type=Path, required=True, help="JSON queue manifest path")
    parser.add_argument("--backend", type=Path, default=Path("D:/BoardGameRules"))
    parser.add_argument("--out-dir", type=Path, default=Path("tmp/queue-results"))
    parser.add_argument("--state-file", type=Path, default=Path("tmp/queue-state.json"))
    parser.add_argument("--engine", choices=["local-ollama", "colab"], default="local-ollama")
    parser.add_argument("--return-server", help="Optional private FastAPI origin (e.g. http://127.0.0.1:8014) to return completed pages")
    parser.add_argument("--dry-run", action="store_true", help="Validate manifest, PDFs, SHA-256, and job IDs without calling any model")
    args = parser.parse_args()

    manifest = json.loads(args.manifest.read_text(encoding="utf-8"))
    entries = manifest.get("jobs", [])
    if not isinstance(entries, list) or not entries:
        raise SystemExit("Manifest has no jobs.")

    state = load_state(args.state_file)
    summary = []

    for entry in entries:
        key = entry.get("slug") or entry["game"]
        pdf_path = Path(entry["pdf"])
        if not pdf_path.is_file():
            record = {"slug": key, "status": "missing_pdf", "pdf": str(pdf_path)}
            summary.append(record)
            print(json.dumps(record, ensure_ascii=False), flush=True)
            continue

        info = inspect_pdf(pdf_path)
        expected_sha = entry.get("source_sha256")
        if expected_sha and info["sha256"] != expected_sha.lower():
            record = {"slug": key, "status": "sha256_mismatch", "expected": expected_sha, "actual": info["sha256"]}
            summary.append(record)
            print(json.dumps(record, ensure_ascii=False), flush=True)
            continue

        pages = resolve_pages(entry, info["pages"])
        prev = state["jobs"].get(key, {})
        if prev.get("status") == "completed" and not args.dry_run:
            record = {"slug": key, "status": "skipped_already_completed", "pages": len(pages)}
            summary.append(record)
            print(json.dumps(record, ensure_ascii=False), flush=True)
            continue

        if args.dry_run:
            ready = bool(entry.get("job")) and len(str(entry.get("job", ""))) == 32
            record = {
                "slug": key,
                "game": entry["game"],
                "job_configured": ready,
                "pages": len(pages),
                "text_pages": info["text_pages"],
                "sha256": info["sha256"],
                "max_calls": entry.get("max_calls", 60),
                "status": "ready" if ready else "needs_import_job_id",
            }
            summary.append(record)
            print(json.dumps(record, ensure_ascii=False), flush=True)
            continue

        if not entry.get("job"):
            record = {"slug": key, "status": "skipped_no_job_id"}
            state["jobs"][key] = {**record, "updated_at": utc_now()}
            save_state(args.state_file, state)
            summary.append(record)
            print(json.dumps(record, ensure_ascii=False), flush=True)
            continue

        started = time.monotonic()
        state["jobs"][key] = {"status": "running", "started_at": utc_now(), "engine": args.engine}
        save_state(args.state_file, state)
        try:
            if args.engine == "local-ollama":
                produced = run_local_job(entry, info, pages, args.backend, args.out_dir)
            else:
                raise RuntimeError("For colab engine, package with scripts/colab-rulebook-bundle.py and run scripts/colab-rulebook-cli.py run-bg.")

            returned = False
            if args.return_server and len(produced) == len(pages):
                import urllib.request
                from dotenv import dotenv_values
                env_file = args.backend / ".env"
                file_env = dotenv_values(env_file) if env_file.is_file() else {}
                admin_key = os.environ.get("KNOWLEDGE_ADMIN_KEY") or file_env.get("KNOWLEDGE_ADMIN_KEY") or ""
                rules_key = os.environ.get("RULES_API_KEY") or file_env.get("RULES_API_KEY") or ""
                headers = {
                    "X-Knowledge-Admin": admin_key,
                    "X-Rules-API-Key": rules_key,
                }
                url = f"{args.return_server.rstrip('/')}/api/knowledge/games/{entry['game']}/editorial/imports"
                with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=20) as resp:
                    jobs_list = json.load(resp).get("jobs", [])
                remote_job = next((item for item in jobs_list if item["id"] == entry["job"]), None)
                already_done = set(remote_job.get("completed_pages", [])) if remote_job else set()
                missing_files = [
                    p for p in produced
                    if int(p.stem.split("-")[-1]) not in already_done
                ]
                if missing_files:
                    subprocess.run(
                        [
                            sys.executable,
                            str(SCRIPTS_DIR / "colab-rulebook-return.py"),
                            "--server",
                            args.return_server,
                            "--game",
                            entry["game"],
                            "--job",
                            entry["job"],
                            *[str(p) for p in missing_files],
                        ],
                        check=True,
                        env={**os.environ, "KNOWLEDGE_ADMIN_KEY": admin_key, "RULES_API_KEY": rules_key},
                    )
                returned = True

            record = {
                "slug": key,
                "status": "completed" if len(produced) == len(pages) else "partial",
                "produced_pages": len(produced),
                "target_pages": len(pages),
                "returned_to_review": returned,
                "elapsed_seconds": round(time.monotonic() - started, 1),
                "updated_at": utc_now(),
            }
            state["jobs"][key] = record
            save_state(args.state_file, state)
            summary.append(record)
            print(json.dumps(record, ensure_ascii=False), flush=True)
        except Exception as err:
            record = {
                "slug": key,
                "status": "failed",
                "error": str(err),
                "elapsed_seconds": round(time.monotonic() - started, 1),
                "updated_at": utc_now(),
            }
            state["jobs"][key] = record
            save_state(args.state_file, state)
            summary.append(record)
            print(json.dumps(record, ensure_ascii=False), file=sys.stderr, flush=True)

    print(json.dumps({"dry_run": args.dry_run, "total": len(summary), "results": summary}, ensure_ascii=False, indent=2), flush=True)


if __name__ == "__main__":
    main()
