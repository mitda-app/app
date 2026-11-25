# Round 4 for mitda: the m face and the waving hand, drawn as real outlines (no masks, no live strokes).
# Run:  PYLIB=<folder with fonttools + skia-pathops> python build4.py
# Reads glyphs.json (Unbounded ExtraBold outlines). Geometry is in font units, y up, until it is placed.
import json, math, os
from geo import *
here = os.path.dirname(os.path.abspath(__file__))
g = json.load(open(os.path.join(here, "glyphs.json")))
INK, BLUE, BLUE_DARK, FLAM, WHITE, PAPER = "#2A0A1E", "#004AFD", "#3A67FF", "#FAC7E1", "#FFFFFF", "#F6F5F1"
FONT = 'font-family="system-ui,Segoe UI,sans-serif"'
ADV = {c: g[c]["adv"] for c in "mitda"}

# ---------------------------------------------------------------- the m face
M = U(from_d(g["m"]["d"]))
L, R, C, EY = 400.5, 844.5, 622.5, 492          # arch centres, middle-stem centre, eye line
SMILE = curve(f"M{C-58} 400Q{C} 332 {C+58} 400", 40)
shut_up = lambda cx: curve(f"M{cx-42} 474Q{cx} 536 {cx+42} 474", 34)     # happy closed eye
shut_down = lambda cx: curve(f"M{cx-42} 502Q{cx} 448 {cx+42} 502", 34)   # sleeping eye

def face(mood):
    if mood == "dots":   return D(M, ellipse(L, EY, 46), ellipse(R, EY, 46), SMILE)
    if mood == "googly": return U(D(M, ellipse(L, EY, 60), ellipse(R, EY, 60), SMILE),
                                  ellipse(L + 19, EY + 13, 31), ellipse(R + 19, EY + 13, 31))
    if mood == "wink":   return D(M, ellipse(L, EY, 46), shut_up(R), SMILE)
    if mood == "sleepy": return D(M, shut_down(L), shut_down(R), ellipse(C, 396, 24))
FACES = {m: to_d(face(m)) for m in ("dots", "googly", "wink", "sleepy")}

# ---------------------------------------------------------------- the waving hand (palm centre at the origin)
def polar(c, ang, dist):
    a = math.radians(ang); return (c[0] + dist * math.sin(a), c[1] + dist * math.cos(a))

def finger(base, ang, length, w, bend=0):       # fat capsule; bend moves the tip sideways along a smooth curve
    tip = polar(base, ang, length)
    mid = polar(base, ang, length * 0.55); px, py = math.cos(math.radians(ang)), -math.sin(math.radians(ang))
    return curve(f"M{base[0]:.1f} {base[1]:.1f}Q{mid[0]:.1f} {mid[1]:.1f} {tip[0] + px * bend:.1f} {tip[1] + py * bend:.1f}", w)

def squircle(hw, hh, r):
    return grow(from_d(f"M{-(hw-r)} {-(hh-r)}H{hw-r}V{hh-r}H{-(hw-r)}Z"), r)

def hand(palm, fingers, thumb, web, marks_r, tilt=12):
    body = soften(U(palm, *[finger(*f) for f in fingers], curve(*thumb)), web)   # web = rounded skin between fingers
    arcs = [line([polar((0, 0), s + (e - s) * i / 12, r) for i in range(13)], 24)
            for r, (s, e) in ((marks_r, (62, 90)), (marks_r + 44, (67, 84)))]
    return xf(body, rot=-tilt), xf(U(*arcs), rot=-tilt)

HANDS = {
    "swing": hand(squircle(124, 108, 84), [((-93, 80), -22, 112, 56, 18), ((-31, 84), -7, 132, 56, 20),
                                           ((31, 84), 7, 124, 56, 20), ((93, 80), 22, 96, 56, 18)],
                  ("M-82 -36Q-152 -30 -180 50", 62), 10, 180),
    "three": hand(squircle(110, 105, 80), [((-74, 78), -20, 122, 64, 18), ((0, 82), 0, 142, 64, 20), ((74, 78), 22, 108, 64, 18)],
                  ("M-74 -34Q-144 -28 -172 50", 62), 11, 170),
    "spread": hand(squircle(124, 108, 84), [((-93, 80), -20, 112, 56, -22), ((-31, 84), -6, 132, 56, -8),
                                            ((31, 84), 6, 124, 56, 10), ((93, 80), 20, 96, 56, 22)],
                   ("M-82 -36Q-152 -30 -184 48", 62), 10, 180),
}
def hand_shape(kind, with_marks=True):
    body, arcs = HANDS[kind]; return U(body, arcs) if with_marks else body

def hand_on_i(kind):                             # sits where the i-dot was: same gap above the stem as the font's dot
    body, _ = HANDS[kind]; y0 = bounds(body)[1]
    return to_d(xf(hand_shape(kind), dx=167, dy=624 - y0))

I_STEM = "M" + [s for s in g["i"]["d"].split("M") if s.strip()][0]
I_DOT = to_d(ellipse(167, 742, 118))

# ---------------------------------------------------------------- composing
def word(m_d=None, hand_d=None, ink=INK, accent=BLUE):
    """The wordmark in font units (y up). Returns (svg body, width)."""
    m_d = m_d or g["m"]["d"]; x = ADV["m"]
    parts = [f'<path fill="{ink}" d="{m_d}"/>', f'<path fill="{ink}" transform="translate({x})" d="{I_STEM}"/>',
             f'<path fill="{accent if hand_d else ink}" transform="translate({x})" d="{hand_d or I_DOT}"/>']
    x += ADV["i"]
    for ch in "tda":
        parts.append(f'<path fill="{ink}" transform="translate({x})" d="{g[ch]["d"]}"/>'); x += ADV[ch]
    return "".join(parts), x

def place(body, x, base, s): return f'<g transform="translate({x} {base}) scale({s} -{s})">{body}</g>'
def panel(x, y, w, h, fill, body, rx=36): return f'<g transform="translate({x} {y})"><rect width="{w}" height="{h}" rx="{rx}" fill="{fill}"/>{body}</g>'
def label(x, y, text, size=22, fill=INK, op=.72, weight=600):
    return f'<text x="{x}" y="{y}" {FONT} font-size="{size}" font-weight="{weight}" fill="{fill}" opacity="{op}">{text}</text>'
def svg(w, h, body, bg=None):
    r = f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" '
            f'aria-labelledby="title"><title id="title">mitda</title>{r}{body}</svg>')
def save(name, s): open(os.path.join(here, name), "w", encoding="utf-8").write(s)
def fit(shape, box, cx, cy):                     # y-up shape -> y-down path centred in a box
    x0, y0, x1, y1 = bounds(shape); s = box / max(x1 - x0, y1 - y0)
    return to_d(xf(shape, s, -s, cx - s * (x0 + x1) / 2, cy + s * (y0 + y1) / 2))

# ---------------------------------------------------------------- board 1: the face
def face_cell(x, mood, title, note):
    wm, w = word(FACES[mood])
    return panel(x, 20, 890, 590, FLAM,
                 place(f'<path fill="{INK}" d="{FACES[mood]}"/>', 214, 290, 0.38)
                 + place(wm, (890 - w * 0.2) / 2, 500, 0.2)
                 + label(44, 558, title, 24, op=.9) + label(44 + 12 * len(title) + 24, 558, note, 20, op=.6, weight=400))
moods = "".join(panel(20 + i * 455, 630, 435, 300, FLAM,
                      place(f'<path fill="{INK}" d="{FACES[m]}"/>', 62, 205, 0.27) + label(40, 264, t, 20))
                for i, (m, t) in enumerate([("dots", "wach"), ("googly", "neugierig"), ("wink", "Bist du mitda?"), ("sleepy", "Winterschlaf")]))
save("r4-face-board.svg", svg(1840, 950,
     face_cell(20, "dots", "Punktaugen", "calm, reads as type first") + face_cell(930, "googly", "Kulleraugen", "more character, looks towards the word")
     + moods, PAPER))

# ---------------------------------------------------------------- board 2: the hand
def hand_cell(i, kind, title, note):
    wm = (f'<path fill="{INK}" d="{I_STEM}"/><path fill="{BLUE}" d="{hand_on_i(kind)}"/>')
    small = "".join(f'<path fill="{BLUE}" d="{fit(hand_shape(kind), sz, x, 570)}"/>' for sz, x in ((64, 440), (32, 506), (16, 544)))
    return panel(20 + i * 607, 20, 587, 640, FLAM,
                 f'<path fill="{BLUE}" d="{fit(hand_shape(kind), 360, 293, 230)}"/>'
                 + place(wm, 300, 610, 0.16) + small
                 + label(40, 500, title, 24, op=.9) + label(40, 530, note, 19, op=.6, weight=400))
save("r4-hand-board.svg", svg(1840, 680,
     hand_cell(0, "swing", "Schwung", "four fingers, caught mid-swing")
     + hand_cell(1, "three", "Drei Finger", "boldest, best when tiny")
     + hand_cell(2, "spread", "Gespreizt", "fingers curl outwards"), PAPER))

# ---------------------------------------------------------------- board 3: face + hand together
def logo(face_mood="dots", kind="swing", ink=INK, accent=BLUE): return word(FACES[face_mood], hand_on_i(kind), ink, accent)
wm, w = logo(); wd, _ = logo(ink=FLAM, accent=BLUE_DARK); wg, _ = logo("googly")
def icon(x, body, title):
    small = "".join(f'<g transform="translate({px} {300 + (64 - sz) / 2}) scale({sz / 256})"><rect width="256" height="256" rx="58" fill="{FLAM}"/>{body}</g>'
                    for sz, px in ((64, 0), (32, 84), (16, 132)))
    return f'<g transform="translate({x} 890)"><rect width="256" height="256" rx="58" fill="{FLAM}"/>{body}{small}{label(170, 340, title, 20)}</g>'
mi = (f'<path fill="{INK}" d="{FACES["dots"]}"/><path fill="{INK}" transform="translate({ADV["m"]})" d="{I_STEM}"/>'
      f'<path fill="{BLUE}" transform="translate({ADV["m"]})" d="{hand_on_i("swing")}"/>')
icons = (icon(60, f'<path fill="{BLUE}" d="{fit(hand_shape("swing"), 176, 128, 128)}"/>', "the hand")
         + icon(660, place(f'<path fill="{INK}" d="{FACES["dots"]}"/>', 128 - 603 * 0.17, 128 + 295 * 0.17, 0.17), "the face")
         + icon(1260, place(mi, 12, 192, 0.127), "the m waves"))
save("r4-logo-board.svg", svg(1840, 1290,
     panel(20, 20, 1800, 520, FLAM, place(wm, (1800 - w * 0.36) / 2, 410, 0.36))
     + panel(20, 560, 890, 290, WHITE, place(wg, (890 - w * 0.17) / 2, 215, 0.17) + label(36, 264, "with Kulleraugen, on white", 19))
     + panel(930, 560, 890, 290, INK, place(wd, (890 - w * 0.17) / 2, 215, 0.17) + label(36, 264, "on ink (dark share card)", 19, FLAM))
     + icons, PAPER))

# ---------------------------------------------------------------- loose files for the pieces
for mood in FACES:
    save(f"r4-face-{mood}.svg", svg(256, 256, place(f'<path fill="{INK}" d="{FACES[mood]}"/>', 128 - 603 * 0.2, 128 + 295 * 0.2, 0.2)))
for kind in HANDS:
    save(f"r4-hand-{kind}.svg", svg(256, 256, f'<path fill="{BLUE}" d="{fit(hand_shape(kind), 216, 128, 128)}"/>'))
save("r4-wordmark.svg", svg(round(w * 0.2 + 120), 300, place(wm, 60, 240, 0.2)))
