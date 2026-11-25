# Builds the three mitda logo concepts from Unbounded ExtraBold outlines (glyphs.json).
import json, re, sys, os
g = json.load(open(sys.argv[1])); out = sys.argv[2]
INK, BLUE, FLAM = "#2A0A1E", "#004AFD", "#FAC7E1"

def subs(d): return ["M" + s for s in d.split("M") if s.strip()]
def ymax(s):
    n = [float(x) for x in re.findall(r"-?\d+\.?\d*", s)]; return max(n[1::2])
i_stem = subs(g["i"]["d"])[0]
q_parts = sorted(subs(g["?"]["d"]), key=ymax); q_hook = "".join(q_parts[1:])
print("? dot:", q_parts[0])

def svg(w, h, body, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" '
            f'aria-labelledby="title"><title id="title">{title}</title>{body}</svg>')
def save(name, s): open(os.path.join(out, name), "w").write(s)

def word(kind):
    """Returns (body in font units, y-up, width). kind: dot | plus | ask"""
    x, parts = 0, []
    for ch in "mitda":
        if ch == "i":
            parts.append(f'<path fill="{INK}" transform="translate({x})" d="{i_stem}"/>')
            fill = BLUE if kind == "dot" else INK
            parts.append(f'<circle fill="{fill}" cx="{x+167}" cy="742" r="118"/>')
        elif ch == "t" and kind == "plus":
            # the t becomes a plus: 200 stroke, 560 span, sitting on the x-height band
            parts.append(f'<path fill="{BLUE}" transform="translate({x+20})" d="M190 15H390V195H570V395H390V575H190V395H10V195H190Z"/>')
        else:
            parts.append(f'<path fill="{INK}" transform="translate({x})" d="{g[ch]["d"]}"/>')
        x += g[ch]["adv"]
    if kind == "ask":
        x += 10
        parts.append(f'<path fill="{INK}" transform="translate({x})" d="{q_hook}"/>')
        parts.append(f'<circle fill="{BLUE}" cx="{x+345}" cy="104" r="118"/>')
        x += g["?"]["adv"]
    return "".join(parts), x

def wordmark(kind, name, card=True):
    body, w = word(kind)
    s = 0.2; pad = 60; H = 256; W = round(w * s + 2 * pad)
    bg = f'<rect width="{W}" height="{H}" rx="40" fill="{FLAM}"/>' if card else ""
    # baseline placed so x-height band is optically centred
    save(name, svg(W, H, f'{bg}<g transform="translate({pad} 196) scale({s} -{s})">{body}</g>', "mitda"))

# shared geometric m: two shoulder arches, stroke 46, outer r 64.5, inner r 18.5
def m_path(dx, top, bottom):
    cy = top + 64.5
    n = lambda x: (f"M{x} {bottom}V{cy}A64.5 64.5 0 0 1 {x+129} {cy}V{bottom}H{x+83}V{cy}"
                   f"A18.5 18.5 0 0 0 {x+46} {cy}V{bottom}Z")
    return n(dx) + n(dx + 83)

# A - two friends: m of two shoulder arches + two heads, one of them blue (du)
a = (f'<path fill="{INK}" d="{m_path(22, 90, 232)}"/>'
     f'<circle fill="{INK}" cx="86.5" cy="50" r="27"/><circle fill="{BLUE}" cx="169.5" cy="50" r="27"/>')
save("a-symbol.svg", svg(256, 256, a, "mitda symbol"))
# B - the logo asks: Unbounded ? with the blue answer dot
s = 0.3; qw = 684 * s
b = (f'<g transform="translate({128 - qw/2 - 15*s:.1f} 239) scale({s} -{s})"><path fill="{INK}" d="{q_hook}"/>'
     f'<circle fill="{BLUE}" cx="345" cy="104" r="118"/></g>')
save("b-symbol.svg", svg(256, 256, b, "mitda symbol"))
# C - plus one: m with a blue plus joining
c = (f'<path fill="{INK}" d="{m_path(22, 104, 236)}"/>'
     f'<path fill="{BLUE}" d="M149 20H179V43H202V73H179V96H149V73H126V43H149Z" transform="translate(-36 0)"/>')
save("c-symbol.svg", svg(256, 256, c, "mitda symbol"))

wordmark("dot", "a-wordmark.svg"); wordmark("ask", "b-wordmark.svg"); wordmark("plus", "c-wordmark.svg")
