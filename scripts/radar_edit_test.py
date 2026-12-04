"""Unit tests for scripts/radar-edit.py."""
from __future__ import annotations

import importlib.util
import json
import pathlib
import unittest

SCRIPT_PATH = pathlib.Path(__file__).resolve().parent / "radar-edit.py"
SPEC = importlib.util.spec_from_file_location("radar_edit", SCRIPT_PATH)
assert SPEC and SPEC.loader
radar_edit = importlib.util.module_from_spec(SPEC)
import sys
sys.modules["radar_edit"] = radar_edit
SPEC.loader.exec_module(radar_edit)

SAMPLE_TRANSCRIPT = """22:58 This was the two and a half hour line for the hottest game there
23:06 clearly was Queen Alice.
24:00 Time span was also very popular there.
24:16 Queen Alice, and Time Span. Those are the ones people were most interested in.
44:49 The one I liked the look of a lot was a little game called dice. Dice arcana.
44:57 You roll dice, you have to set them. Every time you put this kind of die, you have to modify one in your pool.
"""


class RadarEditGuardTests(unittest.TestCase):
    def test_rejects_unknown_segment_id(self) -> None:
        def fake_requester(path: str, data: dict) -> dict:
            if path == "/api/show":
                return {"model": "qwen3:8b"}
            return {
                "done": True,
                "done_reason": "stop",
                "response": json.dumps(
                    {
                        "entries": [
                            {
                                "game": "Timespan",
                                "category": "人氣",
                                "summary": "現場人氣高；未介紹玩法。",
                                "evidence_ids": ["S999"],
                            }
                        ]
                    },
                    ensure_ascii=False,
                ),
            }

        with self.assertRaisesRegex(ValueError, "未知片段 ID.*S999"):
            radar_edit.process_transcript(SAMPLE_TRANSCRIPT, "qwen3:8b", requester=fake_requester)

    def test_rejects_truncated_done_reason_length(self) -> None:
        def fake_requester(path: str, data: dict) -> dict:
            if path == "/api/show":
                return {"model": "qwen3:8b"}
            return {
                "done": True,
                "done_reason": "length",
                "response": '{"entries":[{"game":"Queen Alice","category":"人氣","summary":"排隊 2.5 小時；未介紹玩法。","evidence_ids":["S001"]}]}',
            }

        with self.assertRaisesRegex(ValueError, "截斷.*done_reason=length"):
            radar_edit.process_transcript(SAMPLE_TRANSCRIPT, "qwen3:8b", requester=fake_requester)

    def test_rejects_truncated_mid_json(self) -> None:
        def fake_requester(path: str, data: dict) -> dict:
            if path == "/api/show":
                return {"model": "qwen3:8b"}
            return {
                "done": True,
                "done_reason": "stop",
                "response": '{"entries":[{"game":"Dice Arcana","category":"玩法","summary":"先擲骰',
            }

        with self.assertRaisesRegex(ValueError, "JSON 格式損毀或截斷"):
            radar_edit.process_transcript(SAMPLE_TRANSCRIPT, "qwen3:8b", requester=fake_requester)

    def test_resolves_original_timestamps_normalizes_timespan_and_merges_duplicates(self) -> None:
        call_count = 0

        def fake_requester(path: str, data: dict) -> dict:
            nonlocal call_count
            if path == "/api/show":
                return {"model": "qwen3:8b"}
            call_count += 1
            if call_count == 1:
                return {
                    "done": True,
                    "done_reason": "stop",
                    "response": json.dumps(
                        {
                            "entries": [
                                {
                                    "game": "Time Span",
                                    "category": "人氣",
                                    "summary": "現場受到關注；未介紹玩法。",
                                    "evidence_ids": ["S003"],
                                },
                                {
                                    "game": "Timespan",
                                    "category": "人氣",
                                    "summary": "BGG 投票關注度高；未介紹玩法。",
                                    "evidence_ids": ["S003", "S004"],
                                },
                            ]
                        },
                        ensure_ascii=False,
                    ),
                }
            return {
                "done": True,
                "done_reason": "stop",
                "response": json.dumps(
                    {
                        "entries": [
                            {
                                "game": "dice. Dice arcana",
                                "category": "玩法",
                                "summary": "先擲骰再放置，放下特定骰子時要調整骰池裡另一顆。",
                                "evidence_ids": ["S005", "S006"],
                            }
                        ]
                    },
                    ensure_ascii=False,
                ),
            }

        output, merged, meta = radar_edit.process_transcript(SAMPLE_TRANSCRIPT, "qwen3:8b", requester=fake_requester)
        self.assertEqual(len(merged), 2)
        self.assertEqual(meta["merged_duplicates"], 1)
        self.assertEqual(merged[0].game, "Timespan")
        self.assertEqual(merged[0].evidence_ids, ["S003", "S004"])
        self.assertEqual(merged[1].game, "Dice Arcana")
        lines = output.splitlines()
        self.assertTrue(lines[0].startswith("24:00 [人氣] Timespan："))
        self.assertIn("24:00-24:16", lines[0])
        self.assertTrue(lines[1].startswith("44:49 [玩法｜待人工核對] Dice Arcana："))
        self.assertIn("請核對誰做、誰得分或受影響、什麼條件才觸發", lines[1])
        self.assertIn("44:49-44:57", lines[1])

    def test_excludes_needs_review_and_folds_same_segment_stutter_without_blacklist(self) -> None:
        snippet = """25:23 You have to check bag. check your luggage at the venue.
44:49 The one I liked the look of a lot was a little game called dice. Dice arcana.
44:57 You roll dice, you have to set them. Every time you put this kind of die, you have to modify one in your pool.
"""
        call_count = 0

        def fake_requester(path: str, data: dict) -> dict:
            nonlocal call_count
            if path == "/api/show":
                return {"model": "qwen3:8b"}
            call_count += 1
            if call_count == 1:
                return {
                    "done": True,
                    "done_reason": "stop",
                    "response": json.dumps(
                        {
                            "entries": [
                                {
                                    "game": "check bag",
                                    "status": "needs_review",
                                    "category": "僅提及",
                                    "summary": "會場寄放行李的說法，非桌遊；未介紹玩法。",
                                    "evidence_ids": ["S001"],
                                }
                            ]
                        },
                        ensure_ascii=False,
                    ),
                }
            return {
                "done": True,
                "done_reason": "stop",
                "response": json.dumps(
                    {
                        "entries": [
                            {
                                "game": "Dice Arcana",
                                "status": "confirmed",
                                "category": "玩法",
                                "summary": "玩家先擲骰並放置骰子；放置該類骰子時，須修改骰池裡另一顆骰子。",
                                "evidence_ids": ["S002", "S003"],
                            },
                            {
                                "game": "dice",
                                "status": "confirmed",
                                "category": "玩法",
                                "summary": "重複的單詞片段。",
                                "evidence_ids": ["S002"],
                            },
                        ]
                    },
                    ensure_ascii=False,
                ),
            }

        output, merged, meta = radar_edit.process_transcript(snippet, "qwen3:8b", requester=fake_requester)
        self.assertEqual([e.game for e in merged], ["Dice Arcana"])
        self.assertEqual(len(meta["needs_review"]), 1)
        self.assertEqual(meta["needs_review"][0]["game"], "check bag")
        self.assertNotIn("check bag", output)
        self.assertNotIn("] dice：", output)

    def test_prompt_contains_no_hardcoded_game_names(self) -> None:
        segs = radar_edit.parse_segments(SAMPLE_TRANSCRIPT)
        instruction_header = radar_edit.build_prompt(segs[:2]).split("\n字幕片段：\n", 1)[0]
        for forbidden in ("Dice Arcana", "Timespan", "Time Span", "Queen Alice", "check bag", "Ludon Nova", "Wingspan"):
            self.assertNotIn(forbidden, instruction_header)

    def test_downgrades_unclear_affected_role_and_unsupported_game_citation(self) -> None:
        snippet = """1:27 You can visit other players' wonders in Time span.
1:36 If you do that, they will get two victory points.
1:45 Almost everything from that booth looked really cool.
"""

        def fake_requester(path: str, data: dict) -> dict:
            if path == "/api/show":
                return {"model": "qwen3:8b"}
            return {
                "done": True,
                "done_reason": "stop",
                "response": json.dumps(
                    {
                        "entries": [
                            {
                                "game": "Timespan",
                                "status": "confirmed",
                                "category": "玩法",
                                "summary": "拜訪別人的奇觀時會有人得分。",
                                "mechanics": [
                                    {
                                        "trigger": "拜訪其他玩家的奇觀時",
                                        "actor": "當前玩家移動駱駝",
                                        "affected": "不明",
                                        "effect": "獲得 2 分勝利點數",
                                    }
                                ],
                                "evidence_ids": ["S001", "S002"],
                            },
                            {
                                "game": "Ludon Nova",
                                "status": "confirmed",
                                "category": "人氣",
                                "summary": "展場熱度高；未介紹玩法。",
                                "evidence_ids": ["S003"],
                            },
                        ]
                    },
                    ensure_ascii=False,
                ),
            }

        # Use a large gap_split_sec by passing single chunk via process_transcript with max_span_sec=4000
        output, merged, meta = radar_edit.process_transcript(
            snippet, "qwen3:8b", requester=fake_requester, max_span_sec=4000
        )
        # Wait: S002 -> S003 has gap > 120s so chunk_segments splits into 2 chunks;
        # verify both entries were downgraded to needs_review and NOT confirmed!
        self.assertEqual(merged, [])
        self.assertEqual(output, "")
        review_games = {e["game"] for e in meta["needs_review"]}
        self.assertIn("Timespan", review_games)
        self.assertIn("Ludon Nova", review_games)

    def test_renders_gameplay_roles_when_clear(self) -> None:
        snippet = """1:27 You can visit other players' wonders in Time span.
1:36 If you do that, they will get two victory points.
"""

        def fake_requester(path: str, data: dict) -> dict:
            if path == "/api/show":
                return {"model": "qwen3:8b"}
            return {
                "done": True,
                "done_reason": "stop",
                "response": json.dumps(
                    {
                        "entries": [
                            {
                                "game": "Timespan",
                                "status": "confirmed",
                                "category": "玩法",
                                "summary": "拜訪別人的奇觀時，被拜訪的玩家得 2 分。",
                                "mechanics": [
                                    {
                                        "trigger": "拜訪其他玩家的奇觀時",
                                        "actor": "當前玩家移動駱駝",
                                        "affected": "被拜訪的玩家",
                                        "effect": "獲得 2 分勝利點數",
                                    }
                                ],
                                "evidence_ids": ["S001", "S002"],
                            }
                        ]
                    },
                    ensure_ascii=False,
                ),
            }

        output, merged, _ = radar_edit.process_transcript(snippet, "qwen3:8b", requester=fake_requester)
        self.assertEqual(len(merged), 1)
        self.assertIn("受影響：被拜訪的玩家", output)
        self.assertIn("請核對誰做、誰得分或受影響、什麼條件才觸發", output)
        self.assertTrue(output.startswith("1:27 [玩法｜待人工核對] Timespan："))


if __name__ == "__main__":
    unittest.main(verbosity=2)
