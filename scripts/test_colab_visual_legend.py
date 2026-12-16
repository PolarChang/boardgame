import json
import tempfile
import unittest
from pathlib import Path

from colab_teaching import glossary
from colab_visual_legend import main, render_legend_markdown, verify_legend_page


TRISMEGISTUS_TERMS_MD = """遊戲ID：bgg-281442
來源SHA256：sha-trismegistus-2019
## 術語 1
分類：配件與標記
原文：Potency
中文：能量
別名：行動點數
辨認：骰子能量軌數字
定義：挑骰時碗內總骰數即起始能量
## 術語 2
分類：配件與標記
原文：Mercury
中文：水銀
別名：汞
辨認：水銀方塊與骰面
定義：兼具原料與精華雙重性質
## 術語 3
分類：行動
原文：Transmutation
中文：轉化
別名：鍊金轉化
辨認：彩色轉化箭頭
定義：消耗 1 能量升級材料
## 術語 4
分類：配件與標記
原文：Reaction Token
中文：反應標記
別名：反應板塊
辨認：雙面反應圓片
定義：他家主行動後翻面免費跟做 1 次
"""


class VisualLegendTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.terms_file = self.root / "terms.md"
        self.terms_file.write_text(TRISMEGISTUS_TERMS_MD, encoding="utf-8")
        self.terms = glossary(self.terms_file, "bgg-281442", "sha-trismegistus-2019")

    def _sample_trismegistus_p28_payload(self):
        return {
            "game_id": "bgg-281442",
            "source_sha256": "sha-trismegistus-2019",
            "page": 28,
            "page_image": "trismegistus-2019-p28-iconography.png",
            "items": [
                {
                    "id": "ICON-01",
                    "bbox": [48, 120, 92, 92],
                    "component_type": "圖示（能量軌）",
                    "en_label": "Potency",
                    "confidence": 0.97,
                },
                {
                    "id": "ICON-02",
                    "bbox": [160, 120, 90, 90],
                    "component_type": "實體配件（水銀方塊）",
                    "en_label": "Mercury",
                    "confidence": 0.95,
                },
                {
                    "id": "ICON-03",
                    "bbox": [270, 120, 110, 90],
                    "component_type": "實體配件（雙面反應圓片）",
                    "en_label": "Reaction Tokens",  # plural form should still align
                    "confidence": 0.91,
                },
                {
                    "id": "ICON-04",
                    "bbox": [48, 260, 88, 88],
                    "component_type": "圖示（模糊標記）",
                    "en_label": "Transmutation?",
                    "confidence": 0.62,
                    "unclear_reason": "掃描反光導致字尾不清",
                },
                {
                    "id": "ICON-05",
                    "bbox": [160, 260, 88, 88],
                    "component_type": "實體配件（未知木塊）",
                    "en_label": "Chameleon Cube",
                    "confidence": 0.93,
                },
            ],
        }

    def test_aligns_clear_icons_and_marks_unclear_or_unmapped_as_pending(self):
        report = verify_legend_page(
            self._sample_trismegistus_p28_payload(),
            self.terms,
            expected_game_id="bgg-281442",
            expected_sha256="sha-trismegistus-2019",
        )
        self.assertEqual(report["total"], 5)
        self.assertEqual(report["aligned"], 3)
        self.assertEqual(report["pending"], 2)

        by_id = {row.item_id: row for row in report["rows"]}
        # TC-1: Clear items aligned with page & bbox preserved
        self.assertEqual(by_id["ICON-01"].status, "已對齊")
        self.assertEqual(by_id["ICON-01"].zh_name, "能量")
        self.assertEqual(by_id["ICON-01"].location, "p.28 (48,120,92,92)")

        self.assertEqual(by_id["ICON-02"].status, "已對齊")
        self.assertEqual(by_id["ICON-02"].zh_name, "水銀")

        self.assertEqual(by_id["ICON-03"].status, "已對齊")
        self.assertEqual(by_id["ICON-03"].zh_name, "反應標記")

        # TC-2: Unclear & low-confidence item marked 待確認 without fabricating zh_name
        self.assertEqual(by_id["ICON-04"].status, "待確認")
        self.assertEqual(by_id["ICON-04"].zh_name, "待確認")
        self.assertTrue(any("辨識信心度過低" in r for r in by_id["ICON-04"].reasons))
        self.assertTrue(any("掃描反光" in r for r in by_id["ICON-04"].reasons))

        # TC-2: Unmapped term marked 待確認 without fabricating zh_name
        self.assertEqual(by_id["ICON-05"].status, "待確認")
        self.assertEqual(by_id["ICON-05"].zh_name, "待確認")
        self.assertTrue(any("術語表查無對應中文" in r for r in by_id["ICON-05"].reasons))

    def test_rejects_mismatched_source_version_or_cross_page_item(self):
        payload = self._sample_trismegistus_p28_payload()
        with self.assertRaises(ValueError):
            verify_legend_page(
                payload,
                self.terms,
                expected_game_id="bgg-281442",
                expected_sha256="wrong-sha",
            )

        payload["items"][0]["page"] = 12
        with self.assertRaises(ValueError):
            verify_legend_page(
                payload,
                self.terms,
                expected_game_id="bgg-281442",
                expected_sha256="sha-trismegistus-2019",
            )

    def test_cli_renders_reviewable_markdown_table(self):
        legend_path = self.root / "p28-legend.json"
        out_path = self.root / "p28-review.md"
        legend_path.write_text(
            json.dumps(self._sample_trismegistus_p28_payload(), ensure_ascii=False),
            encoding="utf-8",
        )
        rc = main(
            [
                "--legend",
                str(legend_path),
                "--terms",
                str(self.terms_file),
                "--game-id",
                "bgg-281442",
                "--sha256",
                "sha-trismegistus-2019",
                "--out",
                str(out_path),
            ]
        )
        self.assertEqual(rc, 0)
        md = out_path.read_text(encoding="utf-8")
        self.assertIn("總項目：**5**｜已對齊：**3**｜待確認：**2**", md)
        self.assertIn("| ICON-01 | p.28 (48,120,92,92) | 圖示（能量軌） | Potency | 能量 | 已對齊 |", md)
        self.assertIn("| ICON-04 | p.28 (48,260,88,88) |", md)
        self.assertIn("待確認", md)


if __name__ == "__main__":
    unittest.main()
