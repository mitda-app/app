"""The Android widgets' icons (modules/mitda-widgets): the outlines of the app's own Material Symbols, as vector drawables.

A widget can't load the icon font, so each glyph a card may name (src/widgets/feed.ts `glyph`) is a drawable
`mitda_ic_<name>.xml`. Run after adding a name below:  pip install fonttools && python scripts/widget-icons.py
"""
from pathlib import Path
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
# The deal, a line's and a label's icons, the empty cards' signs, then every category mark (`categoryIcons`).
NAMES = """sell place groups group how_to_vote bookmark_added event waving_hand
quiz music_note celebration theater_comedy sentiment_very_satisfied movie sports_soccer sports_esports
shopping_basket restaurant local_bar nightlife sports_bar local_cafe fastfood brunch_dining vaping_rooms deck festival stadium
auto_awesome menu_book museum diversity_3 attractions park school""".split()

font = TTFont(ROOT / "node_modules/@expo-google-fonts/material-symbols/400Regular_Filled/MaterialSymbols_400Regular_Filled.ttf")
glyphs = font.getGlyphSet()
# Every glyph is drawn on a square of one em, from the baseline up.
em = font["head"].unitsPerEm
out = ROOT / "modules/mitda-widgets/android/src/main/res/drawable"
for name in NAMES:
    # The font names each glyph after its icon.
    glyph = glyphs[name]
    pen = SVGPathPen(glyphs)
    glyph.draw(pen)
    # The font's y axis points up from the baseline; a drawable's points down from the top.
    (out / f"mitda_ic_{name}.xml").write_text(
        f'<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" '
        f'android:viewportWidth="{em}" android:viewportHeight="{em}">\n'
        f'  <group android:scaleY="-1" android:translateY="{em}">\n'
        f'    <path android:fillColor="#FFFFFFFF" android:pathData="{pen.getCommands()}" />\n'
        f"  </group>\n</vector>\n",
        encoding="utf-8",
        newline="\n",
    )
print(len(NAMES), "icons")
