"""Offline single-page visual legend verifier for Colab rulebook translation (Plane #17).

Cross-checks structured single-page icon/component legend detections against the
game's approved `terms.md` glossary (via `colab_teaching.glossary`), preserving
original page coordinates (`bbox`) and marking any unclear, low-confidence,
missing, or unmapped items as `待確認` without fabricating translations.

Zero-cost, offline-only: does not invoke any LLM/VLM models or cloud services.
"""
from __future__ import annotations

import argparse
import json
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from colab_teaching import forms, glossary

DEFAULT_MIN_CONFIDENCE = 0.80
UNCLEAR_LABEL_PATTERN = re.compile(r"(\?|？|\bunclear\b|\bunknown\b|模糊|不清|待辨識)", re.I)


@dataclass(frozen=True)
class LegendRow:
    item_id: str
    page: int
    location: str
    component_type: str
    en_label: str
    zh_name: str
    status: str  # "已對齊" | "待確認"
    reasons: tuple[str, ...]


def _format_bbox(page: int, bbox: Any) -> tuple[str, str | None]:
    """Validate and format original page position as `p.<page> (x,y,w,h)`."""
    if not isinstance(page, int) or page < 1:
        return "未知頁碼", "缺少有效原頁頁碼"
    if (
        not isinstance(bbox, (list, tuple))
        or len(bbox) != 4
        or not all(isinstance(v, (int, float)) and not isinstance(v, bool) and v >= 0 for v in bbox)
    ):
        return f"p.{page}（缺座標）", "缺少有效原頁座標（bbox）"
    x, y, w, h = bbox
    if w <= 0 or h <= 0:
        return f"p.{page}（無效座標）", "原頁座標寬高須大於 0"
    coords = ",".join(f"{v:g}" for v in (x, y, w, h))
    return f"p.{page} ({coords})", None


def _build_en_lookup(terms: list[dict[str, str]]) -> dict[str, list[dict[str, str]]]:
    lookup: dict[str, list[dict[str, str]]] = {}
    for term in terms:
        for form in forms(term["原文"]):
            lookup.setdefault(form, []).append(term)
    return lookup


def verify_legend_page(
    payload: dict[str, Any],
    terms: list[dict[str, str]],
    *,
    expected_game_id: str,
    expected_sha256: str,
    min_confidence: float = DEFAULT_MIN_CONFIDENCE,
) -> dict[str, Any]:
    """Verify one page of legend detections against the approved glossary."""
    game_id = payload.get("game_id")
    digest = payload.get("source_sha256")
    if game_id != expected_game_id or digest != expected_sha256:
        raise ValueError(
            f"圖例來源版本不符：expected=({expected_game_id}, {expected_sha256}), "
            f"got=({game_id}, {digest})"
        )

    page = payload.get("page")
    if not isinstance(page, int) or page < 1:
        raise ValueError(f"圖例頁碼無效：{page!r}")

    raw_items = payload.get("items")
    if not isinstance(raw_items, list) or len(raw_items) == 0:
        raise ValueError("圖例至少需要 1 筆項目（items 不可為空）")

    lookup = _build_en_lookup(terms)
    rows: list[LegendRow] = []

    for idx, raw in enumerate(raw_items, start=1):
        if not isinstance(raw, dict):
            raise ValueError(f"第 {idx} 筆圖例項目格式無效")

        item_page = raw.get("page", page)
        if item_page != page:
            raise ValueError(f"第 {idx} 筆項目頁碼 ({item_page}) 與單頁圖例頁碼 ({page}) 不一致")

        item_id = str(raw.get("id") or f"L{idx:02d}").strip()
        component_type = str(raw.get("component_type") or "").strip()
        en_label = str(raw.get("en_label") or "").strip()
        confidence = raw.get("confidence")
        unclear_reason = str(raw.get("unclear_reason") or "").strip()

        reasons: list[str] = []
        location, bbox_err = _format_bbox(item_page, raw.get("bbox"))
        if bbox_err:
            reasons.append(bbox_err)

        if not component_type:
            reasons.append("缺少圖示／實體配件類型")

        if unclear_reason:
            reasons.append(f"辨識標註不清：{unclear_reason}")

        if not isinstance(confidence, (int, float)) or isinstance(confidence, bool):
            reasons.append("缺少辨識信心度")
        elif confidence < min_confidence:
            reasons.append(f"辨識信心度過低（{confidence:.2f} < {min_confidence:.2f}）")

        zh_name = "待確認"
        if not en_label:
            reasons.append("缺少英文原名")
        elif UNCLEAR_LABEL_PATTERN.search(en_label):
            reasons.append("英文原名含不確定／模糊標記")
        else:
            normalized = " ".join(en_label.casefold().split())
            matched = lookup.get(normalized, [])
            if not matched:
                reasons.append(f"術語表查無對應中文（{en_label}）")
            elif len(matched) > 1:
                candidates = " / ".join(m["中文"] for m in matched)
                reasons.append(f"術語表命中多個歧義譯名：{candidates}")
            else:
                zh_name = matched[0]["中文"]

        status = "已對齊" if not reasons else "待確認"
        if status == "待確認" and zh_name != "待確認":
            # Keep matched glossary zh_name as reference only if label itself is clear,
            # otherwise never fabricate a translation.
            pass

        rows.append(
            LegendRow(
                item_id=item_id,
                page=item_page,
                location=location,
                component_type=component_type or "未提供",
                en_label=en_label or "（空白）",
                zh_name=zh_name,
                status=status,
                reasons=tuple(reasons),
            )
        )

    aligned = sum(1 for r in rows if r.status == "已對齊")
    pending = len(rows) - aligned
    return {
        "game_id": game_id,
        "source_sha256": digest,
        "page": page,
        "page_image": str(payload.get("page_image") or "").strip(),
        "total": len(rows),
        "aligned": aligned,
        "pending": pending,
        "rows": rows,
    }


def render_legend_markdown(report: dict[str, Any]) -> str:
    """Render a reviewable Markdown table preserving page position and review flags."""
    lines = [
        f"# 單頁圖例影像校對表（{report['game_id']} · p.{report['page']}）",
        "",
        f"- 來源 SHA256：`{report['source_sha256']}`",
        f"- 總項目：**{report['total']}**｜已對齊：**{report['aligned']}**｜待確認：**{report['pending']}**",
    ]
    if report.get("page_image"):
        lines.append(f"- 原頁影像：`{report['page_image']}`")
    lines.extend(
        [
            "",
            "| 編號 | 原頁位置 | 圖示／實體配件 | 英文原名 | 標準中文譯名 | 狀態 | 待確認原因／備註 |",
            "| --- | --- | --- | --- | --- | --- | --- |",
        ]
    )
    for row in report["rows"]:
        note = "；".join(row.reasons) if row.reasons else "對齊術語表"
        lines.append(
            f"| {row.item_id} | {row.location} | {row.component_type} | "
            f"{row.en_label} | {row.zh_name} | {row.status} | {note} |"
        )
    return "\n".join(lines) + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Verify one English rulebook legend page against terms.md (offline, $0)."
    )
    parser.add_argument("--legend", required=True, type=Path, help="Path to single-page legend JSON")
    parser.add_argument("--terms", required=True, type=Path, help="Path to approved terms.md")
    parser.add_argument("--game-id", required=True, help="Expected game ID")
    parser.add_argument("--sha256", required=True, help="Expected source PDF SHA256")
    parser.add_argument(
        "--min-confidence",
        type=float,
        default=DEFAULT_MIN_CONFIDENCE,
        help=f"Minimum OCR/VLM confidence threshold (default: {DEFAULT_MIN_CONFIDENCE})",
    )
    parser.add_argument("--out", type=Path, help="Optional Markdown output file path")
    args = parser.parse_args(argv)

    terms = glossary(args.terms, args.game_id, args.sha256)
    payload = json.loads(args.legend.read_text(encoding="utf-8"))
    report = verify_legend_page(
        payload,
        terms,
        expected_game_id=args.game_id,
        expected_sha256=args.sha256,
        min_confidence=args.min_confidence,
    )
    md = render_legend_markdown(report)
    if args.out:
        args.out.write_text(md, encoding="utf-8")
    else:
        print(md)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
