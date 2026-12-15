"""Run the existing rulebook importer against a fixed PDF and page batch."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import tempfile


def save_checkpoint(path, content):
    with tempfile.NamedTemporaryFile(
        dir=path.parent, suffix=".tmp", mode="w", encoding="utf-8", delete=False
    ) as staging:
        candidate = Path(staging.name)
        json.dump(content, staging, ensure_ascii=False)
        staging.flush()
        os.fsync(staging.fileno())
    candidate.replace(path)
    if json.loads(path.read_text(encoding="utf-8")) != content:
        raise RuntimeError(f"Checkpoint readback failed: {path}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("repository", type=Path)
    parser.add_argument("pdf", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--job", required=True)
    parser.add_argument("--game", required=True)
    parser.add_argument("--source-sha256", required=True)
    parser.add_argument("--pages", nargs="+", type=int, required=True)
    parser.add_argument("--glossary", type=Path, help="Editorial Markdown containing terminology blocks")
    parser.add_argument("--skip-images", action="store_true", help="Skip embedded image VL calls on text-layer pages")
    parser.add_argument("--cache-only", action="store_true", help="Assemble pages only from existing cache (0 model calls)")
    parser.add_argument("--work-id", help="Optional explicit work budget ID (must stay fixed across resumes)")
    parser.add_argument("--inspect-only", action="store_true")
    parser.add_argument("--max-new-pages", type=int)
    args = parser.parse_args()

    if not re.fullmatch(r"[0-9a-f]{32}", args.job):
        parser.error("Expected an import job ID")
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,80}", args.game):
        parser.error("Invalid game ID")
    if args.max_new_pages is not None and args.max_new_pages < 1:
        parser.error("Expected a positive page limit")
    raw = args.pdf.read_bytes()
    if hashlib.sha256(raw).hexdigest() != args.source_sha256:
        parser.error("Source PDF digest mismatch")

    output = args.output.resolve() / args.job / args.source_sha256
    runtime = output / "runtime"
    os.environ["KNOWLEDGE_LOCAL_ROOT"] = str(runtime)
    os.environ["KNOWLEDGE_DISABLE_LOCAL_ENV"] = "true"
    if args.cache_only:
        os.environ["LOCAL_IMPORT_WORK_CALLS"] = "0"
    for name in ("DATABASE_URL", "DB_HOST", "RULEBOOK_STORAGE_BUCKET"):
        os.environ.pop(name, None)
    sys.path.insert(0, str(args.repository.resolve()))

    import fitz
    from src import local_import_worker
    from src.local_glossary import audit_rules, read_glossary
    from src.local_import_budget import work_scope
    from src.local_import_worker import page_work
    from src.local_usage import document_scope

    glossary = read_glossary(args.glossary) if args.glossary else {}
    teaching_hash = None
    if args.glossary and re.search(r"^(遊戲ID|來源SHA256|統一替換|分章)[:：]",
                                   args.glossary.read_text(encoding="utf-8-sig"), re.M):
        import colab_teaching
        terms = colab_teaching.glossary(args.glossary, args.game, args.source_sha256)
        teaching_hash = colab_teaching.term_hash(terms)
        if [(t["原文"], t["中文"]) for t in terms] != [(k, v["chinese"]) for k, v in glossary.items()]:
            parser.error("Teaching glossary disagrees with translation prompt")
        for entry in glossary.values():
            entry["aliases"] = []
    if not args.inspect_only and (teaching_hash or output.exists()):
        import colab_teaching
        colab_teaching.check_resume(output, args.game, args.job, args.source_sha256, teaching_hash)
    if args.cache_only:
        def _cache_miss(*_args, **_kwargs):
            raise ValueError("Local output missing fields")
        local_import_worker.local_chat = _cache_miss

    pages = sorted(set(args.pages))
    with fitz.open(stream=raw, filetype="pdf") as pdf:
        if pages[0] < 1 or pages[-1] > len(pdf):
            parser.error("Page outside source PDF")
        for directory in ("cache", "data", "db"):
            (runtime / directory).mkdir(parents=True, exist_ok=True)
        # Keep the work budget tied to the requested page selection across restarts.
        work_id = args.work_id or f"colab:{args.job}:{','.join(map(str, pages))}"
        prefix = "inspection" if args.inspect_only else "page"
        completed = 0
        with document_scope(args.game, args.job, args.source_sha256), work_scope(args.game, "import", work_id):
            for page in pages:
                path = output / f"{prefix}-{page:04d}.json"
                identity = {"job_id": args.job, "game_id": args.game, "source_sha256": args.source_sha256}
                if path.exists():
                    saved = json.loads(path.read_text(encoding="utf-8"))
                    if saved.get("teaching_hash") != teaching_hash and not args.inspect_only:
                        raise RuntimeError("Teaching glossary changed. Use a separate output directory.")
                    if any(saved[key] != value for key, value in identity.items()) or saved["result"]["page"] != page:
                        raise RuntimeError(f"Wrong checkpoint identity: {path}")
                    print(f"Reused {path}", flush=True)
                    continue
                result = page_work(
                    pdf,
                    page,
                    runtime / "cache",
                    args.game,
                    glossary=glossary,
                    inspect_only=args.inspect_only,
                    skip_images=args.skip_images,
                )
                if glossary and not args.inspect_only:
                    findings = audit_rules(glossary, result.get("rules", []))
                    for finding in findings:
                        result["warnings"].append(
                            f"區塊 {finding['block']} 術語待核對：{finding['term']} 預期譯為「{finding['expected']}」"
                        )
                    result["warnings"] = result["warnings"][:100]
                if teaching_hash and not args.inspect_only:
                    identity["teaching_hash"] = teaching_hash
                save_checkpoint(path, {**identity, "result": result})
                print(f"Saved {path}", flush=True)
                completed += 1
                if completed == args.max_new_pages:
                    break


if __name__ == "__main__":
    main()
