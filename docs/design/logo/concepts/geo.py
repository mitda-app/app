# Small path-geometry helpers for the logo builds: union, cut-outs, stroke-to-outline, rounded joins.
# Needs: pip install fonttools skia-pathops   (set PYLIB to a --target folder if they are not installed globally)
import math, os, sys
if os.environ.get("PYLIB"): sys.path.insert(0, os.environ["PYLIB"])
from pathops import Path, PathOp, LineCap, LineJoin, op
from fontTools.svgLib.path import parse_path
from fontTools.pens.svgPathPen import SVGPathPen

K = 0.5522847498  # cubic handle length for a quarter circle

def from_d(d):
    p = Path(); parse_path(d, p.getPen()); return p

def to_d(p, nd=1):
    q = Path(); q.addPath(p); q.convertConicsToQuads()
    pen = SVGPathPen(None, ntos=lambda v: ("%.*f" % (nd, v)).rstrip("0").rstrip("."))
    q.draw(pen); return pen.getCommands()

def ellipse(cx, cy, rx, ry=None):
    ry = rx if ry is None else ry
    p = Path(); pen = p.getPen(); kx, ky = rx * K, ry * K
    pen.moveTo((cx + rx, cy))
    pen.curveTo((cx + rx, cy + ky), (cx + kx, cy + ry), (cx, cy + ry))
    pen.curveTo((cx - kx, cy + ry), (cx - rx, cy + ky), (cx - rx, cy))
    pen.curveTo((cx - rx, cy - ky), (cx - kx, cy - ry), (cx, cy - ry))
    pen.curveTo((cx + kx, cy - ry), (cx + rx, cy - ky), (cx + rx, cy))
    pen.closePath(); return p

def stroked(p, w, cap=LineCap.ROUND_CAP):
    q = Path(); q.addPath(p); q.stroke(w, cap, LineJoin.ROUND_JOIN, 4); q.convertConicsToQuads(); return q

def line(pts, w, cap=LineCap.ROUND_CAP):          # polyline stroked to an outline
    p = Path(); pen = p.getPen(); pen.moveTo(pts[0])
    for pt in pts[1:]: pen.lineTo(pt)
    pen.endPath(); return stroked(p, w, cap)

def curve(d, w, cap=LineCap.ROUND_CAP):           # open svg path stroked to an outline
    return stroked(from_d(d), w, cap)

def U(*ps):
    out = ps[0]
    for p in ps[1:]: out = op(out, p, PathOp.UNION)
    return op(out, Path(), PathOp.UNION)          # also resolves self-overlap of a single path

def D(a, *bs):
    for b in bs: a = op(a, b, PathOp.DIFFERENCE)
    return a

def grow(p, r):   return U(p, stroked(p, 2 * r))
def shrink(p, r): return D(p, stroked(p, 2 * r))
def soften(p, r): return shrink(grow(p, r), r)    # fills inner corners with radius r (round "webbing")
def roundoff(p, r): return grow(shrink(p, r), r)  # rounds outer corners with radius r

def xf(p, sx=1, sy=None, dx=0, dy=0, rot=0, about=(0, 0)):
    sy = sx if sy is None else sy
    if rot:
        a = math.radians(rot); c, s = math.cos(a), math.sin(a); ax, ay = about
        p = p.transform(c, s, -s, c, ax - c * ax + s * ay, ay - s * ax - c * ay)
    return p.transform(sx, 0, 0, sy, dx, dy)

def bounds(p): return p.bounds
