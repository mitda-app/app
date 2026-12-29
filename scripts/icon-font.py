"""The web's icon fonts: Material Symbols, regular and filled, cut down to the icons in src/constants/theme.ts, into assets/fonts.

The whole fonts are 2.4 MB and the filled one is preloaded on every page. Writes both fonts and the table icon name -> code
point (MaterialSymbols.json) that src/components/symbol.web.tsx draws with; native keeps the packages' own fonts.
Run after adding or changing an icon (icon-font.test.mjs asks for it):  pip install fonttools && python scripts/icon-font.py
"""
import json
import re
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets/fonts"
theme = (ROOT / "src/constants/theme.ts").read_text(encoding="utf-8")
names = sorted(set(re.findall(r"\bicon\('[^']+', '([^']+)'\)", theme)))
# The table expo-symbols itself reads, so a glyph is the same one as on Android.
known = json.loads((ROOT / "node_modules/expo-symbols/build/android/symbols.json").read_text(encoding="utf-8"))
table = {name: known[name] for name in names}

for style in ("400Regular", "400Regular_Filled"):
    file = f"MaterialSymbols_{style}.ttf"
    # The file's own date stays, so a run without a new icon changes nothing.
    font = TTFont(ROOT / f"node_modules/@expo-google-fonts/material-symbols/{style}/{file}", recalcTimestamp=False)
    cutter = subset.Subsetter(subset.Options(layout_features=[]))
    cutter.populate(unicodes=table.values())
    cutter.subset(font)
    assert set(table.values()) <= set(font.getBestCmap()), "an icon has no glyph in the package's font"
    font.save(OUT / file)
    print(file, (OUT / file).stat().st_size)

(OUT / "MaterialSymbols.json").write_text(json.dumps(table, indent=2) + "\n", encoding="utf-8", newline="\n")
print(len(names), "icons")
