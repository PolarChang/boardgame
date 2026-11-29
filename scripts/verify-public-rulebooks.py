"""Read the public catalogue and verify published rulebook editions without logging in."""

import argparse
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import urlopen

BASE = "https://boardgame-olive.vercel.app/api/rules/knowledge/games"


def get_json(url):
    with urlopen(url, timeout=20) as response:
        return json.load(response)


def verify(item, published, expected_source):
    game, version, rule_count, faq_count = item.split(":")
    if game not in published:
        raise ValueError(f"{game}: missing from public catalogue")
    edition = get_json(f"{BASE}/{game}/editorial?public=1")
    if edition["version"] != version:
        raise ValueError(f"{game}: unexpected public version")
    blocks = edition["document"]["blocks"]
    counts = dict((kind, sum(block["kind"] == kind for block in blocks))
                  for kind in ("規則", "FAQ"))
    if counts != {"規則": int(rule_count), "FAQ": int(faq_count)}:
        raise ValueError(f"{game}: unexpected rule or FAQ count")
    sources = [block["fields"].get("網址", "") for block in blocks if block["kind"] == "來源"]
    if not sources or any(urlsplit(url).scheme != "https" or not urlsplit(url).hostname for url in sources):
        raise ValueError(f"{game}: missing public HTTPS sources")
    if expected_source is not None and expected_source not in sources:
        raise ValueError(f"{game}: expected source URL absent from public edition")
    return {"game": game, "version": version, "rules": int(rule_count), "faq": int(faq_count), "sources": sources}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("editions", nargs="*", metavar="GAME:VERSION:RULES:FAQ")
    parser.add_argument("--report", action="append", default=[], metavar="[GAME=]FILE")
    args = parser.parse_args()
    specs = [(item, None) for item in args.editions]
    try:
        for entry in args.report:
            game, separator, filename = entry.partition("=")
            if not separator:
                filename, game = game, None
            report = json.loads(Path(filename).read_text(encoding="utf-8-sig"))
            if game is None:
                game = report["game"]
            if report["status"] != "PASS" or report.get("game", game) != game:
                raise ValueError(f"{game}: report must show a successful release for this game")
            item = f"{game}:{report['released']['version']}:{report['rules']}:{report['faq']}"
            specs.append((item, report.get("source_url")))
    except (OSError, KeyError, ValueError, TypeError) as error:
        parser.error(str(error))
    if not specs:
        parser.error("Provide at least one edition or release report")
    if any(not re.fullmatch(r"bgg-\d+:[a-f0-9]{64}:\d+:\d+", item) for item, _ in specs):
        parser.error("Each edition must have the form bgg-123:SHA256:RULES:FAQ")
    try:
        catalogue = get_json(f"{BASE}?public=1")
        published = {game["id"] for game in catalogue["games"] if game["status"] == "published"}
        with ThreadPoolExecutor(max_workers=min(4, len(specs))) as executor:
            jobs = [executor.submit(verify, item, published, source) for item, source in specs]
            editions = [job.result() for job in jobs]
    except (OSError, KeyError, ValueError, TypeError) as error:
        print(error, file=sys.stderr)
        return 1
    print(json.dumps({"catalogue_count": len(published), "verified": editions}, ensure_ascii=True, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
