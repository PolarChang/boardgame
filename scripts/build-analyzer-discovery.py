"""Refresh the analyzer's bounded discovery snapshot from an authorized BGG ranks ZIP.
Run with the existing BGG application token in BGG_XML_API_TOKEN (or BGG_AUTH_VALUE).
Only requests boardgame type, 20 IDs per call, >= 5 seconds apart. No model/training.
"""
import argparse
import csv
import io
import json
import os
import pathlib
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
import zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
CATALOGUE = ROOT / "src/lib/analyzer-public-catalogue.json"
OUTPUT = ROOT / "src/lib/analyzer-discovery-snapshot.json"
ENDPOINT = "https://boardgamegeek.com/xmlapi2/thing"
RANK_COLUMNS = ("strategygames_rank", "familygames_rank", "partygames_rank",
                "thematic_rank", "abstracts_rank", "wargames_rank", "cgs_rank", "childrensgames_rank")

def integer(v):
    try:
        n = int(v)
        return n if n > 0 else None
    except (TypeError, ValueError):
        return None

def verified_image(item):
    """Choose an approved BGG image from the already verified XML item.

    >>> url = 'https://cf.geekdo-images.com/fixture.jpg'
    >>> verified_image(ET.fromstring(f'<item><thumbnail>{url}</thumbnail><image>{url}?full</image></item>')) == url
    True
    >>> verified_image(ET.fromstring(f'<item><thumbnail>http://cf.geekdo-images.com/invalid.jpg</thumbnail><image>{url}</image></item>')) == url
    True
    >>> verified_image(ET.fromstring('<item><thumbnail>https://cf.geekdo-images.com.invalid/cover.jpg</thumbnail></item>')) is None
    True
    >>> verified_image(ET.fromstring('<item/>')) is None
    True
    """
    for field in ("thumbnail", "image"):
        value = (item.findtext(field) or "").strip()
        try:
            url = urllib.parse.urlsplit(value)
        except ValueError:
            continue
        if (url.scheme == "https" and url.netloc.lower() in ("cf.geekdo-images.com", "cf.geekdo-images.com:443")
                and url.path not in ("", "/") and "\\" not in value
                and not any(ord(c) < 32 for c in value)):
            return value
    return None

def valid_base(row):
    return row.get("is_expansion", "").strip().lower() in ("0", "false") and integer(row.get("id")) is not None

def select_ids(rows, owned):
    # The pool is not the full BGG universe. Balance overall and category ranks.
    ranked = [r for r in rows if valid_base(r)]
    ids = []
    seen = set(owned)
    def add(col, count):
        eligible = sorted((r for r in ranked if integer(r.get(col))), key=lambda r: (int(r[col]), int(r["id"])))
        taken = 0
        for row in eligible:
            key = int(row["id"])
            if key in seen:
                continue
            ids.append(key)
            seen.add(key)
            taken += 1
            if taken >= count:
                break
    add("rank", 120)
    for col in RANK_COLUMNS:
        add(col, 20)
    return ids

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def fetch_batch(ids, token):
    if not 0 < len(ids) <= 20 or any(not isinstance(i, int) or i <= 0 for i in ids):
        raise ValueError("Invalid batch")
    req = urllib.request.Request(ENDPOINT + "?id=" + ",".join(map(str, ids)) + "&type=boardgame&stats=1",
        headers={"Authorization": "Bearer " + token, "User-Agent": "BoardgameCollectionAnalyzer/1.0"})
    with urllib.request.build_opener(NoRedirect()).open(req, timeout=25) as response:
        if response.status != 200:
            raise RuntimeError("BGG returned non-200")
        body = response.read(4_000_001)
    if len(body) > 4_000_000 or b"<!DOCTYPE" in body.upper() or b"<!ENTITY" in body.upper():
        raise ValueError("Invalid XML response")
    root = ET.fromstring(body)
    if root.tag != "items":
        raise ValueError("Unexpected XML root")
    requested = set(ids)
    games = []
    for item in root.findall("item"):
        i = integer(item.get("id"))
        if i not in requested or item.get("type") != "boardgame" or i == 280885:
            continue
        title = item.find("name[@type='primary']")
        if title is None or not title.get("value"):
            continue
        def links(kind):
            return list(dict.fromkeys(link.get("value") for link in item.findall("link") if link.get("type") == kind and link.get("value")))
        def value(key):
            n = item.find(key)
            return integer(n.get("value")) if n is not None else None
        cats, mechanics = links("boardgamecategory"), links("boardgamemechanic")
        if not cats or not mechanics:
            continue
        game = {"id": i, "title": title.get("value"), "english": title.get("value"),
                "tags": {"categories": cats, "mechanics": mechanics}, "baseVerified": True, "sourceType": item.get("type")}
        image = verified_image(item)
        if image:
            game["image"] = image
        for key, field in (("minPlayers", "minplayers"), ("maxPlayers", "maxplayers"), ("playTime", "maxplaytime")):
            v = value(field)
            if v is not None:
                game[key] = v
        designers, artists = links("boardgamedesigner"), links("boardgameartist")
        if designers:
            game["designer"] = "、".join(designers)
        if artists:
            game["artist"] = "、".join(artists)
        weight = item.find("statistics/ratings/averageweight")
        if weight is not None:
            try:
                w = float(weight.get("value"))
                if 1 <= w <= 5:
                    game["weight"] = w
            except (ValueError, TypeError):
                pass
        games.append(game)
    if not games:
        raise RuntimeError("No verified metadata from batch")
    return games

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--zip", required=True, type=pathlib.Path)
    p.add_argument("--date", required=True)
    p.add_argument("--output", default=OUTPUT, type=pathlib.Path)
    a = p.parse_args()
    token = os.environ.get("BGG_XML_API_TOKEN", "").strip() or os.environ.get("BGG_AUTH_VALUE", "").removeprefix("Bearer ").strip()
    if not token:
        raise SystemExit("BGG application token is not configured")
    with zipfile.ZipFile(a.zip) as z:
        entry = z.getinfo("boardgames_ranks.csv")
        if entry.file_size > 50_000_000:
            raise ValueError("Rank data too large")
        with z.open(entry) as f:
            rows = list(csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig", newline="")))
    own = {entry["bggId"] for entry in json.loads(CATALOGUE.read_text(encoding="utf-8")) if integer(entry.get("bggId"))}
    candidates = select_ids(rows, own)
    ids = candidates + sorted(i for i in own if i != 280885)
    data = {}
    for start in range(0, len(ids), 20):
        batch = ids[start:start + 20]
        if start:
            time.sleep(5.5)
        try:
            result = fetch_batch(batch, token)
        except (urllib.error.URLError, TimeoutError, RuntimeError, ValueError, ET.ParseError) as e:
            # Fail closed, preserve any partial result only in the explicit staging output.
            print(f"Stopped at batch {start//20+1}: {type(e).__name__}; verified {len(data)}", flush=True)
            raise SystemExit(2)
        data.update({g["id"]: g for g in result})
        print(f"Batch {start//20+1}/{(len(ids)+19)//20}: verified {len(data)}", flush=True)
    missing = sorted(set(ids) - set(data))
    result = {"date": a.date, "source": "BGG official ranks ZIP + XMLAPI2 thing", "selection": "Overall rank 120; eight category ranks up to 20 each; existing catalogue metadata",
              "requestedCandidates": len(candidates), "verifiedCandidates": sum(i in data for i in candidates), "requestedOwnedMetadata": len(ids)-len(candidates),
              "verifiedOwnedMetadata": sum(i in data for i in own), "missingCount": len(missing), "games": [data[i] for i in sorted(data)]}
    a.output.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":"))+"\n", encoding="utf-8")
    print(json.dumps({k:v for k,v in result.items() if k!="games"}), flush=True)

if __name__ == "__main__":
    main()
