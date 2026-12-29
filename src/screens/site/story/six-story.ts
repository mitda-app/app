// What happens in the start page's board game (six.web.tsx; docs/tech/SITE.md "The story"; owner, 2026-12-29: it starts with
// one friend and gets fuller). You set off alone; Lena joins at a fork with three ways to spend the evening; you end up bored on Max's sofa. mitda knows
// where to: a way lights up, Jule comes along it and leads all four through the city to the place it found. Everything is a function of the scroll, so it
// runs backwards just as well. six-scene.ts draws it. The die shows what is then hopped: a four, a three, the six.
import { brandSurface, categoryColors, siteSix, siteStory } from '@/constants/theme';

export type Row = number[];
export type Pair = [number, number];
export type Color = [number, number, number];

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Color;
const blend = (a: Color, b: Color, t: number) => a.map((x, i) => mix(x, b[i], t)) as Color;

/** A turn about `axis`, row by row. */
export function rot(axis: Row, a: number): Row[] {
  const l = Math.hypot(...axis) || 1;
  const [x, y, z] = axis.map((v) => v / l);
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const t = 1 - c;
  return [
    [t * x * x + c, t * x * y - s * z, t * x * z + s * y],
    [t * x * y + s * z, t * y * y + c, t * y * z - s * x],
    [t * x * z - s * y, t * y * z + s * x, t * z * z + c],
  ];
}
export const mul = (A: Row[], B: Row[]) => A.map((r) => B[0].map((_, j) => r.reduce((n, v, i) => n + v * B[i][j], 0)));

// The table is seen at an angle. The places below are written as they look on the screen; `lay` puts them on the table.
export const FLAT = 0.758;
const lay = ([x, y]: Pair): Pair => [x, y / FLAT];
const add = ([a, b]: Pair, [c, d]: Pair): Pair => [a + c, b + d];

type Drawn = {
  /** A friend's size, a field's radius, from seat to seat, who sits where. */
  size: number; field: number; seat: number; order: Row;
  /** How far apart everything lies: the bigger, the smaller the friends and things look. */
  spread: number;
  /** Before the spread: board units the window shows from top to bottom, and the least it needs across. */
  tall: number; across: number;
  /** Where the camera stands at each line; the die (from there). How high above the middle every line stands, and its type. */
  look: Pair[]; die: Pair[]; line: number; type: number;
  /** The way: 0 the start, 4 beside Lena, 5 Lena at the fork, 6 and 7 towards the sofa. `none`: two ways you never take. `lit`: the way mitda shows (from the last line's camera). */
  way: Pair[]; none: Pair[]; sofa: Pair; lit: Pair[];
  /** The place on the map, from the last line's camera, and its pin's size. The rest is measured from there, without the spread. */
  place: Pair; pin: number;
  /** Where they stand: you, Lena, Max, Jule. */
  spots: Pair[];
  /** The square, turned a little: middle, half its size, angle. */
  square: { at: Pair; half: Pair; turn: number };
  /** Streets from corner to corner, and half their width: what they leave between them are the blocks. The first is the way they come. One that meets another ends just before it, else the far side bulges. */
  streets: { half: number; path: Pair[] }[];
  /** The block that is a park: its corners lie in the streets around it. Its trees from the back to the front: x, y, radius. */
  park: Pair[]; trees: Row[];
  /** What else is on tonight: x, y, size. */
  others: Row[];
};
const WIDE: Drawn = {
  size: 1.35, field: 0.95, seat: 1.62, order: [-1, 0, 1], spread: 1.4, tall: 8.2, across: 13.1, line: 2.7, type: 0.6,
  look: [[0, -0.6], [8.2, -0.25], [14.6, -5.3], [14.9, -6.95], [24.6, -12.3]],
  die: [[3.4, 0.5], [-2.3, -2.4], [-3.4, -2.1], [-3.3, -1.5]],
  way: [[-4.7, -1.45], [-2.4, -2.1], [0, -2.25], [2.4, -1.85], [4.8, -1.15], [7.55, -0.95], [9.1, -2.75], [11.2, -3.35]],
  none: [[10.55, 0.9], [12.2, 1.95], [13.7, 2.6], [10.6, -0.95], [12.6, -0.8], [14.3, -0.4]],
  sofa: [14.6, -6.3],
  lit: [[-9.4, 3.95], [-7.6, 3.4], [-5.7, 2.9], [-4, 2.1], [-2.5, 1.1]],
  place: [0, -0.8], pin: 2.1,
  spots: [[1, -1.6], [-1.15, -1.3], [-2.4, -0.05], [2.45, -0.6]],
  square: { at: [0, -0.4], half: [3.45, 1.85], turn: -0.12 },
  streets: [
    { half: 1.2, path: [[-17, 7.6], [-8, 5.2], [-3.5, 2.65], [-1.5, 1.2]] },
    { half: 0.75, path: [[1.5, -1.5], [6.6, -4.1], [13, -6.2]] },
    { half: 0.36, path: [[2.5, 0.9], [7.1, 2.2], [14, 2.9]] },
    { half: 0.36, path: [[-2.5, -1.3], [-6.4, -3.3], [-11, -6.4]] },
    { half: 0.26, path: [[-7.3, 4.2], [-7, 1], [-6.45, -2.8]] },
    { half: 0.26, path: [[-14, -0.3], [-7.5, 0.6]] },
    { half: 0.18, path: [[-6.6, 0.35], [-3, -0.1]] },
    { half: 0.26, path: [[7.1, 1.7], [7.3, -0.8], [6.7, -3.4]] },
    { half: 0.26, path: [[7.8, -1], [14, -2.1]] },
    { half: 0.18, path: [[-0.35, -1.2], [-0.9, -7]] },
    { half: 0.18, path: [[-3.45, -2.05], [-4.5, -7]] },
    { half: 0.18, path: [[3.8, -2.7], [3.2, -7]] },
  ],
  park: [[0, 0.2], [7.1, 2.2], [7.3, -0.8], [6.6, -4.1]],
  trees: [[6.35, 0.95, 0.4], [5.15, 0.2, 0.58], [6.2, -0.15, 0.45], [5.85, -2.3, 0.52]],
  others: [[-5.35, 1.45, 0.95], [-7.85, -1.9, 0.95], [8.4, 0.35, 0.95]],
};
const PHONE: Drawn = {
  size: 1.2, field: 0.8, seat: 1.46, order: [1, 0, -1], spread: 1.12, tall: 12.2, across: 6.1, line: 3.4, type: 0.54,
  look: [[0, 0], [5.4, -3.6], [7.6, -11], [7.6, -11.9], [8.6, -21.2]],
  die: [[-1.35, -2.7], [-1.75, -2.8], [1.7, -2.5], [-1.9, -1.2]],
  way: [[-1.6, 0.1], [0.35, -0.35], [1.5, -1.75], [1.75, -3.45], [3.4, -4.2], [5.2, -4.75], [5.55, -6.5], [7.3, -7.3]],
  none: [[6.95, -3.75], [8.35, -3], [9.4, -2.4], [7.1, -5.5], [8.8, -5.9], [10.1, -6]],
  sofa: [7.6, -11],
  lit: [[0.7, 7.8], [-0.9, 7.1], [-2.55, 6.25], [-2.5, 4.05], [-1.95, 1.95]],
  place: [0, -0.9], pin: 1.9,
  spots: [[0.8, -1.85], [-0.9, -1.5], [-1.95, -0.25], [2, -0.7]],
  square: { at: [0, -0.6], half: [2.9, 1.95], turn: -0.12 },
  streets: [
    { half: 0.92, path: [[0.8, 9.7], [-1, 9], [-2.86, 8], [-2.8, 5.55], [-2.18, 3.2], [-1.47, 0.5]] },
    { half: 0.72, path: [[1.2, -2], [3, -4.7], [5, -7]] },
    { half: 0.33, path: [[2, 0.6], [5, 1.9]] },
    { half: 0.33, path: [[-2, -1.8], [-5, -2.9]] },
    { half: 0.23, path: [[-5, -5.5], [-0.6, -4.9], [2.2, -5]] },
    { half: 0.18, path: [[-0.35, -1.2], [-0.55, -4.5]] },
    { half: 0.23, path: [[-0.7, -5.4], [-1, -9]] },
    { half: 0.23, path: [[-1.4, 3], [1.2, 3.5], [5, 3.4]] },
    { half: 0.18, path: [[2.6, -4.1], [8, -3.5]] },
    { half: 0.18, path: [[1.2, 3.9], [1.5, 8]] },
  ],
  park: [[-0.5, -1.6], [-5, -2.9], [-5, -5.5], [-0.6, -4.9]],
  trees: [[-2.35, -3.2, 0.4], [-1.45, -3.45, 0.5], [-2.6, -4.25, 0.46]],
  others: [[2.55, 1.95, 0.8], [0.65, -4.1, 0.8]],
};

/** Spread out and laid on the table, everything measured from one point. */
const plan = (d: Drawn) => {
  const far = ([x, y]: Pair): Pair => lay([x * d.spread, y * d.spread]);
  const last = d.look[4];
  const place = far(add(last, d.place));
  const from = ([x, y]: Row): Pair => add(place, lay([x, y]));
  const sofa = far(d.sofa);
  return {
    ...d,
    tall: d.tall * d.spread, across: d.across * d.spread, line: d.line * d.spread, type: d.type * d.spread,
    place, sofa, look: d.look.map(far), way: d.way.map(far), none: d.none.map(far),
    lit: d.lit.map((q) => far(add(last, q))),
    die: d.die.map((q, i) => far(add(d.look[i], q))),
    spots: d.spots.map(from), others: d.others.map((q) => ({ at: from(q), size: q[2] })),
    square: { ...d.square, at: from(d.square.at), half: lay(d.square.half) },
    streets: d.streets.flatMap(({ half, path }) => path.slice(1).map((to, i) => ({ a: from(path[i]), b: from(to), half, goesOn: i > 0 }))),
    park: d.park.map(from), trees: d.trees.map((q): Row => [...from(q), q[2]]),
    seats: d.order.map((k): Pair => [sofa[0] + k * d.seat, sofa[1] - 0.1]),
  };
};
export type Kind = 'wide' | 'phone';
export const PLAN = { wide: plan(WIDE), phone: plan(PHONE) };
/** A point as seen from the place. */
export const off = (b: (typeof PLAN)[Kind], [x, y]: Row): Pair => [x - b.place[0], y - b.place[1]];

/** The part of the city that is measured, from the place, and in how many points across and up. */
export const BOX = { from: [-27, -13] as Pair, size: [44, 31] as Pair, points: [352, 248] as Pair };
/**
 * For every point of `BOX`, how far it is to the next street and to the square (below 0: on it). Measured once, as the
 * plan never changes: doing it for each pixel of each picture took most of the time.
 */
export function measured(kind: Kind) {
  const b = PLAN[kind];
  const { square, streets } = b;
  const [c, s] = [Math.cos(square.turn), Math.sin(square.turn)];
  const [half, round] = [square.half, 0.7];
  /** The nearer of two; where they meet, the corner is round. */
  const meet = (p: number, q: number) => Math.min(p, q) - Math.max(0.5 - Math.abs(p - q), 0) ** 2 / 2;
  const [across, up] = BOX.points;
  const far = new Float32Array(across * up * 2);
  for (let i = 0; i < across * up; i++) {
    const x = b.place[0] + BOX.from[0] + (((i % across) + 0.5) / across) * BOX.size[0];
    const y = b.place[1] + BOX.from[1] + ((Math.floor(i / across) + 0.5) / up) * BOX.size[1];
    const [u, v] = [x - square.at[0], y - square.at[1]];
    const [p, q] = [Math.abs(c * u + s * v) - half[0] + round, Math.abs(c * v - s * u) - half[1] + round];
    const toSquare = Math.hypot(Math.max(p, 0), Math.max(q, 0)) + Math.min(Math.max(p, q), 0) - round;
    let near = toSquare;
    let way = Infinity; // the street being followed: its own bends are not corners
    for (const { a, b: to, half: wide, goesOn } of streets) {
      const [dx, dy] = [to[0] - a[0], to[1] - a[1]];
      const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy));
      const e = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) - wide;
      if (!goesOn) near = meet(near, way);
      way = goesOn ? Math.min(way, e) : e;
    }
    far.set([meet(near, way), toSquare], i * 2);
  }
  return far;
}

// A friend's way is a list of hops; before the first they stand, after the last they stay.
type Hop = { start: number; end: number; from: Pair; to: Pair; high: number };
const chain = (start: number, beat: number, stops: Pair[]): Hop[] =>
  stops.slice(1).map((to, i) => ({ start: start + i * beat, end: start + (i + 1) * beat, from: stops[i], to, high: 0.45 + Math.hypot(to[0] - stops[i][0], to[1] - stops[i][1]) * 0.22 }));
const BEAT = 0.075; // of one hop on the last way
const OFF = 2.2; // when they leave the sofa
const hops = (b: (typeof PLAN)[Kind], phone: boolean) => {
  const { way: w, seats: s, spots: c, lit } = b;
  const late = (phone ? 0.3 : 1.2) * BEAT; // on the phone the others first move up on the sofa
  return [
    [...chain(0.24, 0.078, w.slice(0, 5)), ...chain(0.93, 0.082, [w[4], w[5], w[6], w[7], s[0]]), ...chain(OFF, BEAT, [s[0], ...lit, b.place, c[0]])],
    [...chain(0.87, 0.082, [w[5], w[6], w[7], s[1]]), ...chain(OFF + late, BEAT, [s[1], ...(phone ? [s[0]] : []), ...lit, c[1]])],
    chain(OFF + late * 2, BEAT, [s[2], ...(phone ? [s[1], s[0]] : []), ...lit, c[2]]),
    // Jule comes up the lit way to fetch them, turns round and leads.
    [...chain(1.86, 0.065, [b.place, lit[4], lit[3], lit[2], lit[1]]), ...chain(OFF, BEAT, [lit[1], lit[2], lit[3], lit[4], b.place, c[3]])],
  ];
};
const HOPS = { wide: hops(PLAN.wide, false), phone: hops(PLAN.phone, true) };
/** How a body is pressed and stretched over one hop. */
const PRESS: Pair[] = [[0, 1], [0.16, 0.84], [0.34, 1.12], [0.7, 1.04], [0.86, 0.84], [1, 1]];
/** Softly from step to step: each a time and a value. */
const along = (steps: Pair[], u: number) => {
  let i = 1;
  while (i < steps.length - 1 && u > steps[i][0]) i++;
  return mix(steps[i - 1][1], steps[i][1], smooth(steps[i - 1][0], steps[i][0], u));
};
const pressed = (u: number) => along(PRESS, u);
function walk(t: number, list: Hop[]) {
  const hop = list.findLast((h) => t >= h.start) ?? list[0];
  const u = clamp((t - hop.start) / (hop.end - hop.start));
  const v = clamp((u - 0.14) / 0.72);
  const e = mix(v, smooth(0, 1, v), 0.4);
  return {
    x: mix(hop.from[0], hop.to[0], e),
    y: mix(hop.from[1], hop.to[1], e),
    z: 4 * hop.high * v * (1 - v),
    press: pressed(u),
    dir: Math.sign(hop.to[0] - hop.from[0]),
    going: smooth(0, 0.15, u) * (1 - smooth(0.8, 1, u)),
  };
}

const QUARTER = Math.PI / 2;
/** Which way the die lies for each face up. */
const FACE: Record<number, [Row, number]> = { 1: [[1, 0, 0], Math.PI], 3: [[0, 1, 0], -QUARTER], 4: [[0, 1, 0], QUARTER], 6: [[1, 0, 0], 0] };
const lying = (face: number) => mul(rot([0, 0, 1], 0.3), rot(...FACE[face]));
/** From one pose to another, `t` of the way. */
function between(A: Row[], B: Row[], t: number) {
  const D = mul(B, A[0].map((_, i) => A.map((r) => r[i])));
  const a = Math.acos(clamp((D[0][0] + D[1][1] + D[2][2] - 1) / 2, -1, 1));
  return a < 0.001 ? B : mul(rot([D[2][1] - D[1][2], D[0][2] - D[2][0], D[1][0] - D[0][1]], a * t), A);
}
/** The die on its way: it sets off and comes to rest softly, turns as far as it goes while the face it will show turns up, and its lowest corner touches the table. */
function roll(from: Pair, to: Pair, faces: Pair, t: number, rounds: number, size: number, high: number) {
  const go = t * t * t * (t * (6 * t - 15) + 10);
  const turn = mul(rot([from[1] - to[1], to[0] - from[0], 0], go * rounds * Math.PI * 2), between(lying(faces[0]), lying(faces[1]), go));
  const low = 0.17 + 0.35 * turn[2].reduce((n, v) => n + Math.abs(v), 0);
  const jump = Math.abs(Math.sin(Math.PI * go * 3)) * (1 - go) * high;
  return { x: mix(from[0], to[0], go), y: mix(from[1], to[1], go), z: low * size + jump, size, turn };
}

// The story's own clock. At the sofa's end it rests, then the last trip takes its time.
const [REST, SLOWER, END] = [0.12, 1.15, 0.95];
/** When each line stands still, on that clock. With reduced motion only these moments are shown. */
export const BEATS = [0.08, 0.72, 1.42, OFF, OFF + REST + END * SLOWER];
const storyTime = (y: number) => (y < OFF ? y : OFF + Math.max(0, y - OFF - REST) / SLOWER);

// The scroll does not play the story, it asks for the next chapter: half of `TURN` further, and the story goes there in its
// own time (six.web.tsx). Until then it only leans a little that way, so it answers at once.
const [START, TURN, STAY, LEANS] = [0.08, 0.45, 0.4, 0.08]; // in window heights, `LEANS` a share of a chapter
/** How far the section scrolls while its picture stands; css.ts makes it that tall. */
export const LENGTH = START + TURN * (BEATS.length - 1) + STAY;
/** The moment of the story that `scrolled` window heights ask for. */
export function aim(scrolled: number) {
  const n = clamp((scrolled - START) / TURN, 0, BEATS.length - 1);
  const i = Math.min(BEATS.length - 2, Math.floor(n));
  const f = n - i;
  return mix(BEATS[i], BEATS[i + 1], f < 0.5 ? LEANS * smooth(0, 0.5, f) : 1 - LEANS * smooth(0, 0.5, 1 - f));
}

const [paper, flamingo, plum, night] = [siteStory.paper, brandSurface.flamingo, brandSurface.plum, siteStory.night].map(rgb);

const LANDS = 2.91; // when the pin touches the ground
const FALLS = 0.12;
const RUNS = 72; // board units the wave goes while the clock goes one on
/** The pin on the ground: it gives, springs back and is still. */
const GIVES: Pair[] = [[0, 1.06], [0.2, 0.74], [0.5, 1.1], [0.76, 0.96], [1, 1]];

/** The last picture's own part at `t`. `call`: how far the pin is through its small move at rest (0 to 1). */
function town(t: number, b: (typeof PLAN)[Kind], call: number) {
  const since = t - LANDS;
  const fall = clamp(1 + since / FALLS);
  // What goes out from the pin over the ground: once hard, when it lands, and at rest now and then as a faint echo.
  const hit = since > 0 && since < 0.2;
  const wave = hit ? { at: since * RUNS, much: 1.5 * (1 - smooth(0.08, 0.2, since)) } : { at: 15 * clamp((call - 0.3) / 0.7), much: 0.3 * smooth(0.3, 0.36, call) * (1 - smooth(0.7, 1, call)) };
  const hop = clamp((call - 0.08) / 0.2);
  return {
    /** How far from the way's first field the blocks have come up. */
    front: mix(-1, 34, smooth(2.24, 2.86, t)),
    /** How far the light has come over the ground. */
    light: 16 * smooth(0, 0.16, since),
    wave,
    pin: {
      z: 15 * (1 - fall * fall) + 0.34 * 4 * hop * (1 - hop),
      press: since < 0 ? 1.06 : along(GIVES, since / 0.13) * along([[0, 1], [0.08, 0.93], [0.18, 1.04], [0.28, 1], [0.34, 0.93], [0.44, 1.02], [0.56, 1], [1, 1]], call),
      roll: 0.1 * Math.sin(clamp(since / 0.15) * Math.PI * 3) * (1 - clamp(since / 0.15)) ** 2,
      seen: t > LANDS - FALLS, lamp: smooth(0, 0.012, since),
    },
    others: b.others.map(({ at, size }) => {
      const near = Math.hypot(at[0] - b.place[0], at[1] - b.place[1]);
      const up = clamp((since * RUNS - near) / 5); // the wave wakes them
      const u = up - 1;
      const nudge = wave.much * Math.exp(-(((near - wave.at) / 1.6) ** 2));
      return { at, size: size * (1 + 2.6 * u * u * u + 1.6 * u * u), lamp: clamp(hit ? 4 * up * (1 - up) : 3.2 * nudge), nudge: hit ? 0 : nudge };
    }),
  };
}

/** Everything the picture needs at the moment `y`. */
export function moment(y: number, kind: Kind, call = 0) {
  const phone = kind === 'phone';
  const b = PLAN[kind];
  const t = storyTime(y);
  const legs = [smooth(0.22, 0.56, t), smooth(0.86, 1.22, t), smooth(1.62, 1.92, t), smooth(2.22, 2.78, t)];
  const look = [0, 1].map((k) => legs.reduce((n, l, i) => n + l * (b.look[i + 1][k] - b.look[i][k]), b.look[0][k]));
  const dark = smooth(0.94, 1.24, t);
  const wake = smooth(1.7, 1.84, t);
  /** A colour as the evening falls: through plum, never through grey. */
  const dusk = (from: Color, to: Color, pink = plum) => (dark < 0.5 ? blend(from, pink, dark * 2) : blend(pink, to, dark * 2 - 1));
  const field = (c: Color) => dusk(c, rgb(siteSix.field), blend(c, plum, 0.55));

  const walks = HOPS[kind].map((list) => walk(t, list));
  const friends = walks.map((w, i) => {
    const cheer = clamp((t - LANDS - [0.02, 0.012, 0.03, 0.036][i]) / 0.1);
    const up = cheer * (1 - cheer) * 4; // the pin's landing makes them jump, one after the other
    // On the sofa: slumped, half an eye open, no smile, everyone looking somewhere else.
    const bored = [smooth(1.24, 1.36, t), smooth(1.2, 1.32, t), 1, 0][i] * (1 - smooth(1.72 + i * 0.03, 1.8 + i * 0.03, t));
    const awed = i < 3 ? smooth(1.84 + i * 0.03, 1.88 + i * 0.03, t) * (1 - smooth(1.98 + i * 0.02, 2.03 + i * 0.02, t)) : 0;
    return {
      x: w.x, y: w.y, z: w.z + up * 0.42,
      press: w.press * (1 + 0.1 * up) * (1 - [0.07, 0.06, 0.11, 0][i] * bored),
      roll: bored * [0.1, -0.2, 0.42, 0][i] * (phone ? -1 : 1),
      /** 0 open, 0.5 half, 1 shut. */
      lids: bored * [0.38, 0.42, 0.48, 0][i],
      /** -1 a flat line, 0 a smile, 1 amazed. */
      mouth: Math.max(awed, up) - bored,
      look: [w.dir * 0.8 * w.going + bored * [-0.6, 0.9, -0.3, 0][i], bored * [1.4, 0.9, 0.7, 0][i]], // on the way they look where they go
      bored: bored > 0.5, still: w.going === 0,
    };
  });
  /** `who` looks to (x, z), from a to b, until c to d. Not while hopping. */
  const see = (who: number, x: number, z: number, a: number, b_: number, c: number, d: number) => {
    const much = smooth(a, b_, t) * (1 - smooth(c, d, t)) * (1 - walks[who].going);
    friends[who].look[0] += x * much;
    friends[who].look[1] += z * much;
  };
  see(0, 0.9, -0.5, -2, -1, 0.2, 0.24); // along the empty way
  see(1, -1, 0, 0.28, 0.36, 0.52, 0.56);
  see(0, 0.8, 0.9, 0.56, 0.61, 0.76, 0.8); // two friends, two directions
  see(1, 0.8, -1, 0.56, 0.61, 0.76, 0.8);
  see(0, 1, 0, 0.8, 0.84, 0.9, 0.93);
  see(1, -1, 0, 0.8, 0.83, 0.85, 0.87);
  for (const i of [0, 1, 2]) see(i, phone ? [-0.6, -0.4, -0.1][i] : 0.8, -1, 1.8 + i * 0.03, 1.86 + i * 0.03, 2.4, 2.5); // the way lights up, and somebody comes
  see(3, phone ? 0.4 : -0.9, 0.9, 2.08, 2.13, OFF, OFF + 0.02);
  for (const i of [0, 1, 2, 3]) see(i, [-0.3, 0.3, 0.8, -0.8][i], 1.3, 2.78, 2.85, LANDS, 2.96); // something is coming down
  [[0.8, 0.5], [-0.3, 1], [0.9, 0.2], [-0.9, -0.1]].forEach(([x, z], i) => see(i, x, z, 2.97, 3.04, 9, 10)); // at the place, and at each other

  const size = b.size * 0.8;
  const d = b.die;
  const die =
    t < 0.78 ? roll(d[0], d[1], [1, 4], clamp((t - 0.13) / 0.43), 2, size, 0.6)
    : t < 1.45 ? roll(d[1], d[2], [4, 3], clamp((t - 0.82) / 0.44), 2, size, 0.6)
    : roll(d[2], d[3], [3, 6], clamp((t - 1.48) / 0.32), 1, size, 1.1); // it has shown the way and stays at the sofa

  /** How visible a line is, and how far it is from its place (1 below, before; -1 above, after): it comes from a to b_ and goes from c to e. */
  const line = (a: number, b_: number, c: number, e: number): Pair => [smooth(a, b_, t) * (1 - smooth(c, e, t)), 1 - smooth(a, b_, t) - smooth(c, e, t)];
  return {
    look, friends, die, size: b.size,
    light: 1 - 0.72 * dark * (1 - wake),
    ground: dusk(flamingo, night), field: field(paper), dark: dark > 0.5,
    own: [categoryColors.yellow, categoryColors.orange].map((c) => field(rgb(c.soft))), // the fields you and Lena start on
    lines: [line(-2, -1, 0.2, 0.32), line(0.44, 0.55, 0.83, 0.93), line(1.14, 1.25, 1.52, 1.62), line(1.82, 1.92, 2.3, 2.4), line(2.93, 3.02, 8, 9)],
    /** What the three ways lead to is on their first fields until somebody leaves. */
    icons: smooth(0.24, 0.4, t) * (1 - smooth(0.8, 0.87, t)),
    /** The three ways, the way so far, how many fields are lit. */
    none: 1 - smooth(0.88, 1.05, t), old: 1 - smooth(0.98, 1.18, t),
    lit: clamp((t - 1.78) / 0.045, 0, 5),
    /** The lit way goes out behind the last one: the line stands there. */
    gone: clamp((t - 2.54) / 0.075, 0, 5),
    town: t > OFF ? town(t, b, call) : null,
  };
}
type Friend = ReturnType<typeof moment>['friends'][number];

/** The small things a friend does while nobody scrolls, and how long each takes (ms). */
export const FIDGETS = { blink: 240, glance: 1700, hop: 640, sway: 1800, sigh: 2200 } as const;
/** And the pin: it hops on the spot, and a faint wave goes out over the city (ms). */
export const CALL = 3000;
export type Fidget = keyof typeof FIDGETS;
/** What fits: bored ones sigh and look away, the others are up for more. */
export const fidgetsOf = (bored: boolean): Fidget[] => (bored ? ['sigh', 'glance', 'blink'] : ['blink', 'glance', 'hop', 'sway']);
/** `f` in the middle of it, `q` from 0 to 1. It starts and ends at rest. */
export function fidget(f: Friend, what: Fidget, side: number, q: number): Friend {
  const once = Math.sin(Math.PI * q) ** 2;
  const held = smooth(0, 0.2, q) * (1 - smooth(0.78, 1, q));
  if (what === 'blink') return { ...f, lids: mix(f.lids, 1, once) };
  if (what === 'glance') return { ...f, look: [mix(f.look[0], side, held), f.look[1] * (1 - held * 0.6)] };
  if (what === 'sway') return { ...f, roll: f.roll + 0.11 * side * Math.sin(2 * Math.PI * q) * (1 - q * 0.4) };
  if (what === 'sigh') return { ...f, press: f.press * (1 + 0.05 * smooth(0, 0.3, q) * (1 - smooth(0.3, 0.5, q)) - 0.08 * smooth(0.35, 0.6, q) * (1 - smooth(0.75, 1, q))), lids: mix(f.lids, 0.85, held) };
  return { ...f, press: f.press * pressed(q), z: f.z + 0.26 * Math.max(0, Math.sin(Math.PI * clamp((q - 0.16) / 0.68))) };
}
