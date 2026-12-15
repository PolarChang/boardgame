"""
Extract cropped WebP reference visuals from the official Trismegistus rulebook PDF
for the GitBook-style inline rule reader (`bgg-281442`).

Usage:
  D:\\BoardGameRules\\.venv\\Scripts\\python.exe scripts/extract-rule-visuals.py
"""

from pathlib import Path
import fitz
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PDF_PATH = ROOT / "tmp" / "trismegistus-official.pdf"
OUT_DIR = ROOT / "public" / "knowledge" / "visuals" / "bgg-281442"

# Each entry: (filename, 1-based page, rect (x0, y0, x1, y1) in PDF points, dpi)
CROPS = [
    # 1. Raw vs Refined Materials (p.28 left legend)
    ("materials-raw-refined.webp", 28, (56, 98, 202, 459), 200),
    # 2. Essences Legend: Salt, Sulfur, Aether, Any Essence (p.28 left legend)
    ("essences-legend.webp", 28, (56, 460, 202, 569), 200),
    # 3. Ethereal Die token (p.28 right legend)
    ("token-ethereal-die.webp", 28, (433, 353, 588, 392), 220),
    # 4. Chameleon token (p.28 right legend)
    ("token-chameleon.webp", 28, (433, 394, 588, 441), 220),
    # 5. Reaction / Used Reaction / Restore Reaction tokens (p.28 right legend)
    ("token-reaction.webp", 28, (433, 238, 588, 349), 220),
    # 6. Four Mastery Tracks + Bonus Tokens + Dominant Essences (p.6 bottom-right)
    ("mastery-tracks.webp", 6, (444, 538, 638, 668), 200),
    # 7. Main Game Board Setup (p.6)
    ("main-board-setup.webp", 6, (145, 168, 640, 705), 150),
    # 8. Alchemical Bowls & Adjacent Essences (p.6 center)
    ("alchemical-bowls.webp", 6, (320, 360, 540, 532), 200),
    # 9. Player Laboratory Board Setup (p.7)
    ("player-lab-board.webp", 7, (112, 162, 462, 514), 170),
    # 10. Potency Track & Ethereal Die +1 Draft Example (p.9)
    ("potency-draft-example.webp", 9, (346, 312, 580, 370), 220),
    # 11. Main Actions: Harvest Materials & Acquire Essences (p.10 left)
    ("action-harvest-and-essence.webp", 10, (66, 138, 320, 756), 170),
    # 12. Main Actions: Acquire Artifact & Recharge Artifact (p.11 left)
    ("action-artifact-recharge.webp", 11, (68, 70, 320, 536), 170),
    # 13. Main Action: Acquire Experiment Card (p.11 top-right)
    ("action-acquire-experiment.webp", 11, (324, 70, 582, 256), 200),
    # 14. Free Actions: Purchase & Sample Vault Formula (p.12 top)
    ("free-actions-formula-vault.webp", 12, (60, 76, 580, 388), 170),
    # 15. Lab Cleanup & New Round Turn Order Track (p.13 left)
    ("lab-cleanup-turn-order.webp", 13, (62, 144, 318, 444), 200),
    # 16. Transmutation Flow, Mastery Advance & Artifact Activation (p.16 right)
    ("transmutation-artifact-flow.webp", 16, (326, 176, 574, 464), 190),
    # 17. Performing Experiments, Immediate vs End-Game VP & Unlocking Formula (p.17 right)
    ("experiment-complete.webp", 17, (320, 397, 594, 762), 180),
    # 18. Philosopher's Stone Quadratic Scoring Table (p.20 top-right)
    ("end-game-scoring-stone.webp", 20, (320, 168, 574, 288), 220),
    # 19. Solo Mode (Botmegistus) Components (p.3 bottom)
    ("solo-botmegistus-components.webp", 3, (64, 652, 504, 782), 200),
    # 20. Main Action 2: Spend 1+ Potency to Perform Transmutations (p.10 right)
    ("action-transmute.webp", 10, (324, 138, 586, 584), 180),
    # 21. Placing Formulas in the Vault & Row/Column Bonuses (p.19 left)
    ("vault-row-column-bonuses.webp", 19, (64, 70, 318, 558), 180),
]


def main() -> None:
    if not PDF_PATH.exists():
        raise FileNotFoundError(f"Missing official PDF: {PDF_PATH}")
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    doc = fitz.open(PDF_PATH)
    for filename, page_num, (x0, y0, x1, y1), dpi in CROPS:
        page = doc[page_num - 1]
        clip = fitz.Rect(x0, y0, x1, y1) & page.rect
        pix = page.get_pixmap(dpi=dpi, clip=clip, alpha=False)
        img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
        out_path = OUT_DIR / filename
        img.save(out_path, "WEBP", quality=86, method=6)
        size_kb = out_path.stat().st_size / 1024
        print(f"Saved {filename:34s} | p.{page_num:2d} | {pix.width}x{pix.height} | {size_kb:5.1f} KB")


if __name__ == "__main__":
    main()
