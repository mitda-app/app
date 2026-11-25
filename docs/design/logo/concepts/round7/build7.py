# Round 7 for mitda: the chosen hand (round 6, B · Punkt) with the owner's changes:
# round gaps between the fingers, a round web at the thumb, motion lines on the left, thinner, with round ends.
# Run: python build7.py   (no dependencies). Writes the review board here and the final files to ../../final.
# Geometry helpers come from round 6 (build6.py, which needs ../build5.py), so keep both.
import math, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "round6"))
from build6 import (Pen, add, sub, mul, lerp, unit, rot, cut, stem, measure, clearance, svg,
                    G, KERN, I_STEM, I_AXIS, I_GAP_Y, DOT_AREA, INK, BLUE, BLUE_DARK, FLAM, PAPER)
FINAL = os.path.join(HERE, "..", "..", "final")
K = .5523                                              # cubic handle of a quarter circle

def hand(w, gap, r0, splay, lengths, tip, drop, web, thumb, heel, pull, tilt):
    """Palm = a fat bowl like the i-dot; fingers = bent stems with round gaps between them; thumb = a lobe of the bowl.
    lengths: finger lengths, pinky first. drop: how far (deg) the thumb web sits below the index base, web: its radius.
    thumb: (heading deg, reach, width, bend deg). heel: lowest point of the palm. pull: handles of the bowl."""
    pen = Pen(); u = (1.0, 0.0); r = r0
    heading, reach, tw, bend = thumb; d0, d1 = unit(heading - bend), unit(heading + bend)
    pen.M(heel)
    pen.C((heel[0] * (1 - pull[0]), heel[1]), (0, heel[1] * pull[1]), (0.0, 0.0))    # bowl, up to the pinky
    for ln in lengths[:-1]:
        stem(pen, pen.cur, u, r, w, math.degrees(ln / (r + w / 2)), tip)
        v, um = rot(u, -splay), rot(u, -splay / 2); a = pen.cur; c = add(a, mul(u, gap))
        b = add(lerp(a, c, .5), mul(rot(um, -90), gap / 2))                       # lowest point of the gap
        pen.C(sub(a, mul(rot(u, 90), K * gap / 2)), sub(b, mul(um, K * gap / 2)), b)
        pen.C(add(b, mul(um, K * gap / 2)), sub(c, mul(rot(v, 90), K * gap / 2)), c)
        u = v; r += w + gap                             # next finger: same curvature on the facing edges
    o = sub(pen.cur, mul(u, r)); p = add(o, mul(rot(u, -drop), r + w))            # p = where index and thumb would meet
    vin = rot(u, -drop - 90)                                                    # travel direction down the index there
    phi = math.acos(max(-1, min(1, -(vin[0] * d0[0] + vin[1] * d0[1]))))
    t = web / math.tan(phi / 2)                                                 # the web starts and ends t before/after p
    stem(pen, pen.cur, u, r, w, math.degrees(lengths[-1] / (r + w / 2)), tip, drop - math.degrees(t / (r + w)))
    b = add(p, mul(d0, t))
    pen.C(lerp(pen.cur, p, .6), lerp(b, p, .6), b)
    lc = add(p, mul(unit(heading), reach)); rc = add(lc, mul(rot(d1, -90), tw))
    pen.C(add(b, mul(d0, (reach - t) / 3)), sub(lc, mul(d1, reach / 3)), lc)
    cut(pen, lc, rc, d1, tip)
    pen.C(sub(rc, mul(d1, pull[2] * (rc[1] - heel[1]))), (heel[0] + pull[3] * (rc[0] - heel[0]), heel[1]), heel)
    pen.Z(); return pen.transformed(lambda q: rot(q, tilt))

def swoosh(c, r, t, gap, spans, tilt):
    """Two motion lines: arcs around c that echo the palm, with round ends. spans: (from deg, to deg) each."""
    pen = Pen()
    for i, (a0, a1) in enumerate(spans):
        ri = r + i * (t + gap); mid = ri + t / 2
        pen.M(add(c, mul(unit(a0), ri + t))); pen.arc(c, ri + t, a0, a1)
        pen.arc(add(c, mul(unit(a1), mid)), t / 2, a1, a1 + 180)
        pen.arc(c, ri, a1, a0)
        pen.arc(add(c, mul(unit(a0), mid)), t / 2, a0 + 180, a0 + 360); pen.Z()
    return pen.transformed(lambda q: rot(q, tilt))

SHAPE = dict(r0=150, splay=4, lengths=[80, 112, 94], tip=(.44, .58), drop=17, web=28, thumb=(22, 112, 78, 16),
             heel=(185, -245), pull=(.62, .62, .36, .86), tilt=8)
LINES = dict(c=(150, -90), t=30, gap=22, spans=[(174, 211), (182, 204)], tilt=8)

def mark(small=False):
    """[hand, motion lines]. small = the cut for 32 px and below: wider gaps, no motion lines."""
    if small: return [hand(w=72, gap=32, **SHAPE)]
    h = hand(w=80, gap=20, **SHAPE); r = 130
    while clearance(swoosh(r=r, **LINES), h) < LINES["gap"]: r += 1               # as far from the hand as from each other
    m = swoosh(r=r, **LINES); assert measure(m)["y0"] >= measure(h)["y0"], "motion lines hang below the hand"
    return [h, m]

# ------------------------------------------------------------------ fitting
def in_word(pens, weight=2.4):
    """Font units, y up: ink = weight x the font's dot, centre of mass of the hand on the stem axis,
    lowest point of the hand where the dot ended."""
    s = math.sqrt(weight * DOT_AREA / measure(*pens)["area"]); mh = measure(pens[0])
    return [p.transformed(lambda q: ((q[0] - mh["cx"]) * s + I_AXIS, (q[1] - mh["y0"]) * s + I_GAP_Y)) for p in pens]

def in_tile(pens, size, fill):
    """y down: bounding box = fill x tile, centred between the box and the centre of mass."""
    b = measure(*pens); s = size * fill / max(b["x1"] - b["x0"], b["y1"] - b["y0"])
    cx, cy = .3 * b["cx"] + .35 * (b["x0"] + b["x1"]), .3 * b["cy"] + .35 * (b["y0"] + b["y1"])
    return [p.transformed(lambda q: ((q[0] - cx) * s + size / 2, size / 2 - (q[1] - cy) * s)) for p in pens]

def glyph(d, f):
    """Font outline with every point mapped through f (so the files need no transforms)."""
    assert set(re.sub(r"[\d\s.\-]", "", d)) <= set("MLHVQZ"), d
    out, x, y = "", 0, 0
    for cmd, args in re.findall(r"([MLHVQZ])([^MLHVQZ]*)", d):
        n = [float(v) for v in args.split()]
        if cmd == "Z": out += "Z"; continue
        pts = [(v, y) for v in n] if cmd == "H" else [(x, v) for v in n] if cmd == "V" else list(zip(n[::2], n[1::2]))
        x, y = pts[-1]
        out += ("L" if cmd in "HV" else cmd) + " ".join("%g %g" % tuple(round(v, 1) for v in f(q)) for q in pts)
    return out

def fills(pens, colour): return "".join(f'<path fill="{colour}" d="{p.d()}"/>' for p in pens)

def wordmark(ink=INK, blue=BLUE):
    """(svg body, width, height): outlined letters and the hand, y down, tight box."""
    pens = in_word(mark()); top = measure(*pens)["y1"]; x0 = G["m"]["bounds"][0]
    x, letters = 0, ""
    for i, c in enumerate("mitda"):
        if c == "i": ix = x
        letters += glyph(I_STEM if c == "i" else G[c]["d"], lambda q, x=x: (q[0] + x - x0, top - q[1]))
        x += G[c]["adv"] + KERN.get("mitda"[i:i + 2], 0)
    w = x - (G["a"]["adv"] - G["a"]["bounds"][2]) - x0
    body = f'<path fill="{ink}" d="{letters}"/>' + fills([p.transformed(lambda q: (q[0] + ix - x0, top - q[1])) for p in pens], blue)
    return body, round(w), round(top + 17)                                        # round letters dip 17 below the baseline

def icon(size, small=False, blue=BLUE, radius=.225):
    return (f'<rect width="{size}" height="{size}" rx="{size * radius:g}" fill="{FLAM}"/>'
            + fills(in_tile(mark(small), size, .76 if small else .7), blue))

def save(folder, name, s):
    os.makedirs(folder, exist_ok=True); open(os.path.join(folder, name), "w", encoding="utf-8").write(s)

def board():
    """Review sheet: wordmark light + dark, app icon, true-size icons (normal cut and small cut)."""
    out = f'<rect width="1260" height="800" fill="{PAPER}"/>'
    for x, bg, ink, blue in ((20, FLAM, INK, BLUE), (640, INK, FLAM, BLUE_DARK)):
        body, w, h = wordmark(ink, blue); s = 480 / w
        out += (f'<rect x="{x}" y="20" width="600" height="250" rx="28" fill="{bg}"/>'
                f'<g transform="translate({x + 60} {20 + (250 - h * s) / 2:.1f}) scale({s:.4f})">{body}</g>')
    out += f'<g transform="translate(20 290)">{icon(490)}</g>'
    label = lambda x, y, s: f'<text x="{x}" y="{y}" font-family="Segoe UI,sans-serif" font-size="15" fill="{INK}" opacity=".65">{s}</text>'
    for x, small, name in ((560, False, "full mark"), (900, True, "small cut (32 px and below)")):
        out += label(x, 312, name)
        for sz, y in ((128, 330), (64, 478), (32, 562), (16, 614)):
            out += f'<g transform="translate({x} {y})">{icon(sz, small)}</g>' + label(x + sz + 12, y + sz / 2 + 5, f"{sz} px")
    save(HERE, "r7-board.svg", svg(1260, 800, out, "mitda logo round 7"))

if __name__ == "__main__":
    full, small = mark(), mark(True)
    print("anchors: hand", len(full[0].cmds) - 2, "| lines to hand %.1f" % clearance(full[1], full[0]))
    board()
    for name, ink, blue in (("mitda-wordmark.svg", INK, BLUE), ("mitda-wordmark-dark.svg", FLAM, BLUE_DARK)):
        body, w, h = wordmark(ink, blue); save(FINAL, name, svg(w, h, body))
    for name, pens, blue in (("mitda-symbol.svg", full, BLUE), ("mitda-symbol-dark.svg", full, BLUE_DARK),
                             ("mitda-symbol-small.svg", small, BLUE)):
        save(FINAL, name, svg(512, 512, fills(in_tile(pens, 512, .9), blue), "mitda symbol"))
    save(FINAL, "mitda-icon.svg", svg(1024, 1024, icon(1024, radius=0), "mitda app icon"))        # full bleed: the OS rounds it
    save(FINAL, "mitda-icon-small.svg", svg(64, 64, icon(64, True, radius=0), "mitda icon, small sizes"))
