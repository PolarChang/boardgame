"""Return reviewed Colab page JSON to the private rulebook import API."""

import argparse
import hashlib
import json
import os
import re
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, request, response, code, message, headers, url):
        return None


def load_pages(paths, game, job):
    digest = None
    pages = {}
    for path in paths:
        record = json.loads(path.read_text(encoding="utf-8"))
        if record["job_id"] != job or record.get("game_id", game) != game:
            raise ValueError(f"Wrong game or job in {path}")
        source = record["source_sha256"]
        if not re.fullmatch(r"[a-f0-9]{64}", source) or digest not in (None, source):
            raise ValueError(f"Wrong source digest in {path}")
        digest = source
        result = record["result"]
        number = result["page"]
        if type(number) is not int or not 1 <= number <= 100 or number in pages:
            raise ValueError(f"Invalid or duplicate page in {path}")
        rules = result["rules"]
        warnings = result["warnings"]
        if not isinstance(rules, list) or len(rules) > 200 or any(
            not isinstance(rule, dict)
            or set(rule) != {"title", "translation", "original", "category"}
            or any(not isinstance(value, str) or not value.strip() or len(value) > 16000 for value in rule.values())
            for rule in rules
        ):
            raise ValueError(f"Invalid rules in {path}")
        if not isinstance(warnings, list) or len(warnings) > 100 or any(not isinstance(w, str) for w in warnings):
            raise ValueError(f"Invalid warnings in {path}")
        pages[number] = {"page": number, "rules": rules, "warnings": warnings,
                         "locations": result.get("locations", []), "usage": result.get("usage", [])}
    return digest, pages


def return_pages(api, game, job_id, pages, digest):
    job_path = f"/{job_id}"
    jobs = api()["jobs"]
    job = next((item for item in jobs if item["id"] == job_id), None)
    if not job or job["digest"] != digest:
        raise ValueError("Target job or source version does not match")
    if max(pages) > job["total"] or job["pending_retry_blocks"]:
        raise ValueError("Invalid page range or pending block retry")
    if hashlib.sha256(api(job_path + "/source", binary=True)).hexdigest() != digest:
        raise ValueError("Stored PDF digest does not match")
    before = set(job["completed_pages"])
    if before.intersection(pages):
        raise ValueError("Some requested pages already exist; select only missing pages")
    if job["status"] not in {"paused", "queued"} or any(
        item["id"] != job_id and item["status"] in {"paused", "queued", "processing"}
        for item in jobs
    ):
        raise ValueError("API claim needs a paused or queued target and no competing jobs for this game")
    if job["status"] == "paused":
        api(job_path + "/resume", {})
    claim = api("/claim", {})
    claimed = claim.get("job")
    if not claimed or claimed["id"] != job_id:
        raise RuntimeError("Target lease was unavailable")
    token = claim["token"]
    still_leased = True
    try:
        if (claimed["digest"] != digest or claimed["game_id"] != game
                or set(claimed["completed_pages"]) != before or claimed["pending_retry_blocks"]):
            raise RuntimeError("Job changed before lease acquisition")
        for page, payload in sorted(pages.items()):
            report = api(job_path + "/pages", {**payload, "token": token})
            still_leased = report["status"] != "review"
            before.add(page)
            if set(report["completed_pages"]) != before:
                raise RuntimeError(f"Unexpected completed pages after page {page}")
    finally:
        if still_leased:
            api(job_path + "/pause", {"token": token})

    report = next(item for item in api()["jobs"] if item["id"] == job_id)
    if set(report["completed_pages"]) != before or report["status"] not in {"paused", "review"}:
        raise RuntimeError("Final import readback differs from expected progress")
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--server", required=True, help="Private FastAPI origin")
    parser.add_argument("--game", required=True)
    parser.add_argument("--job", required=True)
    parser.add_argument("pages", type=Path, nargs="+")
    args = parser.parse_args()
    url = urlsplit(args.server)
    if (not url.hostname or url.username or url.password or url.query or url.fragment
            or url.path not in {"", "/"} or
            not (url.scheme == "https" or url.scheme == "http" and url.hostname in {"127.0.0.1", "localhost", "::1"})):
        parser.error("Use a private HTTPS origin or loopback HTTP")
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,80}", args.game) or not re.fullmatch(r"[a-f0-9]{32}", args.job):
        parser.error("Invalid game or job ID")
    key = os.environ.get("KNOWLEDGE_ADMIN_KEY")
    if not key:
        parser.error("Set KNOWLEDGE_ADMIN_KEY in the local environment")
    origin = args.server.rstrip("/")
    endpoint = f"{origin}/api/knowledge/games/{args.game}/editorial/imports"
    opener = build_opener(NoRedirect())

    def api(path="", data=None, binary=False):
        headers = {"X-Knowledge-Admin": key, "X-Rules-API-Key": os.environ.get("RULES_API_KEY", ""),
                   "Content-Type": "application/json"}
        body = json.dumps(data).encode() if data is not None else None
        try:
            with opener.open(Request(endpoint + path, headers=headers, data=body), timeout=30) as response:
                return response.read() if binary else json.load(response)
        except HTTPError as error:
            detail = error.read(400).decode("utf-8", errors="replace")
            raise RuntimeError(f"Import API returned HTTP {error.code} for {path or '/'}: {detail}") from None

    digest, pages = load_pages(args.pages, args.game, args.job)
    report = return_pages(api, args.game, args.job, pages, digest)
    print(f"{report['status']}: {len(report['completed_pages'])}/{report['total']} pages")


if __name__ == "__main__":
    main()
