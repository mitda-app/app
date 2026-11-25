# Round 6 for mitda: the waving hand, drawn in Unbounded's shape language.
# Each hand is ONE hand-written outline: circular arcs for the fingers, cubics for the palm, no boolean ops.
# Run: python build6.py   (no dependencies; writes the SVGs next to this file)
# Frame while drawing: y UP (like the font), pinky base at the origin. The outline is fitted and flipped at the end.
import json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from build5 import Pen, add, sub, mul, lerp, norm, ang, unit      # Pen: absolute-point path with arc()

INK, BLUE, BLUE_DARK, FLAM, PAPER = "#2A0A1E", "#004AFD", "#3A67FF", "#FAC7E1", "#F6F5F1"
G = json.load(open(os.path.join(HERE, "..", "glyphs.json")))
I_STEM, I_AXIS, I_GAP_Y = "M52 584 167 560 281 584V0H52Z", 166.5, 622   # the i without its dot; dot bottom = 622
DOT_AREA = 45400                                                     # ink of the font's own i-dot (font units²)
DENT = 24 / 229            # depth of the V dent in the top of the i, per stem width
SLASH = 280 / 804          # run per rise of Unbounded's own "/"

def rot(v, deg):
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg)); return (v[0] * c - v[1] * s, v[0] * s + v[1] * c)

def cut(pen, lc, rc, up, tip):
    """End of a stem from corner lc to corner rc; up points out of the stem."""
    w = math.hypot(*sub(rc, lc)); out = norm(sub(rc, lc))
    if tip == "dent": pen.L(sub(lerp(lc, rc, .5), mul(up, w * DENT))); pen.L(rc)   # top of the Unbounded i
    elif tip == "flat": pen.L(rc)
    else:                                                                         # round: half an i-dot
        h, k = w * tip, .58; top = add(lerp(lc, rc, .5), mul(up, h))
        pen.C(add(lc, mul(up, h * k)), sub(top, mul(out, w / 2 * k)), top)
        pen.C(add(top, mul(out, w / 2 * k)), add(rc, mul(up, h * k)), rc)

def stem(pen, base, u, r, w, sweep, tip, down=0.0):
    """One finger: a constant-width stem bent on a circle (centre to its left), drawn up the left edge,
    across the tip and back down the right edge. u = unit vector across the base, r = radius of the left edge.
    Ends at the right end of the base (the crotch), or `down` degrees below it."""
    o, a = sub(base, mul(u, r)), ang(u)
    pen.arc(o, r, a, a + sweep)
    out = rot(u, sweep)
    cut(pen, add(o, mul(out, r)), add(o, mul(out, r + w)), rot(out, 90), tip)
    pen.arc(o, r + w, a + sweep, a - down)

def hand(w, r0, splay, lengths, tip, drop, thumb, heel, pull, tilt=0):
    """Palm = a fat bowl; fingers = bent stems that leave it at sharp notches; the thumb is a lobe of the bowl.
    lengths: finger lengths, pinky first. drop: how far (deg) the thumb crotch sits below the index base.
    thumb: (heading deg, reach, width, bend deg). heel: lowest point of the palm. pull: handles of the bowl,
    as fractions of its width/height (pinky side: at heel, at pinky; thumb side: at thumb, at heel)."""
    pen = Pen(); u = (1.0, 0.0); p0 = (0.0, 0.0); r = r0
    pen.M(heel)
    pen.C((heel[0] * (1 - pull[0]), heel[1]), (0, heel[1] * pull[1]), p0)       # bowl, up to the pinky
    for i, ln in enumerate(lengths):
        stem(pen, pen.cur, u, r, w, math.degrees(ln / (r + w / 2)), tip, drop if i == len(lengths) - 1 else 0)
        u = rot(u, -splay); r += w                      # next finger: same curvature on the facing edges
    heading, reach, tw, bend = thumb
    t0, d0, d1 = pen.cur, unit(heading - bend), unit(heading + bend)
    lc = add(t0, mul(unit(heading), reach)); rc = add(lc, mul(rot(d1, -90), tw))
    pen.C(add(t0, mul(d0, reach / 3)), sub(lc, mul(d1, reach / 3)), lc)
    cut(pen, lc, rc, d1, tip)
    pen.C(sub(rc, mul(d1, pull[2] * (rc[1] - heel[1]))), (heel[0] + pull[3] * (rc[0] - heel[0]), heel[1]), heel)
    pen.Z(); return pen.transformed(lambda p: rot(p, tilt))

def slashes(at, h1, h2, t, gap, run=SLASH, tilt=0):
    """Two motion lines: small Unbounded slashes (flat cuts, sharp corners). at = foot of the first one."""
    pen = Pen()
    for x, y, h in ((at[0], at[1], h1), (at[0] + t + gap, at[1] + (h1 - h2) * .12, h2)):
        pen.M((x, y)); pen.L((x + h * run, y + h)); pen.L((x + h * run + t, y + h)); pen.L((x + t, y)); pen.Z()
    return pen.transformed(lambda p: rot(p, tilt))

# ------------------------------------------------------------------ the three variants
def variant(key):
    if key == "a":      # Stiele: four fingers, each one a small i-stem
        h = hand(w=70, r0=140, splay=4, lengths=[92, 124, 134, 112], tip="dent", drop=14,
                 thumb=(32, 84, 78, 8), heel=(160, -236), pull=(.62, .62, .7, .7), tilt=8)
        m = slashes((330, -262), 100, 66, 30, 24)
    elif key == "b":    # Drei: three fat fingers with i-dot tips
        h = hand(w=94, r0=150, splay=5.5, lengths=[84, 116, 98], tip=.42, drop=14,
                 thumb=(32, 70, 90, 8), heel=(160, -236), pull=(.62, .62, .7, .7), tilt=8)
        m = slashes((330, -262), 100, 66, 30, 24)
    else:
        h = hand(w=70, r0=140, splay=4, lengths=[92, 124, 134, 112], tip="flat", drop=14,
                 thumb=(32, 84, 78, 8), heel=(160, -236), pull=(.62, .62, .7, .7), tilt=8)
        m = slashes((330, -262), 100, 66, 30, 24)
    return h, m

# ------------------------------------------------------------------ measuring and fitting
def flat(pen, steps=24):
    """Outline as polygons (one per subpath), for area, centroid and bounds."""
    polys, cur = [], None
    for k, pts in pen.cmds:
        if k == "M": polys.append([pts[0]]); cur = pts[0]
        elif k == "L": polys[-1].append(pts[0]); cur = pts[0]
        elif k == "C":
            a, b, c = pts
            for i in range(1, steps + 1):
                t = i / steps; s = 1 - t
                polys[-1].append((s**3 * cur[0] + 3 * s * s * t * a[0] + 3 * s * t * t * b[0] + t**3 * c[0],
                                  s**3 * cur[1] + 3 * s * s * t * a[1] + 3 * s * t * t * b[1] + t**3 * c[1]))
            cur = c
    return polys

def measure(*pens):
    A = cx = cy = 0; xs, ys = [], []
    for pen in pens:
        for poly in flat(pen):
            a = x = y = 0
            for (x0, y0), (x1, y1) in zip(poly, poly[1:] + poly[:1]):
                c = x0 * y1 - x1 * y0; a += c; x += (x0 + x1) * c; y += (y0 + y1) * c
            s = 1 if a > 0 else -1; A += abs(a) / 2; cx += s * x / 6; cy += s * y / 6
            xs += [p[0] for p in poly]; ys += [p[1] for p in poly]
    return dict(area=A, cx=cx / A, cy=cy / A, x0=min(xs), x1=max(xs), y0=min(ys), y1=max(ys))

def placed(key, f):
    h, m = variant(key); return h.transformed(f), m.transformed(f)

def in_word(key, weight):
    """Hand in font units over the i: ink = weight x the dot, centre of mass on the stem axis,
    lowest point where the font's dot ends."""
    h, m = variant(key); s = math.sqrt(weight * DOT_AREA / measure(h, m)["area"])
    mh, mb = measure(h), measure(h, m)
    return placed(key, lambda p: ((p[0] - mh["cx"]) * s + I_AXIS, (p[1] - mb["y0"]) * s + I_GAP_Y))

def in_tile(key, size=512, fill=.60):
    """Hand in a size x size tile (y down), bounding box = fill x tile, centred between box and centre of mass."""
    h, m = variant(key); b = measure(h, m); s = size * fill / max(b["x1"] - b["x0"], b["y1"] - b["y0"])
    cx, cy = (b["cx"] + (b["x0"] + b["x1"]) / 2) / 2, (b["cy"] + (b["y0"] + b["y1"]) / 2) / 2
    return placed(key, lambda p: ((p[0] - cx) * s + size / 2, size / 2 - (p[1] - cy) * s))

# ------------------------------------------------------------------ files
def svg(w, h, body, title="mitda"):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" '
            f'aria-labelledby="title"><title id="title">{title}</title>{body}</svg>')

def save(name, s): open(os.path.join(HERE, name), "w", encoding="utf-8").write(s)

def both(pair, fill): return f'<path fill="{fill}" d="{pair[0].d()}"/><path fill="{fill}" d="{pair[1].d()}"/>'

def icon(key, size=512, blue=BLUE, bg=FLAM, radius=.225):
    return f'<rect width="{size}" height="{size}" rx="{size * radius}" fill="{bg}"/>' + both(in_tile(key, size), blue)

KERN = {"td": -13, "da": -4}
def wordmark(key, weight=1.25, ink=INK, blue=BLUE):
    """Font units, y up; returns (svg body, x0, y0, width, height) with the flip applied."""
    x, out = 0, ""
    for i, c in enumerate("mitda"):
        d = I_STEM if c == "i" else G[c]["d"]
        out += f'<path fill="{ink}" transform="translate({x} 0)" d="{d}"/>'
        if c == "i":
            hx = x; out += f'<g transform="translate({x} 0)">{both(in_word(key, weight), blue)}</g>'
        x += G[c]["adv"] + KERN.get("mitda"[i:i + 2], 0)
    hm = in_word(key, weight); top = measure(*hm)["y1"]
    return f'<g transform="translate(0 {top:.1f}) scale(1 -1)">{out}</g>', 25, 0, x - 25 - 38, top + 17

if __name__ == "__main__":
    for key in "abc":
        save(f"r6-{key}-icon.svg", svg(512, 512, icon(key)))
        body, x0, y0, w, h = wordmark(key)
        save(f"r6-{key}-wordmark.svg", f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0} {y0} {w:.0f} {h:.0f}" '
             f'role="img" aria-labelledby="title"><title id="title">mitda</title>{body}</svg>')
        hm = in_word(key, 1.25); b = measure(*hm)
        print(key, "anchors", len(hm[0].cmds) - 2, "word box %.0f x %.0f" % (b["x1"] - b["x0"], b["y1"] - b["y0"]))
