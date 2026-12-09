"""Check manuscript citations against the text of a fixed local PDF."""

import argparse
import hashlib
import re
import subprocess
import sys
import unicodedata
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
CHECK_PUBLICATION = """
import { readFileSync } from "node:fs";
import { parseEditorial } from "./src/lib/editorial";
for (const path of process.argv.slice(1)) {
  const { document, issues, draftIssues } = parseEditorial(readFileSync(path, "utf8"));
  console.log(path, document.blocks.length + " blocks");
  for (const issue of [...(draftIssues ?? []), ...issues]) {
    console.error(issue.id + ": " + issue.message);
    process.exitCode = 1;
  }
}
"""


def normalized(text):
    return " ".join(unicodedata.normalize("NFKC", text).split()).casefold()


def fields_for(block):
    return dict(re.findall(r"^([^：\n]+)：([^\n]*)$", block, re.MULTILINE))


def verify(manuscript, pdf_path):
    text = manuscript.read_text(encoding="utf-8-sig")
    blocks = re.split(r"^#{2,6}\s+(?=來源 |規則 |FAQ |涵蓋 |術語 |文件 )", text, flags=re.MULTILINE)
    sources = {b.splitlines()[0].split()[-1]: fields_for(b) for b in blocks if b.startswith("來源 ")}
    if len(sources) != 1:
        raise ValueError("Expected one source section for the supplied PDF")
    source_id, source_fields = next(iter(sources.items()))
    with pymupdf.open(pdf_path) as pdf:
        pages = [normalized(page.get_text()) for page in pdf]
    if int(source_fields.get("PDF頁數", "0")) != len(pages):
        raise ValueError("Manuscript page count differs from supplied PDF")

    scanned_pdf = not any(pages)
    rules = [b for b in blocks if b.startswith("規則 ")]
    failures = []
    for block in rules:
        rule_id = block.splitlines()[0].split()[-1]
        fields = fields_for(block)
        if fields.get("來源") != source_id:
            failures.append(f"{rule_id}: wrong source ID")
            continue
        indexes = []
        for span in re.split(r"[,，、]", fields.get("PDF頁碼", "")):
            match = re.fullmatch(r"\s*(\d+)\s*(?:[-–]\s*(\d+)\s*)?", span)
            if not match:
                failures.append(f"{rule_id}: invalid page span")
                break
            first, last = int(match[1]), int(match[2] or match[1])
            if not 1 <= first <= last <= len(pages):
                failures.append(f"{rule_id}: page outside PDF")
                break
            indexes.extend(range(first - 1, last))
        else:
            excerpts = re.split(r"\s*(?:\.{3}|…|\[中略\])\s*", fields.get("原文", ""))
            if scanned_pdf:
                if not any(normalized(excerpt) for excerpt in excerpts):
                    failures.append(f"{rule_id}: missing 原文 note for scanned PDF")
            else:
                cited_text = " ".join(pages[index] for index in sorted(set(indexes)))
                if not all(normalized(excerpt) and normalized(excerpt) in cited_text for excerpt in excerpts):
                    failures.append(f"{rule_id}: excerpt absent from cited pages")

    fingerprint = hashlib.sha256(pdf_path.read_bytes()).hexdigest()
    mode_note = " [scanned PDF: skipped text-layer substring match]" if scanned_pdf else ""
    print(f"{manuscript.name}: {len(rules)} rules, {len(pages)} PDF pages, SHA-256 {fingerprint}{mode_note}")
    for failure in failures:
        print(failure, file=sys.stderr)
    return bool(rules) and not failures


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--publication", action="store_true",
                        help="Also check publication format using the repository's TypeScript parser.")
    parser.add_argument("files", nargs="+", type=Path, help="Repeat MANUSCRIPT PDF pairs.")
    args = parser.parse_args()
    if len(args.files) % 2:
        parser.error("Pass a PDF after each manuscript.")
    results = []
    for manuscript, pdf in zip(args.files[::2], args.files[1::2]):
        try:
            results.append(verify(manuscript, pdf))
        except (OSError, ValueError) as error:
            print(f"{manuscript}: {error}", file=sys.stderr)
            results.append(False)
    if not all(results):
        return 1
    if args.publication:
        manuscripts = [str(path.resolve()) for path in args.files[::2]]
        return subprocess.run(
            ["node", "node_modules/tsx/dist/cli.mjs", "-e", CHECK_PUBLICATION, "--", *manuscripts],
            cwd=ROOT, check=False,
        ).returncode
    return 0


if __name__ == "__main__":
    sys.exit(main())
