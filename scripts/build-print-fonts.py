# /// script
# requires-python = ">=3.11"
# dependencies = ["fonttools==4.60.1", "brotli==1.1.0"]
# ///
"""Writes the fixed weights of RijksSans for paper: `uv run scripts/build-print-fonts.py`.

Chromium writes a variable font into a PDF as Type3, and Preview and Safari then break words
apart when they are searched or copied. `@nl-rvo/assets` has only the variable files, so these
are cut from them at the weights Lintje draws. The output is committed: run this again after an
update of `@nl-rvo/assets`. The same input gives the same bytes.
"""

from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "node_modules/@nl-rvo/assets/fonts"
OUT = ROOT / "assets/fonts"

WEIGHTS = {
    "RijksSansWeb-Regular.woff2": ("RijksSans", (400, 625, 700)),
    "RijksSansWeb-Italic.woff2": ("RijksSans-Italic", (400, 700)),
}

OUT.mkdir(parents=True, exist_ok=True)
for source, (name, weights) in WEIGHTS.items():
    for weight in weights:
        font = TTFont(SOURCE / source, recalcTimestamp=False)
        fixed = instantiateVariableFont(font, {"wght": weight}, updateFontNames=False)
        fixed.flavor = "woff2"
        target = OUT / f"{name}-{weight}.woff2"
        fixed.save(target)
        print(f"{target.relative_to(ROOT)}  {target.stat().st_size} bytes")
