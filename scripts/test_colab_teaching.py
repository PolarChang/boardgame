import json
import tempfile
import unittest
from pathlib import Path

from colab_teaching import build, glossary, term_hash, check_resume, routes_from


class TeachingTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.file = self.root / "terms.md"
        self.file.write_text("""遊戲ID：demo
來源SHA256：abc
## 術語 1
分類：配件與標記
原文：Action Token
中文：行動標記
別名：行動代幣
統一替換：行動代幣
辨認：圓形
定義：支付費用
## 術語 2
分類：行動
原文：Action
中文：行動
""", encoding="utf-8")
        self.terms = glossary(self.file, "demo", "abc")
        self.page(1, "設置", "拿 3 枚行動標記。")
        self.page(2, "行動代幣", "圖說：支付 1 枚行動代幣，執行行動。")

    def page(self, n, title, body, digest="abc", job="job", original="Action Tokens"):
        rule = dict(title=title, translation=body, original=original, category="進行遊戲")
        data = dict(game_id="demo", job_id=job, source_sha256=digest,
                    result=dict(page=n, rules=[rule], warnings=[]))
        (self.root / f"page-{n:04d}.json").write_text(json.dumps(data), encoding="utf-8")

    def render(self):
        return build(self.root, self.terms, "demo", "job", "abc", 2)

    def test_cross_page_terms_and_figure(self):
        text = self.render()
        self.assertIn("|Action Token|行動標記|圓形|支付費用|", text)
        self.assertIn("拿 3 枚行動標記（Action Token）", text)
        self.assertIn("支付 1 枚行動標記，執行行動（Action）", text)
        self.assertIn("p.2 §1 標題", text)
        self.assertIn("p.2 §1 內文／圖說", text)
        self.assertNotIn("p.1 §1 action 缺譯", text)
        self.assertLess(text.index("開局設置"), text.index("行動詳解"))
        self.assertIn("行動代幣", json.loads((self.root / "page-0002.json").read_text())["result"]["rules"][0]["title"])

    def test_wrong_job_or_digest_or_missing_page(self):
        for kwargs in [dict(job="other"), dict(digest="other")]:
            self.page(2, "行動", "測試", **kwargs)
            with self.assertRaises(ValueError):
                self.render()
        (self.root / "page-0002.json").unlink()
        with self.assertRaises(ValueError):
            self.render()
        with self.assertRaises(ValueError):
            glossary(self.file, "other", "abc")

    def test_missing_or_ambiguous_translation(self):
        self.page(2, "費用", "付費", original="Action")
        self.assertIn("p.2 §1 action 缺譯", self.render())
        self.terms[1]["中文"] = "行動標記"
        self.assertIn("術語歧義", self.render())

    def test_legacy_and_changed_glossary(self):
        path = self.root / "page-0002.json"
        data = json.loads(path.read_text())
        data["teaching_hash"] = "other"
        path.write_text(json.dumps(data))
        with self.assertRaises(ValueError):
            self.render()

    def test_correction_requires_unique_text_in_exact_block(self):
        args = (self.root, self.terms, "demo", "job", "abc", 2)
        edits = {"p.1 §1": [["內文", "拿 3 枚", "領取 3 枚"]]}
        self.assertIn("領取 3 枚", build(*args, corrections=edits))
        for body in ("拿 4 枚", "拿 3 枚，再拿 3 枚"):
            self.page(1, "設置", body)
            with self.assertRaises(ValueError):
                build(*args, corrections=edits)

    def test_preflight_all_pages_and_legacy_mix(self):
        path = self.root / "page-0002.json"
        data = json.loads(path.read_text())
        version = term_hash(self.terms)
        data["teaching_hash"] = version
        path.write_text(json.dumps(data))
        with self.assertRaises(ValueError):
            check_resume(self.root, "demo", "job", "abc", version)
        with self.assertRaisesRegex(ValueError, "混用"):
            build(self.root, self.terms, "demo", "job", "abc", 2, version)
        with self.assertRaises(ValueError):
            check_resume(self.root, "demo", "job", "abc", None)

    def test_route_changes_do_not_invalidate_translation(self):
        self.file.write_text(self.file.read_text(encoding="utf-8") + "分章：p.1 §1＝開局設置\n", encoding="utf-8")
        self.assertEqual(term_hash(self.terms), term_hash(glossary(self.file, "demo", "abc")))
        self.assertEqual(routes_from(self.file), {"p.1 §1": "開局設置"})
        with self.file.open("a", encoding="utf-8") as f:
            f.write("分章：p.1 §1＝特殊情況\n")
        with self.assertRaises(ValueError):
            routes_from(self.file)

    def test_plural_glossary_and_untranslated_title(self):
        self.terms[0]["原文"] = "Action Tokens"
        self.page(1, "Action Token", "支付費用", original="Action\nToken")
        self.page(2, "設置", "行動標記（Action Token）", original="Action Tokens")
        text = self.render()
        self.assertIn("p.1 §1 標題 英文殘留", text)
        self.assertIn("p.1 §1 action token 缺譯", text)
        self.assertNotIn("（Action Tokens）（Action Token）", text)
        self.assertNotIn("p.2 §1 action tokens 缺譯", text)
