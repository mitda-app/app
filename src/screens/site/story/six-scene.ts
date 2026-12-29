// Draws the board game of the start page (six.web.tsx): one WebGL picture. six-story.ts says what happens at a moment of the
// scroll, six-shader.ts how it looks; here the two are brought together. Web only.

import { FRAGMENT, MOTION, VERTEX } from './six-shader';
import { BOX, type Fidget, fidget, FLAT, type Kind, measured, moment, mul, type Pair, PLAN, rot, type Row } from './six-story';

/** Half the outline of the app's bush, measured from its picture: height, radius. */
const OUTLINE: Pair[] = [[0, 0.08], [0.044, 0.229], [0.123, 0.36], [0.201, 0.433], [0.279, 0.475], [0.396, 0.5], [0.513, 0.477], [0.631, 0.421], [0.748, 0.335], [0.865, 0.205], [0.943, 0.01]];
const LENS = Math.tan(0.1); // a long lens: a table shot, not a fairground
const TILT = 0.86; // how far the camera stands above the table
const VIEW = [0, -Math.cos(TILT), Math.sin(TILT)];
const LEAN = 0.52; // the friends lean back, so that they are seen from the front, as in their pictures
const GROWN = 1.15; // a friend of size 1, in board units
const SHUTTER = 22; // ms the picture is exposed: the length of the motion blur
const frame = () => new Promise((next) => requestAnimationFrame(next));

/** A friend (or the pin, `call`) doing something small, `at` from 0 to 1 of the way through it. */
export type Doing = { who: number; what: Fidget | 'call'; side: number; at: number };
/** What stands over the picture, in px of the window: the lines, and the icons on the three ways. */
export type Over = {
  dark: boolean; type: number; field: number;
  /** The height every line stands at; how visible each is, and how far from its place (-1 to 1). */
  line: number; lines: Pair[]; icons: { x: number; y: number; seen: number }[];
  /** Who is in sight and at rest, and whether they are bored. */
  idle: { who: number; bored: boolean }[];
  /** The pin stands. */
  pin: boolean;
};
export type Scene = { size(width: number, height: number, ratio: number): void; /** `ms` since the last picture. */ draw(y: number, doing: Doing | null, ms: number): Over; drop(): void };

/** Sets the game up on `canvas`; null where the browser cannot draw it. */
export async function board(canvas: HTMLCanvasElement): Promise<Scene | null> {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const [program, motion] = [FRAGMENT, MOTION].map((fragment) => {
    const made = gl.createProgram();
    const sources = [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const;
    for (const [type, source] of sources) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
    }
    gl.linkProgram(made);
    return made;
  });
  // The browser compiles beside the page where it can; asking for the result too early would make the page wait.
  const beside = gl.getExtension('KHR_parallel_shader_compile');
  while (beside && !gl.isContextLost() && !gl.getProgramParameter(program, beside.COMPLETION_STATUS_KHR)) await frame();
  if (![program, motion].every((p) => gl.getProgramParameter(p, gl.LINK_STATUS))) return null;

  // The picture and how fast each of its pixels goes past; `motion` makes the one on the page of both.
  const film = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, film);
  gl.useProgram(motion);
  const layers = ['uPicture', 'uWay'].map((name, i) => {
    const layer = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, layer);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    for (const way of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, way, i ? gl.NEAREST : gl.LINEAR);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, layer, 0);
    gl.uniform1i(gl.getUniformLocation(motion, name), i);
    return layer;
  });
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  gl.useProgram(program);

  const places: Record<string, WebGLUniformLocation | null> = {};
  const at = (name: string) => (places[name] ??= gl.getUniformLocation(program, name));
  const one = (name: string, v: number) => gl.uniform1f(at(name), v);
  const two = (name: string, v: Row) => gl.uniform2fv(at(name), v);
  const three = (name: string, v: Row) => gl.uniform3fv(at(name), v);
  const four = (name: string, v: Row) => gl.uniform4fv(at(name), v);
  const turned = (name: string, v: Row) => gl.uniformMatrix3fv(at(name), false, v);

  // The city's plan, measured beforehand (`measured`), on a texture of its own.
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  for (const way of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, way, gl.LINEAR);
  gl.uniform1i(at('uPlan'), 2);

  let kind: Kind | null = null;
  let [w, h] = [1, 1];
  let before: Pair[] | null = null; // where the friends, the die and the table were in the last picture, in px

  return {
    size(width, height, ratio) {
      [w, h] = [width, height];
      [canvas.width, canvas.height] = [Math.round(width * ratio), Math.round(height * ratio)];
      gl.viewport(0, 0, canvas.width, canvas.height);
      layers.forEach((_, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      });
      gl.useProgram(motion);
      gl.uniform2f(gl.getUniformLocation(motion, 'uRes'), canvas.width, canvas.height);
      gl.useProgram(program);
      before = null;
      const now: Kind = width < height ? 'phone' : 'wide';
      if (now !== kind) {
        gl.activeTexture(gl.TEXTURE2);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, ...BOX.points, 0, gl.RG, gl.FLOAT, measured(now));
      }
      kind = now;
      gl.uniform1i(at('uPhone'), Number(kind === 'phone'));
      two('uRes', [canvas.width, canvas.height]);
      two('uTan', [(LENS * width) / height, LENS]);
      gl.uniform1i(at('uAA'), ratio < 1.5 ? 2 : 1);
    },
    draw(y, doing, ms) {
      kind ??= 'wide';
      const b = PLAN[kind];
      const s = moment(y, kind, doing?.what === 'call' ? doing.at : 0);
      if (doing && doing.what !== 'call') s.friends[doing.who] = fidget(s.friends[doing.who], doing.what, doing.side, doing.at);
      // In a narrow window the camera stands further back, so nothing is cut.
      const tall = Math.max(b.tall, (b.across * h) / w);
      const far = tall / 2 / LENS;
      three('uEye', [s.look[0], s.look[1] + VIEW[1] * far, VIEW[2] * far]);
      three('uZ', VIEW.map((v) => -v));
      three('uY', [0, Math.sin(TILT), Math.cos(TILT)]);

      const spots: Row = [];
      const turns: Row = [];
      const sizes: Row = [];
      for (const f of s.friends) {
        const [wide, high] = [(s.size * GROWN) / Math.sqrt(f.press), s.size * GROWN * f.press];
        const turn = mul(rot(VIEW, f.roll), rot([-1, 0, 0], LEAN));
        const [up, down] = [turn[2][2], Math.sqrt(1 - turn[2][2] ** 2)];
        const low = Math.max(...OUTLINE.map(([z, r]) => r * wide * down - z * high * up)); // its lowest point stands on the table
        const mid = 0.4 * high; // it turns about its middle
        spots.push(f.x - turn[0][2] * mid, f.y - turn[1][2] * mid, low + f.z);
        turns.push(...turn.flat());
        sizes.push(wide, high);
      }
      three('uP', spots);
      turned('uM', turns);
      two('uS', sizes);
      four('uFace', s.friends.flatMap((f) => [f.lids, ...f.look, f.mouth]));
      four('uDie', [s.die.x, s.die.y, s.die.z, s.die.size]);
      turned('uDM', s.die.turn.flat());

      three('uGround', s.ground);
      three('uField', s.field);
      three('uOwn', s.own.flat());
      one('uLight', s.light);
      one('uNone', s.none);
      one('uOld', s.old);
      one('uLit', s.lit);
      one('uGone', s.gone);

      const { town } = s;
      one('uFront', town?.front ?? 0);
      one('uGlow', town?.light ?? 0);
      two('uWave', town ? [town.wave.at, town.wave.much] : [0, 0]);
      gl.uniform1i(at('uPins'), town?.pin.seen ? 1 + town.others.length : 0);
      if (town) {
        const tip = 0.06; // the radius of a pin's tip, on which it stands
        const pins = [
          { at: b.place, z: town.pin.z, size: b.pin, press: town.pin.press, lamp: town.pin.lamp },
          ...town.others.map((q) => ({ at: q.at, z: 0.3 + 0.3 * q.nudge, size: Math.max(0.001, q.size), press: 1, lamp: q.lamp })), // on their blocks
        ];
        four('uPin', pins.flatMap((q) => [...q.at, q.z + tip * q.size * q.press, q.lamp]));
        two('uPinS', pins.flatMap((q) => [q.size / Math.sqrt(q.press), q.size * q.press]));
        turned('uPinM', [town.pin.roll, 0].flatMap((roll) => mul(rot(VIEW, roll), rot([-1, 0, 0], LEAN)).flat()));
      }

      const unit = h / tall;
      /** Where a place on the table is in the window. What is further away is drawn a little smaller. */
      const on = ([x, y_]: Pair, seen: number) => {
        const near = (far / (far - (y_ - s.look[1]) * VIEW[1])) * unit;
        return { x: w / 2 + (x - s.look[0]) * near, y: h / 2 - (y_ - s.look[1]) * FLAT * near, seen };
      };
      const spotsNow = [...s.friends, s.die].map((q): Pair => {
        const { x, y: y_ } = on([q.x, q.y], 1);
        return [x, y_ - q.z * Math.cos(TILT) * unit];
      });
      const now: Pair[] = [...spotsNow, [-s.look[0] * unit, s.look[1] * FLAT * unit], [-s.look[0] * unit, s.look[1] * FLAT * unit - (town?.pin.z ?? 0) * Math.cos(TILT) * unit]];
      const long = ((canvas.width / w) * SHUTTER) / Math.max(4, ms);
      // The friends half as much: their faces are what one follows.
      two('uVel', now.flatMap(([x, y_], i) => (before ? [x - before[i][0], before[i][1] - y_].map((v) => v * long * (i < 4 ? 0.5 : 1)) : [0, 0])));
      before = now;
      gl.bindFramebuffer(gl.FRAMEBUFFER, film);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(motion);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.useProgram(program);

      return {
        dark: s.dark, type: b.type * unit, field: b.field * unit,
        line: h / 2 - b.line * unit, lines: s.lines,
        icons: [b.none[0], b.none[3], b.way[6]].map((q) => on(q, s.icons)),
        pin: town ? town.light === 16 : false,
        idle: s.friends.flatMap((f, who) => {
          const { x, y: y_ } = on([f.x, f.y], 1);
          return f.still && x > 0 && x < w && y_ > 0 && y_ < h ? [{ who, bored: f.bored }] : [];
        }),
      };
    },
    drop: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  };
}
