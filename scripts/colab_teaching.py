"""Build an offline, reviewable teaching draft from one Colab job."""
import argparse
import hashlib
import json
import re
from pathlib import Path

CHAPTERS = ("遊戲目標", "配件與核心名詞", "開局設置", "輪次與回合", "行動詳解",
            "回合範例", "結束與計分", "特殊情況", "待核對")
GROUPS = ("配件與標記", "行動", "區域", "流程", "其他")
CATEGORIES = {"開始遊戲": 2, "進行遊戲": 3, "卡牌與配件": 1, "計分與結束": 6,
              "例外與 FAQ": 7, "其他規則": 8}


def glossary(path, game, digest):
    raw = path.read_text(encoding="utf-8-sig")
    blocks = re.split(r"^#{2,4} +", raw, flags=re.M)
    def fields(block):
        return {k: v.strip() for k, v in re.findall(r"^([^：\n]+)：(.*)$", block, re.M)}
    meta = fields(blocks[0])
    if meta.get("遊戲ID") != game or meta.get("來源SHA256") != digest:
        raise ValueError("術語表遊戲或來源版本不符")
    terms = {}
    for block in blocks[1:]:
        if not block.startswith("術語 "):
            continue
        item = fields(block)
        for key in ("別名", "統一替換"):
            item[key] = "、".join(w.strip() for w in item.get(key, "").split("、") if w.strip())
        en, zh = item["原文"], item["中文"]
        if not en or not zh or en.casefold() in terms or item["分類"] not in GROUPS:
            raise ValueError(f"術語無效或重複：{en}")
        approved = set(item.get("統一替換", "").split("、")) - {""}
        if not approved.issubset(item["別名"].split("、")) or any(
                not re.fullmatch(r"[一-鿿]{2,}", word) for word in approved):
            raise ValueError("統一替換必須來自別名")
        terms[en.casefold()] = item
    if not 1 <= len(terms) <= 100:
        raise ValueError("需要 1–100 個術語")
    return list(terms.values())


def term_hash(terms):
    # Routing, examples and reader notes do not affect the translation prompt.
    pairs = [(t["原文"], t["中文"]) for t in terms]
    return hashlib.sha256(json.dumps(pairs).encode()).hexdigest()


def check_resume(folder, game, job, digest, expected):
    for path in folder.glob("page-*.json"):
        record = json.loads(path.read_text(encoding="utf-8"))
        if (record["game_id"], record["job_id"], record["source_sha256"],
                record.get("teaching_hash")) != (game, job, digest, expected):
            raise ValueError(f"既有頁面或術語版本不同：{path}")


def routes_from(path):
    routes = {}
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        if line.startswith("分章："):
            match = re.fullmatch(r"分章：(p\.\d+ §\d+)＝(.+)", line)
            if not match or match[1] in routes or match[2].strip() not in CHAPTERS:
                raise ValueError(f"分章設定重複或無效：{line}")
            routes[match[1]] = match[2].strip()
    return routes


def chapter(title, category):
    for pattern, index in [
        ("待辨識|來源內容|翻譯員|^無$|開發團隊", 8), ("目標|遊戲目的", 0),
        ("範例|例如|示例", 5), ("例外|常見問題|變體|人遊戲|人規則", 7),
        ("設置|準備遊戲|玩家準備", 2), ("配件|組件", 1),
        ("遊戲結束|勝利條件|計分", 6), ("下回合|遊戲玩法|流程|輪次", 3),
        ("行動|階段", 4),
    ]:
        if re.search(pattern, title):
            return index
    return CATEGORIES.get(category, 8)


def pattern(words, english=False):
    options = "|".join(map(re.escape, sorted(words, key=len, reverse=True)))
    if english:
        return re.compile(r"(?<![a-z0-9_])(?:" + options.replace(r"\ ", r"\s+") + r")(?![a-z0-9_])", re.I)
    return re.compile(options)


def forms(word):
    word = " ".join(word.casefold().split())
    yield word
    if re.fullmatch(r"[a-z -]+", word) and not word.endswith(("ss", "us", "is")):
        yield word[:-1] if word.endswith("s") else word + "s"


def build(folder, terms, game, job, digest, total, teaching_hash=None, routes=None, corrections=None):
    sections = [[] for _ in CHAPTERS]
    notes, labels, names = [], {}, {}
    replacements = set()
    for item in terms:
        zh = item["中文"]
        replacements.update(item.get("統一替換", "").split("、"))
        for word in [zh, *item.get("別名", "").split("、")]:
            if word and word != "無":
                labels.setdefault(word, set()).add(zh)
        names.setdefault(zh, []).append(item["原文"])
    for zh, entries in names.items():
        if len(entries) > 1:
            notes.append(f"術語歧義：{zh} 對應 {' / '.join(entries)}")
    cn = pattern(labels)
    lookup = {}
    for t in terms:
        for form in forms(t["原文"]):
            if lookup.setdefault(form, t["中文"]) != t["中文"]:
                raise ValueError(f"英文詞形衝突：{form}")
    en = pattern(lookup, True)
    versions = set()
    def canonical(word):
        if word in replacements and len(labels[word]) == 1 and word not in names:
            return next(iter(labels[word]))
        return word
    if {p.name for p in folder.glob("page-*.json")} != {f"page-{p:04d}.json" for p in range(1, total + 1)}:
        raise ValueError("缺頁或多餘頁面")
    remaining = dict(routes or {})
    edits = dict(corrections or {})
    for page in range(1, total + 1):
        data = json.loads((folder / f"page-{page:04d}.json").read_text(encoding="utf-8"))
        result = data["result"]
        versions.add(data.get("teaching_hash"))
        if len(versions) > 1:
            raise ValueError("不得混用舊稿與已綁定術語表的頁面")
        if data.get("teaching_hash") != teaching_hash:
            if data.get("teaching_hash") is not None:
                raise ValueError(f"第 {page} 頁術語版本不符")
            notes.append(f"p.{page} 舊稿未綁定術語表")
        if (data["game_id"], data["job_id"], data["source_sha256"], result["page"]) != (game, job, digest, page):
            raise ValueError(f"第 {page} 頁來源不符")
        notes.extend(f"p.{page} {w}" for w in result["warnings"])
        if not result["rules"]:
            notes.append(f"p.{page} 無內容")
        for i, rule in enumerate(result["rules"], 1):
            ref = f"p.{page} §{i}"
            title, body = rule["title"], rule["translation"]
            for field, before, after in edits.pop(ref, []):
                if field not in ("標題", "內文"):
                    raise ValueError(f"{ref} 無效校訂欄位")
                value = {"標題": title, "內文": body}[field]
                if not before or not after.strip() or value.count(before) != 1:
                    raise ValueError(f"{ref} 校訂原句不存在或不唯一")
                if field == "標題":
                    title = title.replace(before, after)
                else:
                    body = body.replace(before, after)
                notes.append(f"{ref} {field} 已校訂「{before}」→「{after}」")
            if not title.strip() or not body.strip():
                raise ValueError(f"{ref} 空白標題或內容")
            for field, value in [("標題", title), ("內文／圖說", body)]:
                for match in en.finditer(value):
                    term = lookup[" ".join(match[0].casefold().split())]
                    if not re.search(re.escape(term) + r"\s*[（(]\s*$", value[:match.start()]):
                        notes.append(f"{ref} {field} 英文殘留「{match[0]}」請核對「{term}」")
                for word in sorted(set(cn.findall(value))):
                    if labels[word] != {word}:
                        notes.append(f"{ref} {field}「{word}」請核對 {' / '.join(sorted(labels[word]))}")
            if "圖片區域機器辨識" in rule["original"]:
                notes.append(f"{ref} 圖片原文待查")
            else:
                present = {canonical(w) for w in cn.findall(title + "\n" + body)}
                for word in sorted(set(en.findall(" ".join(rule["original"].casefold().split())))):
                    expected = lookup[word]
                    if expected not in present:
                        notes.append(f"{ref} {word} 缺譯或異譯，預期「{expected}」")
            n = chapter(title, rule["category"])
            if ref in remaining:
                n = CHAPTERS.index(remaining.pop(ref))
            sections[n].append((ref, title, body))
            if n == 8:
                notes.append(f"{ref} 章節或辨識結果待核對")

    if remaining or edits:
        raise ValueError(f"指定區塊不存在：{list(remaining) + list(edits)}")
    out = [f"# {game} 教學草稿（未審校）", f"工作 {job} · PDF SHA256 {digest}"]
    seen = set()

    def annotate(text, bilingual=True):
        def replace(match):
            word = match[0]
            word = canonical(word)
            if not bilingual:
                return word
            if word in seen or word not in names or len(names[word]) != 1 or labels[word] != {word}:
                return word
            seen.add(word)
            english = names[word][0]
            if any(re.match(r"\s*[（(]" + re.escape(form) + r"[）)]", text[match.end():], re.I)
                   for form in forms(english)):
                return word
            return f"{word}（{english}）"
        return cn.sub(replace, text)

    for n, items in enumerate(sections):
        if n == 8 and not items:
            continue
        out.append(f"## {n+1:02} {CHAPTERS[n]}")
        if n == 1:
            for group in GROUPS:
                rows = [t for t in terms if t["分類"] == group]
                if not rows:
                    continue
                out.append(f"### {group}")
                table = ["|英文原名|固定譯名|辨認方式|用途或時機|", "|---|---|---|---|"]
                for t in rows:
                    cells = [t.get(k) or "待補" for k in ("原文", "中文", "辨認", "定義")]
                    if "待補" in cells:
                        notes.append(f"{t['原文']} 辨認方式或定義待補")
                    table.append("|" + "|".join(c.replace("|", r"\|") for c in cells) + "|")
                out.append("\n".join(table))
        elif not items:
            notes.append(f"{CHAPTERS[n]} 缺少段落")
            out.append("待補原書依據")
        for ref, title, body in items:
            if n != 8:
                title = annotate(title, bilingual=False)
                body = annotate(body)
            out.extend([f"### {title} · {ref}", body])
    out.append("## 校對清單")
    out.extend("- " + note for note in notes)
    return "\n\n".join(out) + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("terms", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--corrections", type=Path)
    parser.add_argument("--pages", type=int, required=True, choices=range(1, 101), metavar="N")
    args = parser.parse_args()
    first = json.loads((args.folder / "page-0001.json").read_text(encoding="utf-8"))
    game, job, digest = first["game_id"], first["job_id"], first["source_sha256"]
    if not re.fullmatch("[a-f0-9]{64}", digest) or not re.fullmatch("[a-f0-9]{32}", job):
        parser.error("Invalid source identity")
    terms = glossary(args.terms, game, digest)
    routes = routes_from(args.terms)
    corrections = {}
    if args.corrections:
        reviewed = json.loads(args.corrections.read_text(encoding="utf-8-sig"))
        if (reviewed["source_sha256"], reviewed["job_id"], reviewed["game_id"]) != (digest, job, game):
            parser.error("校訂稿版本不符")
        corrections = reviewed["edits"]
    text = build(args.folder, terms, game, job, digest, args.pages,
                 term_hash(terms), routes, corrections)
    with args.output.open("x", encoding="utf-8") as stream:
        stream.write(text)


if __name__ == "__main__":
    main()
