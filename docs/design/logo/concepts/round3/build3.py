# Round 3 concepts for mitda. Run: python build3.py  (reads glyphs.json = Unbounded ExtraBold outlines)
# Exploration files: masks and strokes are still live, they get baked into paths for the chosen direction.
import json, os
here = os.path.dirname(os.path.abspath(__file__))
g = json.load(open(os.path.join(here, "glyphs.json")))
INK, BLUE, FLAM = "#2A0A1E", "#004AFD", "#FAC7E1"
split = lambda d: ["M" + s for s in d.split("M") if s.strip()]
I_STEM = split(g["i"]["d"])[0]
M_STEM, M_HUMP1, M_HUMP2 = split(g["m"]["d"])
M = g["m"]["d"]

def svg(w, h, body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" '
            f'aria-labelledby="title"><title id="title">mitda</title>{body}</svg>')
def save(name, s): open(os.path.join(here, name), "w", encoding="utf-8").write(s)

def word(m_body, i_top=None):
    """mitda in font units (y up). m_body replaces the m, i_top replaces the i-dot (drawn at the i origin)."""
    parts, x = [m_body], g["m"]["adv"]
    dot = i_top if i_top is not None else f'<circle fill="{INK}" cx="167" cy="742" r="118"/>'
    parts.append(f'<g transform="translate({x})"><path fill="{INK}" d="{I_STEM}"/>{dot}</g>'); x += g["i"]["adv"]
    for ch in "tda":
        parts.append(f'<path fill="{INK}" transform="translate({x})" d="{g[ch]["d"]}"/>'); x += g[ch]["adv"]
    return "".join(parts), x

def card(name, units_body, w_units, s=0.2, H=256, base=196, pad=60):
    W = round(w_units * s + 2 * pad)
    save(name, svg(W, H, f'<rect width="{W}" height="{H}" rx="40" fill="{FLAM}"/>'
                         f'<g transform="translate({pad} {base}) scale({s} -{s})">{units_body}</g>'))

def symbol(name, units_body, s, dx, dy):   # one glyph-sized drawing centred on a 256 canvas
    save(name, svg(256, 256, f'<g transform="translate({dx} {dy}) scale({s} -{s})">{units_body}</g>'))

# ---------- B: the m face, drawn on the real Unbounded m so it sits inside the wordmark ----------
E1, E2, EY = 440, 885, 497          # eye centres on the two humps
def face(v, uid):
    hole = lambda cx, cy, r: f'<circle cx="{cx}" cy="{cy}" r="{r}"/>'
    line = lambda d, w: f'<path d="{d}" fill="none" stroke="#000" stroke-width="{w}" stroke-linecap="round"/>'
    smile = lambda cx, cy, half, depth, w=36: line(f"M{cx-half} {cy} Q{cx} {cy-depth} {cx+half} {cy}", w)
    pupil = lambda cx, cy, r, c=INK: f'<circle fill="{c}" cx="{cx}" cy="{cy}" r="{r}"/>'
    holes, over = "", ""
    if v == 1:    # googly eyes on the humps, smile on the middle stem
        holes = hole(E1, EY, 60) + hole(E2, EY, 60) + smile(622, 265, 62, 60)
        over = pupil(E1 + 20, EY - 8, 30) + pupil(E2 + 20, EY - 8, 30)
    elif v == 2:  # plain dot eyes, the calmest one
        holes = hole(E1, EY, 38) + hole(E2, EY, 38) + smile(622, 265, 62, 60)
    elif v == 3:  # tiny face tucked into the middle stem
        holes = hole(570, 455, 30) + hole(676, 455, 30) + smile(622, 365, 50, 50, 28)
    elif v == 4:  # the counters are the eyes, pupils look over at "itda"
        over = pupil(425, 290, 62) + pupil(870, 290, 62)
    elif v == 5:  # googly eyes with blue pupils
        holes = hole(E1, EY, 60) + hole(E2, EY, 60) + smile(622, 265, 62, 60)
        over = pupil(E1 + 20, EY - 8, 32, BLUE) + pupil(E2 + 20, EY - 8, 32, BLUE)
    elif v == 6:  # wink and a smirk
        holes = (hole(E1, EY, 38) + line(f"M{E2-46} {EY-14} Q{E2} {EY+50} {E2+46} {EY-14}", 30)
                 + line("M572 285 Q640 205 690 290", 30))
    return (f'<mask id="{uid}" maskUnits="userSpaceOnUse" x="-100" y="-100" width="1500" height="900">'
            f'<rect x="-100" y="-100" width="1500" height="900" fill="#fff"/>{holes}</mask>'
            f'<g mask="url(#{uid})"><path fill="{INK}" d="{M}"/></g>{over}')

names = ["1 · Kulleraugen", "2 · Punktaugen", "3 · Kleines Gesicht", "4 · Bögen als Augen", "5 · Blauer Blick", "6 · Zwinkern"]
cells = ""
for i in range(6):
    body, w = word(face(i + 1, f"g{i}"))
    cx, cy = 40 + (i % 2) * 900, 40 + (i // 2) * 330
    cells += (f'<g transform="translate({cx} {cy})"><rect width="860" height="290" rx="36" fill="{FLAM}"/>'
              f'<g transform="translate(290 190) scale(0.132 -0.132)">{body}</g>'
              f'<g transform="translate(40 196) scale(0.175 -0.175)">{face(i + 1, f"s{i}")}</g>'
              f'<text x="50" y="262" font-family="system-ui,Segoe UI,sans-serif" font-size="22" font-weight="600" fill="{INK}" opacity=".7">{names[i]}</text></g>')
save("r3-b-variants.svg", svg(1840, 1050, f'<rect width="1840" height="1050" fill="#F6F5F1"/>{cells}'))
for i in range(6):
    symbol(f"r3-b{i+1}-symbol.svg", face(i + 1, "m"), 0.2, 128 - 603 * 0.2, 128 + 295 * 0.2)

# ---------- A: two friends, rebuilt from the Unbounded m (no overlap gaps, no tilted feet) ----------
head = lambda cx, cy, c: f'<ellipse fill="{c}" cx="{cx}" cy="{cy}" rx="126" ry="108"/>'   # i-dot proportions of the font
# A1: the right hump is the blue friend, hopping in a little and leaning on the ink one
a1 = (f'<path fill="{INK}" d="{M_STEM}{M_HUMP1}"/>{head(475, 742, INK)}'
      f'<g transform="translate(0 80)"><path fill="{BLUE}" d="{M_HUMP2}"/>{head(880, 742, BLUE)}</g>')
# A2: calmer - same m, nobody hops, the blue friend is simply the second half
a2 = (f'<path fill="{INK}" d="{M_STEM}{M_HUMP1}"/>{head(455, 742, INK)}'
      f'<path fill="{BLUE}" d="{M_HUMP2}"/>{head(905, 742, BLUE)}')
for n, a in (("a1", a1), ("a2", a2)):
    symbol(f"r3-{n}-symbol.svg", a, 0.195, 128 - 603 * 0.195, 128 + 440 * 0.195)
    body, w = word(a); card(f"r3-{n}-lockup.svg", body, w, H=280, base=220)

# ---------- W: the wave. The i-dot is a waving hand, and the hand alone is the symbol ----------
def hand(c=BLUE):  # 256 box, chunky hand: palm + four fingers + thumb, tilted, one motion arc
    f = lambda x, tip: f'<path d="M{x} 150V{tip}" stroke-width="28"/>'
    return (f'<g transform="rotate(-14 128 150)" fill="{c}" stroke="{c}" stroke-linecap="round" stroke-linejoin="round">'
            f'<rect x="66" y="118" width="127" height="104" rx="46" stroke="none"/>'
            f'{f(80, 76)}{f(113, 52)}{f(146, 56)}{f(179, 84)}'
            f'<path d="M84 186L44 142" stroke-width="32"/></g>'
            f'<path d="M206 58A70 70 0 0 1 232 110" fill="none" stroke="{c}" stroke-width="14" stroke-linecap="round"/>')
save("r3-w-symbol.svg", svg(256, 256, hand()))
k = 2.5
hand_dot = f'<g transform="translate({167 - 122 * k:.0f} {600 + 228 * k:.0f}) scale({k} -{k})">{hand()}</g>'
body, w = word(f'<path fill="{INK}" d="{M}"/>', hand_dot)
card("r3-w-lockup.svg", body, w, H=340, base=285)
save("r3-w-icon.svg", svg(256, 256, f'<rect width="256" height="256" rx="58" fill="{FLAM}"/>'
                                    f'<g transform="translate(26 22) scale(.8)">{hand()}</g>'))
