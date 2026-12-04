"""python scripts/radar-edit.py LOCAL_MODEL authorized-timestamped.txt > edited.txt"""
from __future__ import annotations

import argparse
from dataclasses import dataclass
import http.client
import json
import pathlib
import re
import sys
from typing import Any, Callable

VALID_CATEGORIES = ("玩法", "實玩心得", "人氣", "僅提及")
VALID_STATUSES = ("confirmed", "needs_review")
CATEGORY_RANK = {"玩法": 4, "實玩心得": 3, "人氣": 2, "僅提及": 1}

GAME_ALIASES = {
    "time span": "Timespan",
    "timespan": "Timespan",
    "dice arcana": "Dice Arcana",
    "dice. dice arcana": "Dice Arcana",
    "queen alice": "Queen Alice",
    "60 blow": "60 Below",
    "60 below": "60 Below",
    "kingdom come deliverance": "Kingdom Come: Deliverance",
}

UNCLEAR_MARKERS = ("不明", "不清楚", "不確定", "未知", "unclear", "unknown")
GAMEPLAY_REVIEW_REMINDER = "請核對誰做、誰得分或受影響、什麼條件才觸發"

RESPONSE_SCHEMA = {
    "type": "object",
    "properties": {
        "entries": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "game": {"type": "string", "minLength": 1},
                    "status": {"type": "string", "enum": list(VALID_STATUSES)},
                    "category": {"type": "string", "enum": list(VALID_CATEGORIES)},
                    "summary": {"type": "string", "minLength": 1},
                    "mechanics": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "trigger": {"type": "string", "minLength": 1},
                                "actor": {"type": "string", "minLength": 1},
                                "affected": {"type": "string", "minLength": 1},
                                "effect": {"type": "string", "minLength": 1},
                            },
                            "required": ["trigger", "actor", "affected", "effect"],
                        },
                    },
                    "evidence_ids": {
                        "type": "array",
                        "items": {"type": "string"},
                        "minItems": 1,
                    },
                },
                "required": ["game", "status", "category", "summary", "mechanics", "evidence_ids"],
            },
        }
    },
    "required": ["entries"],
}

TS_LINE_RE = re.compile(r"^\[?((?:\d+:)?\d{1,3}:\d{2})(?:[.,]\d+)?\]?\s*(.*)$")


@dataclass(frozen=True)
class Segment:
    id: str
    ts: str
    sec: int
    text: str


@dataclass(frozen=True)
class MechanicRole:
    trigger: str
    actor: str
    affected: str
    effect: str


@dataclass
class Entry:
    game: str
    category: str
    summary: str
    evidence_ids: list[str]
    status: str = "confirmed"
    mechanics: list[MechanicRole] | None = None


def ts_to_sec(ts: str) -> int:
    parts = [int(p) for p in ts.split(":")]
    if len(parts) == 3:
        return parts[0] * 3600 + parts[1] * 60 + parts[2]
    return parts[0] * 60 + parts[1]


def normalize_game_name(name: str) -> str:
    cleaned = re.sub(r"\s+", " ", name).strip().strip("\"'「」『』")
    return GAME_ALIASES.get(cleaned.lower(), cleaned)


def parse_segments(raw_text: str) -> list[Segment]:
    """Parse mm:ss / hh:mm:ss / SRT / VTT text into fixed-ID segments."""
    lines = raw_text.replace("\r", "").split("\n")
    raw_items: list[tuple[str, str]] = []
    current_ts = ""
    buf: list[str] = []

    def flush() -> None:
        nonlocal current_ts, buf
        if current_ts and buf:
            text = re.sub(r"\s+", " ", " ".join(buf)).strip()
            if text:
                raw_items.append((current_ts, text))
        current_ts = ""
        buf = []

    for line in (ln.strip() for ln in lines):
        if not line or line.upper() == "WEBVTT":
            flush()
            continue
        match = TS_LINE_RE.match(line)
        if match:
            flush()
            ts, rest = match.group(1), match.group(2).strip()
            current_ts = ts
            if rest and not rest.startswith("-->"):
                buf.append(rest)
        elif current_ts and not line.isdigit():
            buf.append(line)
    flush()

    if not raw_items:
        raise ValueError("輸入檔未包含可解析的時間戳片段（需為 mm:ss、SRT 或 VTT 格式）。")

    width = max(3, len(str(len(raw_items))))
    return [
        Segment(id=f"S{idx:0{width}d}", ts=ts, sec=ts_to_sec(ts), text=text)
        for idx, (ts, text) in enumerate(raw_items, start=1)
    ]


def chunk_segments(
    segments: list[Segment],
    max_segments: int = 24,
    max_span_sec: int = 240,
    gap_split_sec: int = 120,
    overlap: int = 4,
) -> list[list[Segment]]:
    """Split segments by time gaps and window size with overlap for context continuity."""
    if not segments:
        return []
    # First split on large time gaps (e.g. non-contiguous excerpts)
    contiguous_groups: list[list[Segment]] = [[segments[0]]]
    for seg in segments[1:]:
        if seg.sec - contiguous_groups[-1][-1].sec > gap_split_sec:
            contiguous_groups.append([seg])
        else:
            contiguous_groups[-1].append(seg)

    chunks: list[list[Segment]] = []
    for group in contiguous_groups:
        start = 0
        n = len(group)
        while start < n:
            end = start + 1
            while end < n and (end - start) < max_segments:
                if group[end].sec - group[start].sec > max_span_sec:
                    break
                end += 1
            chunks.append(group[start:end])
            if end >= n:
                break
            step = max(1, (end - start) - overlap)
            start += step
    return chunks


def build_prompt(chunk: list[Segment]) -> str:
    body = "\n".join(f"[{seg.id}] {seg.text}" for seg in chunk)
    return (
        "你是桌遊展會影片字幕整理助手。請只根據下方帶編號片段，輸出 JSON `{\"entries\": [...]}`。\n"
        "核心規則：\n"
        "1. **只收錄確定的桌遊**：純閒聊、寄物設施、出版社／攤位名或設計師不是桌遊。若片段只支持它是出版社或攤位（如某攤位推出多款遊戲），或一般名詞／口誤殘缺詞／疑似遊戲名，不要列為 `confirmed`，請略過或標 `needs_review`。\n"
        "2. **證據 ID 與分類**：`evidence_ids` 只能填下方出現的 `[Sxxx]`，須涵蓋遊戲名稱、觸發條件與效果的所有相關句子。`game` 保留原文英文名，名單中每款被點名的遊戲都應保留。`category` 四選一：`玩法`（講具體動作／規則）、`實玩心得`（明確玩過並評價；僅稱讚封面美術選 `僅提及`）、`人氣`（排隊／售罄／展場或投票熱度，不可寫成實玩評價）、`僅提及`。\n"
        "3. **玩法角色與觸發條件（最重要）**：\n"
        "   - 整理玩法時，保留原文的「什麼情況下 → 誰做什麼 → 影響哪個物件」。若來源只說特定種類、特定時機或某選項才觸發（如放置「這種／特定種類」時），**絕不可**改成「每次投擲」或「每次放置任何物件」都觸發。保留「另一個」與「同一個」的差別。\n"
        "   - `category` 為 `玩法` 時，`mechanics` 必填四欄位：`trigger`（觸發條件）、`actor`（行動者與動作）、`affected`（受影響者／得分者／受影響物件）、`effect`（具體效果）；非 `玩法` 時 `mechanics` 填 `[]`。\n"
        "   - **區分行動者與得分者**：給分、扣資源等效果必須寫明落到誰身上，不可預設行動者就是得分者。英文若寫「you 對他人做動作，they 獲得分數」，`they` 是「被拜訪／被影響的對方玩家」，中文**禁用模糊的「該玩家」**；若代詞指向不清，`affected` 填「不明」並將 `status` 標為 `needs_review`。\n"
        "4. **繁體中文摘要（`summary`）**：\n"
        "   - 除遊戲原名或專有名詞外完全用繁體中文，不可照抄英文句。只寫證據片段支持的內容，聽不清楚就省略不補猜。\n"
        "   - 原文沒講玩法須寫「未介紹玩法」；保留具體數字、排隊時長（區分排隊時間與遊戲時長）、售罄與投票來源，不可對多款遊戲套用相同模板句。\n"
        "\n字幕片段：\n"
        f"{body}\n"
    )


STOPWORDS = {"the", "and", "for", "with", "from", "game", "games", "edition", "board"}


def _evidence_supports_game_name(
    game: str,
    evidence_ids: list[str],
    seg_map: dict[str, Segment],
    chunk_ids: list[str] | None = None,
) -> bool:
    """Verify that the cited segments (or adjacent context in the same chunk) actually mention the game name."""
    target_ids = set(evidence_ids)
    if chunk_ids:
        pos = {sid: i for i, sid in enumerate(chunk_ids)}
        for sid in list(target_ids):
            if sid in pos:
                i = pos[sid]
                if i > 0:
                    target_ids.add(chunk_ids[i - 1])
                if i + 1 < len(chunk_ids):
                    target_ids.add(chunk_ids[i + 1])
    cited_text = " ".join(seg_map[sid].text.lower() for sid in target_ids if sid in seg_map)
    cited_alnum = re.sub(r"[^a-z0-9]+", " ", cited_text)
    candidates = {game.lower()}
    for alias, canonical in GAME_ALIASES.items():
        if canonical.lower() == game.lower():
            candidates.add(alias.lower())

    for cand in candidates:
        cand_alnum = re.sub(r"[^a-z0-9]+", " ", cand).strip()
        if cand_alnum and cand_alnum in cited_alnum:
            return True
        tokens = [t for t in cand_alnum.split() if len(t) >= 3 and t not in STOPWORDS]
        if tokens and any(re.search(rf"\b{re.escape(tok)}\b", cited_alnum) for tok in tokens):
            return True
    return False


def _is_unclear_role(value: str) -> bool:
    low = value.strip().lower()
    return not low or any(marker in low for marker in UNCLEAR_MARKERS)


def validate_model_response(
    api_payload: dict[str, Any],
    valid_ids: set[str],
    seg_map: dict[str, Segment] | None = None,
    chunk_ids: list[str] | None = None,
) -> tuple[list[Entry], list[str]]:
    """Validate Ollama /api/generate payload; reject truncation, bad JSON, or unknown IDs."""
    if api_payload.get("done") is False or api_payload.get("done_reason") not in (None, "stop"):
        reason = api_payload.get("done_reason") or "incomplete"
        raise ValueError(f"模型輸出未正常結束或已截斷（done_reason={reason}），拒絕產出結果。")

    raw = api_payload.get("response")
    if not isinstance(raw, str) or not raw.strip():
        raise ValueError("模型回傳內容為空，無法解析。")

    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise ValueError(f"模型回傳 JSON 格式損毀或截斷：{exc}") from exc

    if not isinstance(parsed, dict) or not isinstance(parsed.get("entries"), list):
        raise ValueError("模型回傳缺少有效的 entries 陣列。")

    entries: list[Entry] = []
    warnings: list[str] = []
    seen_exact: set[tuple[str, str, tuple[str, ...]]] = set()

    for idx, item in enumerate(parsed["entries"], start=1):
        if not isinstance(item, dict):
            raise ValueError(f"第 {idx} 筆項目不是物件。")
        game = normalize_game_name(str(item.get("game") or ""))
        status = str(item.get("status") or "confirmed").strip()
        category = str(item.get("category") or "").strip()
        summary = re.sub(r"\s+", " ", str(item.get("summary") or "")).strip()
        ev_ids_raw = item.get("evidence_ids")

        if not game:
            raise ValueError(f"第 {idx} 筆缺少遊戲原名。")
        if status not in VALID_STATUSES:
            raise ValueError(f"第 {idx} 筆狀態無效：{status!r}（僅允許 {', '.join(VALID_STATUSES)}）。")
        if category not in VALID_CATEGORIES:
            raise ValueError(f"第 {idx} 筆分類無效：{category!r}（僅允許 {', '.join(VALID_CATEGORIES)}）。")
        if not summary:
            raise ValueError(f"第 {idx} 筆（{game}）缺少繁中重點。")
        if not isinstance(ev_ids_raw, list) or not ev_ids_raw:
            raise ValueError(f"第 {idx} 筆（{game}）缺少證據片段 ID。")

        cleaned_ids: list[str] = []
        unknown_ids: list[str] = []
        for raw_id in ev_ids_raw:
            sid = str(raw_id).strip().strip("[]")
            if sid not in valid_ids:
                unknown_ids.append(sid)
            elif sid not in cleaned_ids:
                cleaned_ids.append(sid)

        if unknown_ids:
            raise ValueError(
                f"第 {idx} 筆（{game}）引用未知片段 ID：{', '.join(unknown_ids)}，拒絕產生假時間戳。"
            )

        mechanics_list: list[MechanicRole] = []
        raw_mech = item.get("mechanics")
        if isinstance(raw_mech, list):
            for m in raw_mech:
                if not isinstance(m, dict):
                    continue
                trig = re.sub(r"\s+", " ", str(m.get("trigger") or "")).strip()
                act = re.sub(r"\s+", " ", str(m.get("actor") or "")).strip()
                aff = re.sub(r"\s+", " ", str(m.get("affected") or "")).strip()
                eff = re.sub(r"\s+", " ", str(m.get("effect") or "")).strip()
                if trig or act or aff or eff:
                    mechanics_list.append(MechanicRole(trigger=trig, actor=act, affected=aff, effect=eff))
                    if category == "玩法" and _is_unclear_role(aff) and status == "confirmed":
                        status = "needs_review"
                        warnings.append(f"玩法受影響者指向不明（{game}），改列待確認。")

        if status == "confirmed" and seg_map is not None:
            if not _evidence_supports_game_name(game, cleaned_ids, seg_map, chunk_ids=chunk_ids):
                status = "needs_review"
                warnings.append(f"引用片段（{','.join(cleaned_ids)}）未出現「{game}」，改列待確認。")

        sig = (game.lower(), status, tuple(sorted(cleaned_ids)))
        if sig in seen_exact:
            warnings.append(f"偵測並略過重複項目：{game} ({','.join(cleaned_ids)})")
            continue
        seen_exact.add(sig)

        entries.append(
            Entry(
                game=game,
                category=category,
                summary=summary,
                evidence_ids=cleaned_ids,
                status=status,
                mechanics=mechanics_list or None,
            )
        )

    return entries, warnings


def _collapse_same_segment_fragments(entries: list[Entry], seg_map: dict[str, Segment]) -> tuple[list[Entry], int]:
    """Fold single-word ASR stutter fragments into a multi-word game sharing overlapping evidence."""
    kept: list[Entry] = []
    folded = 0
    for entry in entries:
        tokens = re.findall(r"[a-z0-9]+", entry.game.lower())
        if len(tokens) == 1:
            token = tokens[0]
            parent = next(
                (
                    other
                    for other in entries
                    if other is not entry
                    and len(re.findall(r"[a-z0-9]+", other.game.lower())) >= 2
                    and token in re.findall(r"[a-z0-9]+", other.game.lower())
                    and bool(set(other.evidence_ids) & set(entry.evidence_ids))
                ),
                None,
            )
            if parent is not None:
                parent.evidence_ids = sorted(
                    set(parent.evidence_ids) | set(entry.evidence_ids),
                    key=lambda s: seg_map[s].sec,
                )
                folded += 1
                continue
        kept.append(entry)
    return kept, folded


def merge_entries(entries: list[Entry], seg_map: dict[str, Segment], nearby_sec: int = 90) -> tuple[list[Entry], int]:
    """Merge duplicate or adjacent entries for the same game across batches."""
    merged: list[Entry] = []
    merged_count = 0

    for entry in entries:
        entry_secs = [seg_map[sid].sec for sid in entry.evidence_ids]
        e_min, e_max = min(entry_secs), max(entry_secs)

        target: Entry | None = None
        for existing in merged:
            if existing.game.lower() != entry.game.lower():
                continue
            ex_secs = [seg_map[sid].sec for sid in existing.evidence_ids]
            ex_min, ex_max = min(ex_secs), max(ex_secs)
            overlap = bool(set(existing.evidence_ids) & set(entry.evidence_ids))
            adjacent = not (e_max + nearby_sec < ex_min or ex_max + nearby_sec < e_min)
            if overlap or adjacent:
                target = existing
                break

        if target is None:
            merged.append(
                Entry(
                    game=entry.game,
                    category=entry.category,
                    summary=entry.summary,
                    evidence_ids=sorted(set(entry.evidence_ids), key=lambda s: seg_map[s].sec),
                    status=entry.status,
                    mechanics=list(entry.mechanics) if entry.mechanics else None,
                )
            )
        else:
            merged_count += 1
            target.evidence_ids = sorted(
                set(target.evidence_ids) | set(entry.evidence_ids),
                key=lambda s: seg_map[s].sec,
            )
            if CATEGORY_RANK[entry.category] > CATEGORY_RANK[target.category]:
                target.category = entry.category
            if entry.mechanics:
                existing_mech = target.mechanics or []
                for m in entry.mechanics:
                    if m not in existing_mech:
                        existing_mech.append(m)
                target.mechanics = existing_mech
            if entry.summary not in target.summary:
                if target.summary in entry.summary:
                    target.summary = entry.summary
                else:
                    target.summary = f"{target.summary.rstrip('。')}；{entry.summary}"

    merged, folded = _collapse_same_segment_fragments(merged, seg_map)
    merged_count += folded
    merged.sort(key=lambda e: seg_map[e.evidence_ids[0]].sec)
    return merged, merged_count


def format_for_import(entries: list[Entry], seg_map: dict[str, Segment]) -> str:
    """Format entries as mm:ss lines compatible with the web UI's 字幕摘記 importer."""
    lines: list[str] = []
    for entry in entries:
        ordered = sorted(entry.evidence_ids, key=lambda s: seg_map[s].sec)
        first_seg = seg_map[ordered[0]]
        last_seg = seg_map[ordered[-1]]
        span = first_seg.ts if first_seg.ts == last_seg.ts else f"{first_seg.ts}-{last_seg.ts}"
        id_span = ordered[0] if len(ordered) == 1 else f"{ordered[0]}..{ordered[-1]}"
        summary = entry.summary.rstrip("。")
        if entry.category in ("人氣", "僅提及") and "玩法" not in summary:
            summary += "；未介紹玩法"
        category_tag = f"{entry.category}｜待人工核對" if entry.category == "玩法" else entry.category
        role_note = ""
        if entry.category == "玩法":
            if entry.mechanics:
                clauses = [
                    f"{m.trigger} → {m.actor} → 受影響：{m.affected} → {m.effect}"
                    for m in entry.mechanics
                ]
                role_note = "〔規則角色：" + "；".join(clauses) + "〕"
            role_note += f"〔待人工核對：{GAMEPLAY_REVIEW_REMINDER}〕"
        lines.append(
            f"{first_seg.ts} [{category_tag}] {entry.game}：{summary}。{role_note}（證據：{id_span} / {span}）"
        )
    return "\n".join(lines)


def ollama_request(path: str, data: dict[str, Any], timeout: int = 180) -> dict[str, Any]:
    connection = http.client.HTTPConnection("127.0.0.1", 11434, timeout=timeout)
    try:
        connection.request("POST", path, json.dumps(data), {"Content-Type": "application/json"})
        response = connection.getresponse()
        if response.status != 200:
            raise ValueError("請確認 Ollama 已啟動且模型已安裝。")
        return json.load(response)
    finally:
        connection.close()


def process_transcript(
    raw_text: str,
    model: str,
    requester: Callable[[str, dict[str, Any]], dict[str, Any]] = ollama_request,
    *,
    max_segments: int = 24,
    max_span_sec: int = 240,
    overlap: int = 4,
    emit_stderr: Callable[[str], None] | None = None,
) -> tuple[str, list[Entry], dict[str, Any]]:
    info = requester("/api/show", {"model": model})
    if info.get("remote_model") or info.get("remote_host") or "cloud" in model.lower():
        raise ValueError("只接受已安裝的本機模型。")

    segments = parse_segments(raw_text)
    seg_map = {seg.id: seg for seg in segments}
    chunks = chunk_segments(segments, max_segments=max_segments, max_span_sec=max_span_sec, overlap=overlap)

    all_entries: list[Entry] = []
    all_warnings: list[str] = []

    for idx, chunk in enumerate(chunks, start=1):
        valid_ids = {seg.id for seg in chunk}
        prompt = build_prompt(chunk)
        payload = requester(
            "/api/generate",
            {
                "model": model,
                "prompt": prompt,
                "stream": False,
                "think": False,
                "format": RESPONSE_SCHEMA,
                "options": {"temperature": 0, "repeat_penalty": 1.15, "num_predict": 2048},
            },
        )
        entries, warnings = validate_model_response(
            payload, valid_ids, seg_map=seg_map, chunk_ids=[seg.id for seg in chunk]
        )
        all_entries.extend(entries)
        all_warnings.extend(warnings)
        if emit_stderr:
            emit_stderr(f"[batch {idx}/{len(chunks)}] segments={len(chunk)} entries={len(entries)}")

    confirmed_raw = [e for e in all_entries if e.status == "confirmed"]
    review_raw = [e for e in all_entries if e.status != "confirmed"]

    merged, merged_count = merge_entries(confirmed_raw, seg_map)
    review_merged, _ = merge_entries(review_raw, seg_map)
    if merged_count and emit_stderr:
        emit_stderr(f"[merge] 合併了 {merged_count} 筆跨批或相鄰重複項目。")
    if review_merged and emit_stderr:
        names = ", ".join(f"{e.game}({e.evidence_ids[0]})" for e in review_merged)
        emit_stderr(f"[needs_review] 保留 {len(review_merged)} 筆待編輯確認（未列入已確認遊戲）：{names}")
    for w in all_warnings:
        if emit_stderr:
            emit_stderr(f"[warn] {w}")

    output = format_for_import(merged, seg_map)
    meta = {
        "segments": len(segments),
        "chunks": len(chunks),
        "raw_entries": len(all_entries),
        "merged_entries": len(merged),
        "merged_duplicates": merged_count,
        "needs_review": [
            {
                "game": e.game,
                "category": e.category,
                "summary": e.summary,
                "evidence_ids": e.evidence_ids,
            }
            for e in review_merged
        ],
        "warnings": all_warnings,
    }
    return output, merged, meta


def main(argv: list[str] | None = None) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8")

    parser = argparse.ArgumentParser(description="只整理有權使用的公開素材；勿輸入私人筆記或 LINE 原文。")
    parser.add_argument("model")
    parser.add_argument("file", type=pathlib.Path)
    parser.add_argument("--json-out", type=pathlib.Path, default=None, help="可選：額外輸出結構化 JSON 供核對。")
    args = parser.parse_args(argv)

    try:
        raw_text = args.file.read_text(encoding="utf-8-sig")
        output, merged, meta = process_transcript(
            raw_text,
            args.model,
            emit_stderr=lambda msg: print(msg, file=sys.stderr),
        )
        if args.json_out:
            args.json_out.write_text(
                json.dumps(
                    {
                        "meta": meta,
                        "entries": [
                            {
                                "game": e.game,
                                "category": e.category,
                                "editorial_review_required": e.category == "玩法",
                                "review_checklist": GAMEPLAY_REVIEW_REMINDER if e.category == "玩法" else "",
                                "summary": e.summary,
                                "mechanics": [
                                    {
                                        "trigger": m.trigger,
                                        "actor": m.actor,
                                        "affected": m.affected,
                                        "effect": m.effect,
                                    }
                                    for m in (e.mechanics or [])
                                ],
                                "evidence_ids": e.evidence_ids,
                            }
                            for e in merged
                        ],
                    },
                    ensure_ascii=False,
                    indent=2,
                ),
                encoding="utf-8",
            )
        print(output)
        return 0
    except (OSError, ValueError, KeyError, http.client.HTTPException) as exc:
        sys.exit("本機整理失敗；可繼續手動編輯。沒有雲端備援。 " + str(exc))


if __name__ == "__main__":
    raise SystemExit(main())
