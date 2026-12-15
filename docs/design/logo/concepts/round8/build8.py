# Round 8 for mitda (accepted 2026-12-14): the round 7 hand, polished, and the base of the Rive scene in ../../rive.
# Changes: fingertips are true half circles, the thumb is a cleaner lobe with a wider web, and the motion lines
# are streaks on circles around the wrist (the hand swings around it), each starting one gap off the hand.
# Run: python build8.py   Writes the review board here and the final files to ../../final.
# The wordmark, the icon and the fitting are round 7's own code (build7.py), fed this hand.
import functools, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "round7"))
import build7 as r7
from build7 import (in_tile, fills, save, svg, Pen, add, sub, mul, lerp, unit, rot, cut, measure, clearance, K,
                    BLUE, BLUE_DARK, FLAM, INK, PAPER)

def hand(w, gap, r0, splay, lengths, tip, drop, web, thumb, R, cx, inset, lead, end, tilt):
    """Round 7's fingers and thumb on a new palm: its bottom is ONE circular arc (radius R, centre at x = cx, `inset`
    inside the line of the thumb's underside), and the two curves that join it match its curvature where they meet.
    There is no anchor at the pinky's base: one curve runs from the arc up to the pinky's tip.
    lead/end: how far (deg) the arc starts after the thumb's direction and ends before the palm's leftmost point.
    Returns (outline, wrist): the wrist is the lowest point of the arc, the pivot of the wave."""
    pen = Pen(); u = (1.0, 0.0); r = r0
    heading, reach, tw, bend = thumb; d0, d1 = unit(heading - bend), unit(heading + bend)
    for i, ln in enumerate(lengths[:-1]):
        o, sweep = sub(pen.cur if i else (0.0, 0.0), mul(u, r)), math.degrees(ln / (r + w / 2))
        a, out = math.degrees(math.atan2(u[1], u[0])), rot(u, sweep)
        if i: pen.arc(o, r, a, a + sweep)
        else: start, t_start = add(o, mul(out, r)), rot(out, 90); pen.M(start)
        cut(pen, add(o, mul(out, r)), add(o, mul(out, r + w)), rot(out, 90), tip); pen.arc(o, r + w, a + sweep, a)
        v, um = rot(u, -splay), rot(u, -splay / 2); p = pen.cur; c = add(p, mul(u, gap))
        b = add(lerp(p, c, .5), mul(rot(um, -90), gap / 2))                       # lowest point of the gap
        pen.C(sub(p, mul(rot(u, 90), K * gap / 2)), sub(b, mul(um, K * gap / 2)), b)
        pen.C(add(b, mul(um, K * gap / 2)), sub(c, mul(rot(v, 90), K * gap / 2)), c)
        u = v; r += w + gap
    o = sub(pen.cur, mul(u, r)); p = add(o, mul(rot(u, -drop), r + w))            # p = where index and thumb would meet
    vin = rot(u, -drop - 90)
    phi = math.acos(max(-1, min(1, -(vin[0] * d0[0] + vin[1] * d0[1]))))
    t = web / math.tan(phi / 2)
    a, sweep = math.degrees(math.atan2(u[1], u[0])), math.degrees(lengths[-1] / (r + w / 2)); out = rot(u, sweep)
    pen.arc(o, r, a, a + sweep); cut(pen, add(o, mul(out, r)), add(o, mul(out, r + w)), rot(out, 90), tip)
    pen.arc(o, r + w, a + sweep, a - drop + math.degrees(t / (r + w)))
    b = add(p, mul(d0, t))
    pen.C(lerp(pen.cur, p, .6), lerp(b, p, .6), b)
    lc = add(p, mul(unit(heading), reach)); rc = add(lc, mul(rot(d1, -90), tw))
    pen.C(add(b, mul(d0, (reach - t) / 3)), sub(lc, mul(d1, reach / 3)), lc)
    cut(pen, lc, rc, d1, tip)
    # the palm: thumb -> arc -> pinky. The outline runs clockwise (y up), so the inside is on the right.
    ta, aa = mul(d1, -1), heading + bend + 180; n = rot(ta, -90)
    s = (rc[0] + (R + inset) * n[0] - cx) / -ta[0]
    c = add(add(rc, mul(ta, s)), mul(n, R + inset))
    ab, ad = aa + 90 - lead, 180 + end
    cross = lambda t, q: t[0] * q[1] - t[1] * q[0]
    def join(p0, t0, p1, t1, at_end):
        """Cubic p0 -> p1 whose curvature is 1/R at the end that touches the arc (the other handle is a third of the chord)."""
        third = math.hypot(*sub(p1, p0)) / 3
        if at_end:
            q = add(p0, mul(t0, third)); h = -cross(t1, sub(q, p1)); assert h > 0, "thumb side would bend outwards"
            return q, sub(p1, mul(t1, math.sqrt(2 / 3 * h * R))), p1
        q = sub(p1, mul(t1, third)); h = -cross(t0, sub(q, p0)); assert h > 0, "pinky side would bend outwards"
        return add(p0, mul(t0, math.sqrt(2 / 3 * h * R))), q, p1
    pb, pd = add(c, mul(unit(ab), R)), add(c, mul(unit(ad), R))
    pen.C(*join(rc, ta, pb, unit(ab - 90), True)); pen.arc(c, R, ab, ad)
    pen.C(*join(pd, unit(ad - 90), start, t_start, False)); pen.Z()
    return pen.transformed(lambda q: rot(q, tilt)), (c[0], c[1] - R)

SHAPE = dict(r0=150, splay=4, lengths=[74, 106, 88], tip=(.5, K), drop=17, web=26, thumb=(24, 116, 80, 9),
             R=175, cx=200, inset=6, lead=14, end=10, tilt=8)
WRIST = hand(w=80, gap=20, **SHAPE)[1]                  # the pivot of the wave
LINES = dict(t=28, gap=22, radii=(398, 344), sweep=(12, 12))   # same angle on both: one swing, the outer streak is longer

def streak(r, a0, sweep, t):
    """One motion line: an arc of radius r around the wrist from a0 to a0 + sweep (deg), t thick, round ends."""
    c, a1, pen = WRIST, a0 + sweep, Pen()
    pen.M(add(c, mul(unit(a0), r + t / 2))); pen.arc(c, r + t / 2, a0, a1)
    pen.arc(add(c, mul(unit(a1), r)), t / 2, a1, a1 + 180)
    pen.arc(c, r - t / 2, a1, a0)
    pen.arc(add(c, mul(unit(a0), r)), t / 2, a0 + 180, a0 + 360); pen.Z()
    return pen.transformed(lambda q: rot(q, SHAPE["tilt"]))

@functools.lru_cache(None)                               # the clearance search is slow, and the wordmark asks several times
def mark(small=False):
    """[hand, streak, streak] and the streaks as (radius, from deg, to deg) around the wrist, before the tilt.
    small = the cut for 32 px and below: wider gaps, no motion lines."""
    if small: return [hand(w=72, gap=32, **SHAPE)[0]], []
    h = hand(w=80, gap=20, **SHAPE)[0]; out, arcs = [h], []
    for r, sweep in zip(LINES["radii"], LINES["sweep"]):
        a0 = 90.0
        while clearance(streak(r, a0, sweep, LINES["t"]), h) < LINES["gap"]: a0 += .25
        out.append(streak(r, a0, sweep, LINES["t"])); arcs.append((r, a0, a0 + sweep))
    return out, arcs

def tile(pens, size=512, fill=.9):
    """in_tile, and the map it used (scale, then where the wrist landed), for the Rive scene."""
    b = measure(*pens); s = size * fill / max(b["x1"] - b["x0"], b["y1"] - b["y0"])
    cx, cy = .3 * b["cx"] + .35 * (b["x0"] + b["x1"]), .3 * b["cy"] + .35 * (b["y0"] + b["y1"])
    w = rot(WRIST, SHAPE["tilt"])
    return in_tile(pens, size, fill), s, ((w[0] - cx) * s + size / 2, size / 2 - (w[1] - cy) * s)

def letters():
    """The wordmark's letters as one path each (the i is its stem), for the animated wordmark in ../../rive-wordmark.
    Returns (svg body, width, height, how the hand gets from the 512 tile into the wordmark: scale, dx, dy)."""
    r7.mark = lambda small=False: mark(small)[0]
    raw = mark()[0]; pens = r7.in_word(raw); top = measure(*pens)["y1"]; x0 = r7.G["m"]["bounds"][0]; x, body = 0, ""
    for i, c in enumerate("mitda"):
        if c == "i": ix = x
        d = r7.glyph(r7.I_STEM if c == "i" else r7.G[c]["d"], lambda q, x=x: (q[0] + x - x0, top - q[1]))
        body += f'<path id="{c}" fill="{INK}" d="{d}"/>'
        x += r7.G[c]["adv"] + r7.KERN.get("mitda"[i:i + 2], 0)
    _, w, h = r7.wordmark()
    t, w_ = measure(tile(raw)[0][0]), measure(pens[0]); k = (w_["x1"] - w_["x0"]) / (t["x1"] - t["x0"])
    return body, w, h, (k, w_["x0"] + ix - x0 - k * t["x0"], top - w_["y1"] - k * t["y0"])

if __name__ == "__main__":
    pens, arcs = mark(); fitted, s, wrist = tile(pens)
    print("anchors: hand", len(pens[0].cmds) - 2, "| scale %.4f | wrist %.1f %.1f" % (s, *wrist))
    for r, a0, a1 in arcs: print("streak: radius %.1f, thickness %.1f, %.2f to %.2f deg (y up, before the %d deg tilt)" % (r * s, LINES["t"] * s, a0, a1, SHAPE["tilt"]))
    for name, blue in (("r8-symbol.svg", BLUE), ("r8-symbol-dark.svg", BLUE_DARK)):
        save(HERE, name, svg(512, 512, fills(fitted, blue), "mitda symbol"))
    save(HERE, "r8-hand.svg", svg(512, 512, fills(fitted[:1], BLUE), "mitda hand, no streaks"))   # rive svg reads this one
    old = open(os.path.join(HERE, "..", "round7", "r7-symbol.svg"), encoding="utf-8").read()   # round 7, kept for the comparison
    old = old[old.index("<path"):old.rindex("</svg>")]
    label = lambda x, y, t: f'<text x="{x}" y="{y}" font-family="Segoe UI,sans-serif" font-size="15" fill="{INK}" opacity=".65">{t}</text>'
    out = f'<rect width="1260" height="640" fill="{PAPER}"/>' + label(20, 30, "round 7 (now)") + label(540, 30, "round 8")
    out += f'<g transform="translate(20 40)"><rect width="500" height="500" rx="28" fill="{FLAM}"/><g transform="translate(50 50) scale(.78125)">{old}</g></g>'
    out += f'<g transform="translate(540 40)"><rect width="500" height="500" rx="28" fill="{FLAM}"/><g transform="translate(50 50) scale(.78125)">{fills(fitted, BLUE)}</g></g>'
    for sz, y in ((128, 40), (64, 190), (32, 276), (16, 330)):
        out += f'<g transform="translate(1070 {y})"><rect width="{sz}" height="{sz}" fill="{FLAM}"/><g transform="scale({sz / 512})">{fills(tile(pens, 512, .7)[0], BLUE)}</g></g>'
    save(HERE, "r8-board.svg", svg(1260, 640, out, "mitda logo round 8"))
    # final/: the same files round 7 wrote, with this hand in the wordmark and the icon.
    r7.mark = lambda small=False: mark(small)[0]
    FINAL = r7.FINAL; small = mark(True)[0]
    for name, ink, blue in (("mitda-wordmark.svg", INK, BLUE), ("mitda-wordmark-dark.svg", FLAM, BLUE_DARK)):
        body, w, h = r7.wordmark(ink, blue); save(FINAL, name, svg(w, h, body))
    for name, p, blue in (("mitda-symbol.svg", pens, BLUE), ("mitda-symbol-dark.svg", pens, BLUE_DARK), ("mitda-symbol-small.svg", small, BLUE)):
        save(FINAL, name, svg(512, 512, fills(in_tile(p, 512, .9), blue), "mitda symbol"))
    save(FINAL, "mitda-icon.svg", svg(1024, 1024, r7.icon(1024, radius=0), "mitda app icon"))      # full bleed: the OS rounds it
    save(FINAL, "mitda-icon-small.svg", svg(64, 64, r7.icon(64, True, radius=0), "mitda icon, small sizes"))
    body, w, h, (k, dx, dy) = letters()
    save(HERE, "r8-letters.svg", svg(w, h, body, "mitda letters, no hand"))
    save(r7.FINAL, "mitda-letters.svg", svg(w, h, body, "mitda letters, no hand"))   # one path a letter, for the animated wordmark
    print("wordmark %d x %d | hand: tile x %.4f + (%.1f, %.1f)" % (w, h, k, dx, dy))
