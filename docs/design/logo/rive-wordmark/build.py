# The animated wordmark: one source for its motion.
# Writes  v2/scene.rml, v4/scene.rml   the two animations as Rive projects, to look at (`rive docs/design/logo/rive-wordmark/v4`)
#         ../rive/scene.rml            the hand's own wave (its `Wave` animation), the same keys the wordmark uses
#         assets/motion/wordmark.json  every moving value per frame, which the app plays (src/components/waving-wordmark.tsx)
#         assets/motion/hand.json      the hand's rig and the letters as paths: the big wordmark the web draws sharp (story/mark.web.tsx)
# The app cannot load a .riv (no runtime, and saving one needs a Rive account), so the keys live here and both the
# Rive scenes and the app are written from them. Change the motion HERE, not in the scenes: a run overwrites them.
# Run: python docs/design/logo/rive-wordmark/build.py   then   python docs/design/logo/rive/sheet.py
# Needs the `rive` CLI. Letters come from ../concepts/round8/r8-letters.svg, the hand's rig from ../rive/scene.rml.
# v2 = "wave": the i is the one waving. v4 = "arrive": the hand alone waves, becomes the wordmark, then v2 plays.
# "splash" = v4's hop alone, one second, for the site's splash.
import json, math, os, re, subprocess, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.normpath(os.path.join(HERE, '..', '..', '..', '..'))
HAND = f'{ROOT}/docs/design/logo/rive/scene.rml'
hand = open(HAND, encoding='utf-8', newline='').read()
a = hand.index('        <Node x="64" y="64" name="Mark"'); b = hand.index('        <!-- Waves once')
MARK = hand[a:b].rstrip().replace('\r\n', '\n')
with tempfile.TemporaryDirectory() as tmp:
    subprocess.run(['rive', 'svg', f'{HERE}/../concepts/round8/r8-letters.svg', f'--out={tmp}/letters.rml', '--fragment', '--quiet'], check=True, shell=os.name == 'nt')
    lets = open(f'{tmp}/letters.rml', encoding='utf-8').read()
shape = {}
for m in re.finditer(r'<Shape x="([-\d.]+)" y="([-\d.]+)" name="(\w)">(.*?)</Shape>', lets, re.S): shape[m.group(3)] = (float(m.group(1)), float(m.group(2)), m.group(4))
WIDTH, HEIGHT = 3780, 1033                              # the wordmark's box, font units (build8.py prints both, and K and D below)
BASE, K, D = 1016, 1.2514, (1020.8, -120.3)
ID = dict(m='0:60', i='0:61', t='0:62', d='0:63', a='0:64'); STEM, HANDW = '0:65', '0:66'
IO = '0.45 0 0.55 1'
def track(obj, prop, keys):
    pad = '            '; out = f'{pad}<KeyedObject objectId="{obj}">\n{pad}    <KeyedProperty property="{prop}">\n'
    for i, (f, v, *e) in enumerate(keys):
        e = e[0] if e else IO
        if i == len(keys) - 1 or e is None: out += f'{pad}        <KeyFrameDouble value="{v:g}" frame="{f}" interpolationType="hold"/>\n'
        else: x = e.split(); out += f'{pad}        <KeyFrameDouble value="{v:g}" frame="{f}" interpolationType="cubic"><CubicEaseInterpolator x1="{x[0]}" y1="{x[1]}" x2="{x[2]}" y2="{x[3]}"/></KeyFrameDouble>\n'
    return out + f'{pad}    </KeyedProperty>\n{pad}</KeyedObject>\n'
def wrapper(k, d, ix): return (d[0] - 64 * k - ix, d[1] - 64 * k - BASE)      # the hand's wrapper, in the i's space
SINE = '0.37 0 0.63 1'                                  # half a swing of a pendulum: what a spring does between two turns
def spring(f0, a, b, half, r, eps):
    """A damped spring from a to b, keyed at its turns: every half period it overshoots by r of the last swing."""
    keys, f, d = [(f0, a, '0.3 0 0.5 1')], f0, (b - a) * r
    while abs(d) > eps: f += half; keys.append((f, b + d, SINE)); d *= -r
    return keys + [(f + half, b, SINE)]
# The wrist: lean left, three swings that lose strength, then it springs into the logo's pose.
HK = [(0, 0, '0.4 0 0.6 1'), (9, -.11, SINE), (24, .30, SINE), (39, -.23, SINE), (54, .18, SINE)] + spring(68, -.13, 0, 13, .3, .006)
REST = {'0:21': -1.96544, '0:22': -1.87353, '0:23': -1.72156, '0:24': -0.70651}
def hand_tracks():
    t = {('0:10', 'rotation'): HK}
    for (obj, rest), (scale, lag) in zip(REST.items(), ((1, 4), (.85, 3), (.7, 2), (.5, 3))):   # pinky, middle, index, thumb
        k = [(0, rest, SINE)]
        for (f0, a0, *_), (f1, a1, *_) in zip(HK, HK[1:]): k.append(((f0 + f1) // 2 + lag, round(rest - .27 * (a1 - a0) * scale, 5), SINE))
        t[(obj, 'rotation')] = k + [(k[-1][0] + 11, rest, SINE)]
    H = lambda a: round(.86944 + a / (2 * math.pi), 5); T = .83611; LAG, OUT_ = '0.6 0 0.85 0.55', '0.3 0 0.6 1'
    end, start = [(0, H(0), SINE), (6, T, None)], [(0, T, None)]
    for (f0, a0, *_), (f1, a1, *_) in ((HK[1], HK[2]), (HK[3], HK[4])):
        end += [(f0, H(a0), SINE), (f1, H(a1), None)]; start += [(f0, H(a0), LAG), (f1, H(a1) - .012, OUT_), (f1 + 4, H(a1), None)]
    end += [(f, H(a), SINE) for f, a, *_ in HK[5:]]; start += [(HK[5][0], H(HK[5][1]), SINE), (HK[6][0] + 5, T, None)]
    t[('0:31', 'end')], t[('0:31', 'start')] = end, start
    return t
def follow(factor, lag): return [(f + (lag if f else 0), round(v * factor, 4), *e) for f, v, *e in HK]
def render(tracks): return ''.join(track(o, p, k) for (o, p), k in tracks.items())
def later(tracks, off): return {key: [(f + off, *rest) for f, *rest in k] for key, k in tracks.items()}

def scene(name, comment, anim, dur, hidden=()):
    ix = shape['i'][0]; wx, wy = wrapper(K, D, ix); body = ''
    for c in 'mitda':
        x, y, inner = shape[c]; op = ' opacity="0"' if c in hidden else ''
        sh = f'<Shape x="{0:g}" y="{y - BASE:g}" name="{c}">{inner}</Shape>'
        if c == 'i':
            handm = '\n'.join('        ' + l if l.strip() else l for l in MARK.split('\n'))
            body += f'''            <!-- The i carries the hand: its node turns at the baseline, the stem stretches inside it, the hand rides on top. -->
            <Node x="{x:g}" y="{BASE}" name="i" id="{ID[c]}">
                <Node x="{wx:g}" y="{wy:g}" scaleX="{K}" scaleY="{K}" name="Hand On I" id="{HANDW}">
{handm}
                </Node>
                <Node name="Stem" id="{STEM}"{op}>
                    {sh}
                </Node>
            </Node>
'''
        else: body += f'            <Node x="{x:g}" y="{BASE}"{op} name="{c}" id="{ID[c]}">\n                {sh}\n            </Node>\n'
    return f'''<Rive version="1" kind="fragment">
    <!-- Sketch of the animated wordmark, {comment}
         The hand is the rig of ../../rive/scene.rml, put on the i. Letters turn at the baseline. -->
    <Artboard defaultStateMachineId="0:7" styleId="0:5" width="1200" height="520" name="Wordmark" id="0:1">
        <LayoutComponentStyle name="Artboard Style" id="0:5"/>
        <!-- Font units, a quarter size. -->
        <Node x="127.5" y="131" scaleX="0.25" scaleY="0.25" name="Word" id="0:2">
{body}        </Node>
        <Shape x="600" y="260" name="Paper">
            <Rectangle width="1200" height="520" originX="0.5" originY="0.5" name="Path"/>
            <Fill name="Fill"><SolidColor colorValue="FFFAC7E1" name="Color"/></Fill>
        </Shape>
        <StateMachine name="Play" id="0:7">
            <StateMachineLayer name="Play" id="0:8">
                <AnyState x="0" y="-200"/>
                <ExitState x="200" y="-200"/>
                <EntryState x="0" y="0"><StateTransition stateToId="0:50"/></EntryState>
                <AnimationState x="200" y="0" animationId="0:40" id="0:50"/>
            </StateMachineLayer>
        </StateMachine>
        <LinearAnimation duration="{dur}" name="{name}" id="0:40">
{anim}        </LinearAnimation>
    </Artboard>
</Rive>
'''
ix = shape['i'][0]; wx, wy = wrapper(K, D, ix); H = 584
# v2: the i is the one waving: it leans with the hand, its stem stretches and lands with a squash; m and t lean away.
stem = [(0, 1, SINE), (7, .95, SINE)] + spring(7, .95, 1.06, 12, .35, .004)[1:] + [(68, 1.06, SINE), (84, .94, SINE)] + spring(84, .94, 1, 12, .33, .004)[1:]
lean = spring(8, 0, .045, 11, .35, .004) + [(80, .045, SINE)] + spring(80, .045, 0, 11, .35, .004)[1:]
v2 = hand_tracks()
v2[(ID['i'], 'rotation')] = follow(.3, 1)
v2[(STEM, 'scaleY')] = stem
v2[(HANDW, 'y')] = [(f, round(wy - H * (s - 1), 2), *e) for f, s, *e in stem]
v2[(ID['m'], 'rotation')] = [(0, 0, None)] + [(f, -v, *e) for f, v, *e in lean]
v2[(ID['t'], 'rotation')] = [(0, 0, None)] + lean
# v4: the hand alone (the splash) waves once, big. Then it hops onto the i while the letters spring out from behind
# it and lands with a squash. As it comes down, the whole of v2 starts, key for key.
K0 = 3.0; D0 = (1890 - 256 * K0, 516 - 256 * K0); bx, by = wrapper(K0, D0, ix); HOP = '0.4 0 0.2 1'
# No dead time: the hop starts in the last ring of the first wave, and v2 starts as the hand comes down, so its
# opening squash and lean ARE the landing. The far letters are still arriving during v2's first swing.
# The same at the end of the first wave: the hop's dip starts on the hand's landing swing, not after its ring-out.
A = HK[5][0] + 8
T = A + 23
def then(first, second): return first + [k for k in second if k[0] > first[-1][0]]
v4 = {key: [q for q in k if q[0] < T] + later(v2, T)[key] for key, k in hand_tracks().items()}   # v2 takes over mid ring-out
for key, k in later(v2, T).items(): v4.setdefault(key, [(0, k[0][1], None)] + k)
v4[(HANDW, 'scaleX')] = v4[(HANDW, 'scaleY')] = [(0, K0, None), (A, K0, SINE), (A + 7, K0 * .95, HOP), (A + 26, K, None)]
v4[(HANDW, 'x')] = [(0, bx, None), (A, bx, SINE), (A + 7, bx + 256 * K0 * .05, HOP), (A + 26, wx, None)]
v4[(HANDW, 'y')] = then([(0, by, None), (A, by, SINE), (A + 7, by + 256 * K0 * .05, '0.4 -0.3 0.3 1'), (A + 26, wy, SINE)], later(v2, T)[(HANDW, 'y')])
v4[(STEM, 'opacity')] = [(0, 0, None), (A + 14, 0, SINE), (A + 18, 1, None)]
v4[(STEM, 'scaleY')] = then([(0, .2, None), (A + 14, .2, '0.3 0 0.4 1'), (A + 22, 1.05, SINE), (A + 26, 1, SINE)], later(v2, T)[(STEM, 'scaleY')])
for c, f0, r in (('t', 18, .2), ('m', 20, .16), ('d', 22, .12), ('a', 24, .09)):   # the further a letter flies, the less of its way it overshoots
    x = shape[c][0]
    v4[(ID[c], 'x')] = [(0, ix, None)] + spring(A + f0, ix, x, 10, r, 6)
    v4[(ID[c], 'opacity')] = [(0, 0, None), (A + f0, 0, SINE), (A + f0 + 7, 1, None)]
    v4[(ID[c], 'scaleX')] = v4[(ID[c], 'scaleY')] = [(0, .5, None)] + spring(A + f0, .5, 1, 10, .2, .02)

# splash: the short arrival for the site's splash (no Rive scene: it is v4's hop alone, with other frames of the hand).
# The hand winds back as it dips, and its hop IS the last swing of its wave: it lands as the wave's landing does, the
# streaks drawing on, while the letters spring out and the stem takes the landing.
land = [(26, 1, SINE), (30, .92, SINE)] + spring(30, .92, 1, 7, .33, .004)[1:]
short = {(HANDW, 'scaleX'): [(0, K0, SINE), (7, K0 * .95, HOP), (26, K, None)],
         (HANDW, 'x'): [(0, bx, SINE), (7, bx + 256 * K0 * .05, HOP), (26, wx, None)],
         (HANDW, 'y'): [(0, by, SINE), (7, by + 256 * K0 * .05, '0.4 -0.3 0.3 1')] + [(f, round(wy - H * (s - 1), 2), *e) for f, s, *e in land],
         (STEM, 'opacity'): [(0, 0, None), (14, 0, SINE), (18, 1, None)],
         (STEM, 'scaleY'): [(0, .2, None), (14, .2, '0.3 0 0.4 1'), (22, 1.05, SINE)] + land,
         (ID['i'], 'rotation'): [(0, 0, None), (16, 0, SINE)] + [(24, -.04, SINE)] + spring(24, -.04, 0, 9, .35, .003)[1:]}
for c, f0, r in (('t', 18, .2), ('m', 20, .16), ('d', 22, .12), ('a', 24, .09)):
    x = shape[c][0]
    short[(ID[c], 'x')] = [(0, ix, None)] + spring(f0, ix, x, 10, r, 6)
    short[(ID[c], 'opacity')] = [(0, 0, None), (f0, 0, SINE), (f0 + 7, 1, None)]
    short[(ID[c], 'scaleX')] = short[(ID[c], 'scaleY')] = [(0, .5, None)] + spring(f0, .5, 1, 10, .2, .02)
SWING = HK[5][0]                                        # the wave's last turn at the left; HK[6] is where it lands
def short_hand(f):
    if f <= 7: return round(f * HK[1][0] / 7)           # the dip: the wave's own wind-back
    if f <= 26: return round(SWING + (f - 7) * (HK[6][0] - SWING) / 19)   # the hop: the last swing, as long as the flight
    return f - 26 + HK[6][0]                            # landed: the wave's own ring-out

# ---------------------------------------------------------------- the Rive scenes
last = lambda tracks: max(k[-1][0] for k in tracks.values())
for d, (name, comment, tracks) in dict(v2=('The i waves', 'variant 2: the i is the one waving.', v2), v4=('Symbol to wordmark', 'variant 4: the hand alone waves, becomes the wordmark, then all of variant 2 plays.', v4)).items():
    os.makedirs(f'{HERE}/{d}', exist_ok=True)
    open(f'{HERE}/{d}/scene.rml', 'w', encoding='utf-8', newline=chr(10)).write(scene(name, comment, render(tracks), last(tracks) + 8))
    open(f'{HERE}/{d}/rive.yaml', 'w', encoding='utf-8', newline=chr(10)).write(f'name: wordmark-{d}\n')
ht = hand_tracks(); HF = last(ht) + 1                   # frames of the hand's own wave (sheet.py renders that many)
a = hand.index('<LinearAnimation duration="'); b = hand.index('        </LinearAnimation>', a); nl = '\r\n' if '\r\n' in hand else '\n'
open(HAND, 'w', encoding='utf-8', newline='').write(hand[:a] + f'<LinearAnimation duration="{HF + 7}" name="Wave" id="0:40">\n'.replace('\n', nl)
    + '            <!-- Written by ../rive-wordmark/build.py: lean left, three swings that lose strength, a spring into the logo. -->\n'.replace('\n', nl) + render(ht).replace('\n', nl) + hand[b:])

# ---------------------------------------------------------------- the app's data: every value per frame
def ease(e, t):
    """cubic-bezier(x1, y1, x2, y2) at time t, as Rive and CSS read it."""
    x1, y1, x2, y2 = map(float, e.split()); lo, hi = 0.0, 1.0
    bez = lambda a, b, u: 3 * a * u * (1 - u) ** 2 + 3 * b * u * u * (1 - u) + u ** 3
    for _ in range(40):
        u = (lo + hi) / 2
        if bez(x1, x2, u) < t: lo = u
        else: hi = u
    return bez(y1, y2, (lo + hi) / 2)
def sample(keys, n):
    out = []
    for f in range(n):
        v = keys[0][1] if f <= keys[0][0] else keys[-1][1]
        for (f0, v0, *e), (f1, v1, *_) in zip(keys, keys[1:]):
            if f0 <= f < f1: v = v0 if e and e[0] is None else v0 + (v1 - v0) * ease(e[0] if e else IO, (f - f0) / (f1 - f0))
        out.append(round(v, 4))
    return out[0] if len(set(out)) == 1 else out        # a value that never changes is one number
def app(tracks, hand_frame, n=0):
    n = max(n, last(tracks) + 1); g = lambda key, rest: sample(tracks.get(key, [(0, rest, None)]), n)
    k = g((HANDW, 'scaleX'), K); k = k if isinstance(k, list) else [k] * n
    hx, hy = g((HANDW, 'x'), wx), g((HANDW, 'y'), wy)
    tile = lambda v, i: round((v[i] if isinstance(v, list) else v) + 64 * k[i], 2)   # the 512 tile's corner, from the i's foot
    out = dict(frames=n, handFrame=[hand_frame(f) for f in range(n)], iTurn=g((ID['i'], 'rotation'), 0), stemGrow=g((STEM, 'scaleY'), 1),
               stemShow=g((STEM, 'opacity'), 1), handX=[tile(hx, i) for i in range(n)], handY=[tile(hy, i) for i in range(n)], handSize=sample(tracks.get((HANDW, 'scaleX'), [(0, K, None)]), n))
    for c in 'mtda':
        out[c] = dict(x=g((ID[c], 'x'), shape[c][0]), turn=g((ID[c], 'rotation'), 0), size=g((ID[c], 'scaleX'), 1), show=g((ID[c], 'opacity'), 1))
    return out
data = dict(note='Generated by docs/design/logo/rive-wordmark/build.py. Do not edit. Lengths in the wordmark\'s own units (width wide), turns in radians.',
            fps=60, width=WIDTH, height=HEIGHT, foot=[ix, BASE], tile=512, handFrames=HF,
            wave=app(v2, lambda f: min(f, HF - 1)), arrive=app(v4, lambda f: min(f, HF - 1) if f < T else min(f - T, HF - 1)),
            splash=app(short, lambda f: min(short_hand(f), HF - 1), 26 + HF - HK[6][0]))
os.makedirs(f'{ROOT}/assets/motion', exist_ok=True)
# The hand's rig as numbers. Every point of the outline hangs on one bone, so a frame is: turn it round its bone, then round the wrist.
at = lambda tag, name: float(re.search(rf'\b{name}="([-\d.]+)"', tag).group(1))
sx, sy = -26.906, -156.026                              # the outline's place, from the wrist
points = []
for kind, tag, bone in re.findall(r'<Cubic(\w+)Vertex ([^>]*)><CubicWeight indices="(\d)"', MARK):
    x, y = at(tag, 'x') + sx, at(tag, 'y') + sy
    if kind == 'Detached': ia, oa, ir, orr = at(tag, 'inRotation'), at(tag, 'outRotation'), at(tag, 'inDistance'), at(tag, 'outDistance')
    else:
        oa = at(tag, 'rotation'); ia = oa + math.pi
        ir, orr = (at(tag, 'distance'),) * 2 if kind == 'Mirrored' else (at(tag, 'inDistance'), at(tag, 'outDistance'))
    points.append([int(bone) - 2] + [round(v, 2) for v in (x, y, x + ir * math.cos(ia), y + ir * math.sin(ia), x + orr * math.cos(oa), y + orr * math.sin(oa))])
bones = [[at(b, 'x'), at(b, 'y')] for b in re.findall(r'<RootBone ([^>]*)>', MARK)[1:]]
turn = lambda key, rest: [round(v - rest, 4) for v in sample(ht[key], HF)]
word = re.search(r' d="(M0 [^"]+)"', open(f'{HERE}/../final/mitda-wordmark.svg', encoding='utf-8').read()).group(1)
paths = {c: '' for c in 'mitda'}
for sub in re.findall(r'M[^M]+', word):
    xs = [float(n) for n in re.findall(r'(-?[\d.]+) -?[\d.]+', sub)]; mid = (min(xs) + max(xs)) / 2
    paths[min('mitda', key=lambda c: abs(shape[c][0] - mid))] += sub
json.dump(dict(note=data['note'] + ' The outline from the wrist, in the 512 tile.', wrist=[320.5, 409.6], points=points, bones=bones,
               swing=turn(('0:10', 'rotation'), 0), fingers=[turn((b, 'rotation'), r) for b, r in REST.items()],
               streak=[[round(v, 4) for v in sample(ht[('0:31', e)], HF)] for e in ('start', 'end')], letters=paths),
          open(f'{ROOT}/assets/motion/hand.json', 'w', encoding='utf-8', newline=chr(10)), separators=(',', ':'))
json.dump(data, open(f'{ROOT}/assets/motion/wordmark.json', 'w', encoding='utf-8', newline=chr(10)), separators=(',', ':'))
print('hand wave: %d frames | wave: %d | arrive: %d (hop at %d, the wave with text at %d) | splash: %d' % (HF, data['wave']['frames'], data['arrive']['frames'], A, T, data['splash']['frames']))
print('turns at the right and landing, ms:', [round(HK[i][0] * 1000 / 60) for i in (2, 4, 6)])
