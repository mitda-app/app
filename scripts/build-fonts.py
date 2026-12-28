"""DM Sans with fixed-width digits, into assets/fonts. Run: python scripts/build-fonts.py (needs `pip install fonttools`).

DM Sans has no `tnum` feature, so `fontVariant: ['tabular-nums']` does nothing: a countdown wobbles and times do not line
up as they do in iOS's own font. This adds the feature: a copy of each digit, centred in one common width. The OFL allows
it (assets/fonts/DMSans-LICENSE.txt). Run again after an update of @expo-google-fonts/dm-sans.
"""
from copy import deepcopy
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.ttLib.tables import otTables as ot

ROOT = Path(__file__).resolve().parent.parent
WIDGETS = ROOT / "modules/mitda-widgets/android/src/main/res/font"
WIDTH = 640  # of 1000: the "0" (684) gives up some of its side room, the "1" (312) gets some

for weight in ("400Regular", "600SemiBold", "700Bold"):
    font = TTFont(ROOT / f"node_modules/@expo-google-fonts/dm-sans/{weight}/DMSans_{weight}.ttf")
    glyf, hmtx, gsub = font["glyf"], font["hmtx"], font["GSUB"].table
    assert "tnum" not in {r.FeatureTag for r in gsub.FeatureList.FeatureRecord}, "DM Sans has tnum now: drop this script"

    fixed = {}
    for digit in "0123456789":
        name = font.getBestCmap()[ord(digit)]
        glyph = deepcopy(glyf[name])
        assert not glyph.isComposite()
        left = (WIDTH - (glyph.xMax - glyph.xMin)) // 2
        glyph.coordinates.translate((left - glyph.xMin, 0))
        glyf[f"{name}.tnum"] = glyph
        glyph.recalcBounds(glyf)
        hmtx[f"{name}.tnum"] = (WIDTH, left)
        fixed[name] = f"{name}.tnum"

    font.setGlyphOrder(list(glyf.glyphOrder))

    subst = ot.SingleSubst()
    subst.mapping = fixed
    lookup = ot.Lookup()
    lookup.LookupType, lookup.LookupFlag, lookup.SubTable, lookup.SubTableCount = 1, 0, [subst], 1
    gsub.LookupList.Lookup.append(lookup)
    record = ot.FeatureRecord()
    record.FeatureTag, record.Feature = "tnum", ot.Feature()
    record.Feature.FeatureParams, record.Feature.LookupListIndex = None, [len(gsub.LookupList.Lookup) - 1]

    # The feature list is sorted by tag, so the languages' indexes into it move along.
    old = gsub.FeatureList.FeatureRecord
    new = sorted([*old, record], key=lambda r: r.FeatureTag)
    at = {id(r): i for i, r in enumerate(new)}
    for script in gsub.ScriptList.ScriptRecord:
        for lang in filter(None, [script.Script.DefaultLangSys, *(r.LangSys for r in script.Script.LangSysRecord)]):
            lang.FeatureIndex = sorted([at[id(old[i])] for i in lang.FeatureIndex] + [at[id(record)]])
    gsub.FeatureList.FeatureRecord = new

    out = ROOT / f"assets/fonts/DMSans_{weight}.ttf"
    font.save(out)
    # The Android widgets draw without the app running, so they carry their own (WidgetText.kt).
    WIDGETS.mkdir(exist_ok=True)
    font.save(WIDGETS / f"mitda_dmsans_{weight[:3]}.ttf")
    saved = TTFont(out)
    assert {saved["hmtx"][g][0] for g in fixed.values()} == {WIDTH}
    print(out.name, out.stat().st_size)
