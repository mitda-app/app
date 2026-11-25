# Round 2 concepts for mitda. Run: python build2.py  (reads glyphs.json = Unbounded ExtraBold outlines)
# Exploration files: masks/clips/strokes are still live, they get baked into paths for the chosen direction.
import json, os
here = os.path.dirname(os.path.abspath(__file__))
g = json.load(open(os.path.join(here, "glyphs.json")))
INK, BLUE, FLAM, WHITE = "#2A0A1E", "#004AFD", "#FAC7E1", "#FFFFFF"
I_STEM = "M" + [s for s in g["i"]["d"].split("M") if s.strip()][0]

def svg(w, h, body, title="mitda"):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" '
            f'aria-labelledby="title"><title id="title">{title}</title>{body}</svg>')
def save(name, s): open(os.path.join(here, name), "w").write(s)

def wordmark_units(dot=INK):
    x, parts = 0, []
    for ch in "mitda":
        if ch == "i":
            parts.append(f'<path fill="{INK}" transform="translate({x})" d="{I_STEM}"/>'
                         f'<circle fill="{dot}" cx="{x+167}" cy="742" r="118"/>')
        else:
            parts.append(f'<path fill="{INK}" transform="translate({x})" d="{g[ch]["d"]}"/>')
        x += g[ch]["adv"]
    return "".join(parts), x

def lockup(name, symbol_body, dot=INK):
    body, w = wordmark_units(dot); s = 0.2
    W = round(60 + 176 + 44 + w * s + 60)
    save(name, svg(W, 256, f'<rect width="{W}" height="256" rx="40" fill="{FLAM}"/>'
         f'<g transform="translate(60 40) scale(0.6875)">{symbol_body}</g>'
         f'<g transform="translate(280 190) scale({s} -{s})">{body}</g>'))

# one arch figure ("n"), stroke 46, outer r 64.5; drop lowers the counter to make a heavier top
def n_path(x, top, bottom, drop=0):
    cy = top + 64.5
    return (f"M{x} {bottom}V{cy}A64.5 64.5 0 0 1 {x+129} {cy}V{bottom}H{x+83}V{cy+drop}"
            f"A18.5 18.5 0 0 0 {x+46} {cy+drop}V{bottom}Z")
# the m as a single outline (two arches meeting in a crotch)
def m_path(x, top, bottom, drop=0):
    cy = top + 64.5; k = cy - 49.37
    return (f"M{x} {bottom}V{cy}A64.5 64.5 0 0 1 {x+106} {k:.2f}A64.5 64.5 0 0 1 {x+212} {cy}V{bottom}H{x+166}V{cy+drop}"
            f"A18.5 18.5 0 0 0 {x+129} {cy+drop}V{bottom}H{x+83}V{cy+drop}A18.5 18.5 0 0 0 {x+46} {cy+drop}V{bottom}Z")

# ---- A: the latecomer. An ink figure stands, a smaller blue one hops in and leans on its shoulder.
fig = n_path(0, 60, 196) + "M37.5 21a27 27 0 1 0 54 0a27 27 0 1 0 -54 0Z"          # arch + head, local coords, feet at y=196
blue_t = "translate(122 238) rotate(-13) scale(.84) translate(0 -196)"
a = (f'<mask id="k"><rect width="256" height="256" fill="#fff"/>'
     f'<path d="{fig}" transform="{blue_t}" fill="#000" stroke="#000" stroke-width="22" stroke-linejoin="round"/></mask>'
     f'<g mask="url(#k)"><path fill="{INK}" d="{fig}" transform="translate(14 40)"/></g>'
     f'<path fill="{BLUE}" d="{fig}" transform="{blue_t}"/>')
save("r2-a-symbol.svg", svg(256, 256, a)); lockup("r2-a-lockup.svg", a, BLUE)

# ---- B: the m face. Heavy-topped m, eyes and smile are real holes; moods = open / wink / sleepy.
def face(mood):
    eyeL = '<circle cx="86.5" cy="84" r="19"/>'
    eyeR = '<circle cx="169.5" cy="84" r="19"/>'
    arc = lambda cx, up: (f'<path d="M{cx-17} {84+up*5} Q{cx} {84-up*13} {cx+17} {84+up*5}" fill="none" stroke="#000" '
                          f'stroke-width="10" stroke-linecap="round"/>')
    pupil = lambda cx: f'<circle fill="{INK}" cx="{cx+6}" cy="87" r="9.5"/>'
    if mood == "open":   holes, pupils = eyeL + eyeR, pupil(86.5) + pupil(169.5)
    if mood == "wink":   holes, pupils = eyeL + arc(169.5, 1), pupil(86.5)
    if mood == "sleepy": holes, pupils = arc(86.5, -1) + arc(169.5, -1), ""
    mouth = ('<path d="M113 132 Q128 147 143 132" fill="none" stroke="#000" stroke-width="9" stroke-linecap="round"/>'
             if mood != "sleepy" else '<circle cx="128" cy="138" r="7"/>')
    return (f'<mask id="f-{mood}"><rect width="256" height="256" fill="#fff"/>{holes}{mouth}</mask>'
            f'<path fill="{INK}" mask="url(#f-{mood})" d="{m_path(22, 40, 226, 30)}"/>{pupils}')
save("r2-b-symbol.svg", svg(256, 256, face("wink"))); lockup("r2-b-lockup.svg", face("wink"))
moods = "".join(f'<g transform="translate({40 + i*296} 32)">{face(m)}</g>' for i, m in enumerate(["open", "wink", "sleepy"]))
save("r2-b-moods.svg", svg(928, 320, f'<rect width="928" height="320" rx="40" fill="{FLAM}"/>{moods}'))

# ---- C: squeeze in. Every letter is its own sticker; the blue i shoves in between m and t.
def stickers(only="mitda"):
    st = f'stroke="{WHITE}" stroke-width="66" stroke-linejoin="round" paint-order="stroke"'
    def letter(ch, x, y, rot, fill, scale=1):
        b = g[ch]["bounds"]; cx, cy = (b[0]+b[2])/2, (b[1]+b[3])/2
        inner = (f'<path d="{I_STEM}"/><circle cx="167" cy="742" r="118"/>' if ch == "i" else f'<path d="{g[ch]["d"]}"/>')
        return (f'<g fill="{fill}" {st} transform="translate({x} {y}) rotate({rot} {cx:.0f} {cy:.0f}) scale({scale})">{inner}</g>')
    # (letter, x, y lift, rotation) - y is up in font units, positive rotation leans left
    out = [letter("m", 0, 0, 4, INK), letter("t", 1375, 0, -5, INK), letter("d", 1950, 10, 2, INK),
           letter("a", 2745, -5, -3, INK), letter("i", 1135, 45, -9, BLUE, 1.04)]
    if only == "mi": out = [out[0], out[4]]
    return "".join(out), 3585
body, w = stickers(); s = 0.2; W = round(w * s + 140)
save("r2-c-lockup.svg", svg(W, 256, f'<rect width="{W}" height="256" rx="40" fill="{FLAM}"/>'
     f'<g transform="translate(70 204) scale({s} -{s})">{body}</g>'))
sc = 0.155; body, _ = stickers("mi")    # app icon: just the m and the i that leans on it
save("r2-c-symbol.svg", svg(256, 256, f'<clipPath id="t"><rect width="256" height="256" rx="58"/></clipPath>'
     f'<g clip-path="url(#t)"><rect width="256" height="256" fill="{FLAM}"/>'
     f'<g transform="translate({122 - 715*sc:.0f} 192) scale({sc} -{sc})">{body}</g></g>'))
