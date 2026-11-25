# Round 5 for mitda: the waving hand as ONE hand-written outline (cubic curves + arcs, no boolean ops).
# Run: python build5.py   (no dependencies)
# Frame while drawing: SVG units, y down, hand upright. The finished outline is tilted and fitted at the end.
import math, os
here = os.path.dirname(os.path.abspath(__file__))
INK, BLUE, BLUE_DARK, FLAM, PAPER, WHITE = "#2A0A1E", "#004AFD", "#3A67FF", "#FAC7E1", "#F6F5F1", "#FFFFFF"

# ------------------------------------------------------------------ vector helpers
def add(a, b): return (a[0] + b[0], a[1] + b[1])
def sub(a, b): return (a[0] - b[0], a[1] - b[1])
def mul(a, k): return (a[0] * k, a[1] * k)
def lerp(a, b, k): return (a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)
def norm(a): l = math.hypot(*a); return (a[0] / l, a[1] / l)
def left_n(t): return (t[1], -t[0])                 # left of the travel direction (y down)
def ang(v): return math.degrees(math.atan2(v[1], v[0]))
def unit(deg): return (math.cos(math.radians(deg)), math.sin(math.radians(deg)))

class Pen:
    """Path in absolute points, so the whole outline can be rotated and scaled exactly."""
    def __init__(self): self.cmds, self.cur = [], None
    def M(self, p): self.cmds.append(("M", [p])); self.cur = p
    def L(self, p): self.cmds.append(("L", [p])); self.cur = p
    def C(self, a, b, p): self.cmds.append(("C", [a, b, p])); self.cur = p
    def Z(self): self.cmds.append(("Z", []))
    def arc(self, c, r, a0, a1):
        """Circular arc around c from angle a0 to a1 (deg; increasing = clockwise on screen), as cubics."""
        n = max(1, math.ceil(abs(a1 - a0) / 90 - 1e-9)); da = (a1 - a0) / n
        for i in range(n):
            s, e = math.radians(a0 + i * da), math.radians(a0 + (i + 1) * da)
            k = 4 / 3 * math.tan((e - s) / 4) * r
            p0 = (c[0] + r * math.cos(s), c[1] + r * math.sin(s)); p3 = (c[0] + r * math.cos(e), c[1] + r * math.sin(e))
            self.C((p0[0] - k * math.sin(s), p0[1] + k * math.cos(s)), (p3[0] + k * math.sin(e), p3[1] - k * math.cos(e)), p3)
    def fillet(self, corner, d_out, r):
        """From the current point, run towards `corner`, round it with radius r, leave along d_out."""
        d_in = norm(sub(corner, self.cur)); turn = math.radians(ang(d_out) - ang(d_in))
        turn = (turn + math.pi) % (2 * math.pi) - math.pi
        t = r * math.tan(abs(turn) / 2); k = 4 / 3 * math.tan(abs(turn) / 4) * r
        p, q = sub(corner, mul(d_in, t)), add(corner, mul(d_out, t))
        self.L(p); self.C(add(p, mul(d_in, k)), sub(q, mul(d_out, k)), q)
    def points(self): return [p for _, pts in self.cmds for p in pts]
    def transformed(self, f):
        out = Pen(); out.cmds = [(k, [f(p) for p in pts]) for k, pts in self.cmds]; return out
    def d(self):
        f = lambda v: ("%.2f" % v).rstrip("0").rstrip(".")
        return "".join(k + " ".join(f"{f(p[0])} {f(p[1])}" for p in pts) for k, pts in self.cmds)

# ------------------------------------------------------------------ the hand
W, GAP, Y = 31, 9, 112                              # finger width, gap between fingers, crotch line
XS = [86 + i * (W + GAP) for i in range(4)]         # finger centres: index .. pinky
FINGERS = [((XS[0] - 7, 40), .32), ((XS[1] - 1, 24), .28), ((XS[2] + 5, 32), .26), ((XS[3] + 11, 58), .24)]

def finger(base, tip, lean, pull=0.0):
    """Centre line: leaves the palm straight up, arrives at the tip leaning left (it trails the swing).
    Returns left side (upwards), right side (downwards) and the tip direction. pull shortens the tip."""
    h = base[1] - tip[1]; t = norm((-lean, -1)); tip = sub(tip, mul(t, pull))
    p1, p2 = (base[0], base[1] - h * .45), sub(tip, mul(t, h * .38))
    n0, n3, r = (-1, 0), left_n(t), W / 2
    L = [add(base, mul(n0, r)), add(p1, mul(n0, r)), add(p2, mul(n3, r)), add(tip, mul(n3, r))]
    R = [sub(tip, mul(n3, r)), sub(p2, mul(n3, r)), sub(p1, mul(n0, r)), sub(base, mul(n0, r))]
    return L, R, t

def cap(pen, a, b, t, w, style):
    """Fingertip from corner a (left) to corner b (right); t points out of the finger."""
    if style == "round":
        pen.arc(lerp(a, b, .5), w / 2, ang(t) - 90, ang(t) + 90); return
    # "dent": the flat top of the Unbounded i, with its shallow V carved in; corners rounded
    rc, s = w * .3, norm(sub(b, a))
    pen.arc(add(a, mul(s, rc)), rc, ang(mul(s, -1)), ang(mul(s, -1)) + 90)
    top = add(a, mul(t, rc))
    pen.L(sub(add(top, mul(s, w / 2)), mul(t, w * .13)))
    pen.L(add(sub(add(top, mul(s, w)), mul(s, rc)), (0, 0)))
    pen.arc(sub(b, mul(s, rc)), rc, ang(t), ang(t) + 90)

def hand(style="round", kink=False):
    pull = W * .3 if style == "dent" else 0
    pen = Pen()
    # palm heel, then the lower side of the thumb, all one smooth sweep
    tip_c, tr = (24, 128), 17                       # thumb tip centre and radius
    u = norm((-.6, -.8))                            # thumb points up and to the left
    if style == "dent": tip_c = sub(tip_c, mul(u, tr * .6))
    n = left_n(u)
    lo, hi = add(tip_c, mul(n, tr)), sub(tip_c, mul(n, tr))
    heel = (146, 230)
    pen.M(heel)
    pen.C((104, 230), (60, 214), sub(lo, mul(u, 56)))
    pen.C(add(sub(lo, mul(u, 56)), mul(u, 22)), sub(lo, mul(u, 16)), lo)
    cap(pen, lo, hi, u, 2 * tr, style)
    # upper side of the thumb runs straight into the valley, then a round crotch up into the index
    L0 = finger((XS[0], Y), *FINGERS[0], pull=pull)[0][0]
    corner_y = hi[1] + (L0[0] - hi[0]) * (-u[1] / -u[0]) * -1
    pen.fillet((L0[0], corner_y), (0, -1), 9)
    pen.L(L0)
    for i, (tip, lean) in enumerate(FINGERS):
        L, R, t = finger((XS[i], Y), tip, lean, pull)
        pen.C(*L[1:]); cap(pen, L[3], R[0], t, W, style); pen.C(*R[1:])
        if i < 3: pen.arc((XS[i] + W / 2 + GAP / 2, Y), GAP / 2, 180, 0)
    # palm: right edge down to the heel. "kink" borrows the angular stem of the Unbounded d/a.
    pr = (XS[3] + W / 2, Y)
    if kink:
        pen.L((pr[0] + 3, 158)); pen.L((pr[0] - 2, 182))
        pen.C((pr[0] - 6, 210), (176, 230), heel)
    else:
        pen.C((pr[0], 160), (pr[0] - 6, 230), heel)
    pen.Z()
    return pen

def motion(center, r1, w=14):
    """Two short arcs around the palm, lower right (the sketch's '/' strokes), round ends."""
    pen = Pen()
    for r, a0, a1 in ((r1, 14, 44), (r1 + 26, 22, 40)):
        o, i = r + w / 2, r - w / 2
        pen.M(add(center, mul(unit(a0), o))); pen.arc(center, o, a0, a1)
        pen.arc(add(center, mul(unit(a1), r)), w / 2, a1, a1 + 180)
        pen.arc(center, i, a1, a0)
        pen.arc(add(center, mul(unit(a0), r)), w / 2, a0 + 180, a0 + 360)
        pen.Z()
    return pen

TILT, PIVOT = 12, (128, 170)
def rotate(p, deg=TILT, c=PIVOT):
    co, si = math.cos(math.radians(deg)), math.sin(math.radians(deg)); x, y = p[0] - c[0], p[1] - c[1]
    return (x * co - y * si + c[0], x * si + y * co + c[1])

def mark(style="round", kink=False, size=256, margin=26):
    """Hand + motion lines, tilted and fitted into a size x size box. Returns (hand d, motion d)."""
    h = hand(style, kink).transformed(rotate)
    m = motion((134, 156), 92).transformed(rotate)
    pts = h.points() + m.points()
    x0, x1 = min(p[0] for p in pts), max(p[0] for p in pts); y0, y1 = min(p[1] for p in pts), max(p[1] for p in pts)
    s = (size - 2 * margin) / max(x1 - x0, y1 - y0)
    f = lambda p: ((p[0] - (x0 + x1) / 2) * s + size / 2, (p[1] - (y0 + y1) / 2) * s + size / 2)
    return h.transformed(f).d(), m.transformed(f).d()

# ------------------------------------------------------------------ preview
def svg(w, h, body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" '
            f'aria-labelledby="title"><title id="title">mitda</title>{body}</svg>')
def save(name, s): open(os.path.join(here, name), "w", encoding="utf-8").write(s)
def paths(style, kink=False, fill=BLUE):
    hd, md = mark(style, kink); return f'<path fill="{fill}" d="{hd}"/><path fill="{fill}" d="{md}"/>'

if __name__ == "__main__":
    styles = [("round", False, "rund"), ("dent", False, "i-Kerbe"), ("dent", True, "i-Kerbe + d-Knick")]
    cells = ""
    for i, (st, kk, name) in enumerate(styles):
        p = paths(st, kk)
        tile = lambda x, y, sz: (f'<g transform="translate({x} {y})"><rect width="{sz}" height="{sz}" rx="{sz * .225}" fill="{FLAM}"/>'
                                 f'<g transform="scale({sz / 256})">{p}</g></g>')
        cells += (f'<g transform="translate({20 + i * 400} 20)">{tile(0, 0, 380)}{tile(0, 400, 64)}{tile(84, 416, 32)}{tile(136, 424, 16)}'
                  f'<text x="170" y="440" font-family="Segoe UI,sans-serif" font-size="20" fill="{INK}">{name}</text></g>')
    save("r5-try.svg", svg(1220, 490, f'<rect width="1220" height="490" fill="{PAPER}"/>{cells}'))
