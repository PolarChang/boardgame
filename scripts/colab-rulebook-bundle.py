"""Build a self-contained Colab rulebook import bundle ZIP with SHA-256 verification."""

import argparse
import hashlib
import json
import re
import zipfile
from pathlib import Path

REQUIRED_MODULES = (
    "src/config.py",
    "src/database.py",
    "src/gemini_usage.py",
    "src/local_glossary.py",
    "src/local_import_budget.py",
    "src/local_import_worker.py",
    "src/local_inference_queue.py",
    "src/local_runtime.py",
    "src/local_runtime_settings.py",
    "src/local_translation_checks.py",
    "src/local_usage.py",
    "src/models.py",
    "src/source_segments.py",
)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--backend", type=Path, required=True, help="Path to BoardGameRules repository")
    parser.add_argument("--pdf", type=Path, required=True, help="Source PDF file")
    parser.add_argument("--source-sha256", required=True, help="Expected source PDF SHA-256")
    parser.add_argument("--job", required=True, help="32-char hex import job ID")
    parser.add_argument("--game", required=True, help="Game ID (e.g. bgg-344768)")
    parser.add_argument("--pages", nargs="+", type=int, required=True, help="Pages to include in batch.json")
    parser.add_argument("--glossary", type=Path, help="Optional glossary Markdown file")
    parser.add_argument("--skip-images", action="store_true", help="Record skip_images=true in batch.json")
    parser.add_argument("--output", type=Path, required=True, help="Output ZIP path")
    args = parser.parse_args()

    if not re.fullmatch(r"[0-9a-f]{32}", args.job):
        parser.error("Expected a 32-char hex import job ID")
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,80}", args.game):
        parser.error("Invalid game ID")

    pdf_bytes = args.pdf.read_bytes()
    actual_pdf_sha = hashlib.sha256(pdf_bytes).hexdigest()
    if actual_pdf_sha != args.source_sha256.lower():
        parser.error(f"Source PDF SHA-256 mismatch: expected {args.source_sha256}, got {actual_pdf_sha}")

    batch_script = Path(__file__).with_name("colab-rulebook-batch.py")
    if not batch_script.is_file():
        parser.error(f"Missing batch script: {batch_script}")

    pages = sorted(set(args.pages))
    manifest = {
        "job": args.job,
        "game": args.game,
        "source_sha256": actual_pdf_sha,
        "pdf": args.pdf.name,
        "pages": pages,
        "skip_images": bool(args.skip_images),
        "glossary": "glossary.md" if args.glossary else None,
    }

    args.output.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(args.output, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for rel in REQUIRED_MODULES:
            src_file = args.backend / rel
            if not src_file.is_file():
                parser.error(f"Missing required backend module: {src_file}")
            archive.write(src_file, arcname=rel)
        archive.write(batch_script, arcname="batch.py")
        archive.write(batch_script.with_name("colab_teaching.py"), arcname="colab_teaching.py")
        archive.writestr(args.pdf.name, pdf_bytes)
        if args.glossary:
            archive.write(args.glossary, arcname="glossary.md")
        archive.writestr("batch.json", json.dumps(manifest, ensure_ascii=False, indent=2))

    bundle_sha = hashlib.sha256(args.output.read_bytes()).hexdigest()
    print(json.dumps({
        "output": str(args.output),
        "sha256": bundle_sha,
        "pages": pages,
        "skip_images": bool(args.skip_images),
        "glossary": str(args.glossary) if args.glossary else None,
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
