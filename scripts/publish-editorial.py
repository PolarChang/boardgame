"""Unified parameterized CLI to preflight, publish, sync source PDF pages, and verify an editorial rulebook."""

import argparse
import hashlib
import json
import subprocess
import sys
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from dotenv import dotenv_values

HOST = "https://boardgame-olive.vercel.app"
LIBRARY = "/api/rules/knowledge/games"
SESSION = "/api/rules/knowledge/session"


def check_pdf_text_layer(pdf_path: Path) -> dict:
    import fitz

    with fitz.open(pdf_path) as pdf:
        total = len(pdf)
        text_pages = sum(len(page.get_text().strip()) >= 100 for page in pdf)
        total_chars = sum(len(page.get_text().strip()) for page in pdf)
    return {
        "pages": total,
        "text_layer_pages": text_pages,
        "low_text_pages": total - text_pages,
        "total_chars": total_chars,
        "recommended_pipeline": "direct-text-editorial" if text_pages >= max(1, total - 2) else "colab-ocr-vl",
    }


def extract_field(manuscript: str, prefix: str) -> str:
    for line in manuscript.splitlines():
        if line.startswith(prefix):
            return line.removeprefix(prefix).strip()
    return ""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game", required=True, help="Game ID (e.g. bgg-344768)")
    parser.add_argument("--manuscript", type=Path, required=True, help="Editorial Markdown file")
    parser.add_argument("--pdf", type=Path, required=True, help="Official source PDF file")
    parser.add_argument("--publisher", default="", help="Publisher name (used only if game not yet registered)")
    parser.add_argument("--min-players", type=int, default=1)
    parser.add_argument("--max-players", type=int, default=4)
    parser.add_argument("--host", default=HOST)
    parser.add_argument("--env-file", type=Path, default=Path("D:/BoardGameRules/.env"))
    parser.add_argument("--report", type=Path, help="Output JSON report path")
    parser.add_argument("--dry-run", action="store_true", help="Run preflight & baseline check only; do not publish")
    parser.add_argument("--allow-replace", action="store_true", help="Allow publishing a new edition over an existing one")
    args = parser.parse_args()

    pdf_info = check_pdf_text_layer(args.pdf)
    print("PDF layer check:", json.dumps(pdf_info, ensure_ascii=False), flush=True)

    preflight = subprocess.run([
        sys.executable,
        str(Path(__file__).with_name("verify-editorial-source.py")),
        "--publication",
        str(args.manuscript),
        str(args.pdf),
    ])
    if preflight.returncode != 0:
        sys.exit(preflight.returncode)

    manuscript = args.manuscript.read_text(encoding="utf-8")
    source = extract_field(manuscript, "網址：")
    name = extract_field(manuscript, "遊戲：")
    if not source.startswith("https://"):
        raise SystemExit("ERROR: Manuscript 網址 must be a public HTTPS URL before publishing.")

    pdf_bytes = args.pdf.read_bytes()
    digest = hashlib.sha256(pdf_bytes).hexdigest()
    base = f"{LIBRARY}/{args.game}/editorial"
    report = {
        "game": args.game,
        "source_url": source,
        "source_sha256": digest,
        "pdf_layer": pdf_info,
        "checks": [],
        "model_calls": 0,
        "dry_run": args.dry_run,
    }
    cookie = ""

    def request(path, label, method="GET", body=None, admin=None):
        headers = {"Origin": args.host, "Accept": "application/json"}
        if cookie:
            headers["Cookie"] = cookie
        if admin:
            headers["X-Knowledge-Admin"] = admin
        if body is not None:
            headers["Content-Type"] = "application/json"
        req = Request(
            args.host.rstrip("/") + path,
            headers=headers,
            method=method,
            data=None if body is None else json.dumps(body, ensure_ascii=False).encode("utf-8"),
        )
        try:
            response = urlopen(req, timeout=60)
        except HTTPError as error:
            raw_err = error.read().decode("utf-8", errors="replace")
            report["checks"].append([label, error.code])
            raise RuntimeError(f"{label}: HTTP {error.code} {raw_err[:400]}") from None
        with response:
            report["checks"].append([label, response.status])
            return json.load(response), response.headers

    try:
        key = dotenv_values(args.env_file).get("KNOWLEDGE_ADMIN_KEY")
        if not key:
            raise RuntimeError(f"KNOWLEDGE_ADMIN_KEY not found in {args.env_file}")

        auth, headers = request(SESSION, "management login", "POST", admin=key)
        cookie = headers.get("Set-Cookie", "").split(";", 1)[0]
        assert auth.get("authenticated") and cookie

        catalogue, _ = request(LIBRARY, "private catalogue")
        matching = [row for row in catalogue["games"] if row["id"] == args.game]
        if not matching and not args.dry_run:
            request(LIBRARY, "register target game", "POST", {
                "id": args.game,
                "name": name or args.game,
                "status": "draft",
                "publisher": args.publisher,
                "player_count": {"min": args.min_players, "max": args.max_players},
            })
            matching = [args.game]

        public, _ = request(base + "/public-release", "read public generation")
        current = request(base, "read management baseline")[0] if matching else {}
        report["baseline"] = {"registered": bool(matching), "private_version": current.get("version"), **public}

        if not args.dry_run:
            if (public.get("version") or current.get("version")) and not args.allow_replace:
                raise RuntimeError("An edition already exists; pass --allow-replace to publish a new version")
            expected = current.get("version") or ""
            draft, _ = request(base + "/drafts", "save version-bound draft", "POST", {"text": manuscript, "base_version": expected})
            version = draft["version"]
            report["candidate_version"] = version

            chapters, _ = request(base + "/review/" + version, "read review chapters")
            assert chapters["chapters"]
            for chapter in chapters["chapters"]:
                if not chapter["approved"]:
                    request(base + "/review", "approve " + chapter["title"], "POST",
                            {"version": version, "chapter": chapter["id"], "approved": True})
            approved, _ = request(base + "/review/" + version, "read back chapter approvals")
            assert all(c["approved"] for c in approved["chapters"])

            request(base + "/publish", "publish management version", "POST",
                    {"version": version, "expected_version": expected, "confirmed": True})

            sys.path.insert(0, str(Path(__file__).resolve().parent))
            from stage_release_pdf import stage_release_pdf
            staged = stage_release_pdf(args.host.rstrip("/") + base, args.host, cookie, pdf_bytes)
            assert staged == digest

            released, _ = request(
                base + "/public-release",
                "sync public edition",
                "POST",
                {
                    "operation": "publish",
                    "expected_generation": public["generation"],
                    "version": version,
                    "source_links": {"SRC-001": source},
                    "source_pdfs": {"SRC-001": staged},
                },
            )
            report["released"] = released
            request(SESSION, "management logout", "DELETE")
            cookie = ""

            edition, _ = request(base + "?public=1", "anonymous manuscript readback")
            assert edition["version"] == released["version"]
            blocks = edition["document"]["blocks"]
            report["public_blocks"] = len(blocks)
            report["rules"] = sum(b["kind"] == "規則" for b in blocks)
            report["faq"] = sum(b["kind"] == "FAQ" for b in blocks)
        report["status"] = "PASS"
    except Exception as error:
        report["status"] = "FAIL"
        report["failure"] = str(error)
    finally:
        if cookie:
            try:
                request(SESSION, "management logout", "DELETE")
            except Exception:
                report["logout"] = "failed"
        dest = args.report or Path(f"tmp/{args.game}-{'preflight' if args.dry_run else 'public-release'}.json")
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        print(json.dumps(report, ensure_ascii=True, indent=2), flush=True)

    if report["status"] != "PASS":
        sys.exit(1)

    if not args.dry_run:
        verify_proc = subprocess.run([
            sys.executable,
            str(Path(__file__).with_name("verify-public-rulebooks.py")),
            "--report",
            f"{args.game}={dest}",
        ])
        sys.exit(verify_proc.returncode)


if __name__ == "__main__":
    main()
