// Story 2: the die counts people. The board is a big die face: every number the die shows opens that many pips, and a friend fills each. At four the door opens and all four jump onto the die, one on every pip.
{
  const { C, mix, smooth, clamp, blend, rot, mul, dieTurn } = SIX;
  const NB = ' ', Q = Math.PI / 2;
  /** Values between moments, eased: [[time, value], …]. */
  const key = (t, k) => { let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++; return mix(k[i][1], k[i + 1][1], smooth(k[i][0], k[i + 1][0], t)); };

  // the moments of the story, in window heights
  const OUT = [.12, .74, 1.40], IN = [.52, 1.14, 2.66]; // a line leaves, the next one comes
  const TOSS = [[.14, .40], [.76, 1.02], [1.42, 1.70]], LAND = TOSS.map(([a, b]) => mix(a, b, .74)), OPEN = [1.90, 2.08];
  const COME = [[], [.36, .56], [.98, 1.18], [1.66, 1.88]]; // when each friend arrives
  const EXIT = [1.98, 2.04, 2.10, 2.16], HOP = [.13, .16]; // through the door, then up onto the die
  const GO = [2.46, 2.70], BURST = [2.63, 2.66, 2.69, 2.72]; // the die jumps away with all four; where it lands, one ring for each of them

  // `door` is the side of the board the way out is on: to the left on a desk, down on a phone
  const wide = { room: 2.75, gate: 1.55, home: 1.36, size: 1.38, die: 2.75, spots: [[-7.45, -3.1], [-7.2, -3.1], [-6.9, -3.1], [-6.8, -3.1]], away: [-2.5, 0], door: (out, side) => [-out, side], from: 6.6, look: [[-3.3, -.45], [-12.05, -2.3]], tall: [8.5, 7.5], need: [13.6, 12], bands: [1.8, .25] };
  const phone_ = { room: 2.42, gate: 1.4, home: 1.2, size: 1.24, die: 2.4, spots: [[-1.15, -6], [-.3, -6], [.55, -6], [0, -6]], away: [0, -2.75], door: (out, side) => [side, -out], from: 5, look: [[0, -1.35], [0, -10.75]], tall: [12.2, 11], need: [6.1, 5.5], bands: [1.6, .27] };

  // the die's faces 1, 2, 3, 4 at rest, turned so that the front shows a low number; the turn between two of them is one axis and one angle, so it never jumps
  const SPIN = -.2, REST = [[1, 0], [2, 2], [3, 2], [4, 1]].map(([f, k]) => dieTurn(f, [1, 0], 0, SPIN + k * Q));
  const between = (A, B) => {
    const T = B[0].map((_, j) => B.map((r) => r[j])), R = mul(A, T), a = Math.acos(clamp((R[0][0] + R[1][1] + R[2][2] - 1) / 2, -1, 1));
    const n = Math.abs(a - Math.PI) < .01 ? [0, 1, 2].map((i) => { const j = [0, 1, 2].reduce((m, q) => (R[q][q] > R[m][m] ? q : m), 0); return R[i][j] + (i === j ? 1 : 0); }) : [R[2][1] - R[1][2], R[0][2] - R[2][0], R[1][0] - R[0][1]];
    return n[1] > 0 ? [n.map((v) => -v), Math.PI * 2 - a] : [n, a]; // always tumble to the right
  };
  const TURNS = [0, 1, 2].map((i) => between(REST[i], REST[i + 1]));

  /** One jump, t 0 to 1: crouch, fly, land. How far, how high, how squashed. */
  const jump = (t) => { const go = clamp((t - .2) / .56); return { go, up: 4 * go * (1 - go), squash: key(t, [[0, 1], [.16, .78], [.28, 1.13], [.5, 1], [.7, 1.08], [.8, .76], [.91, 1.05], [1, 1]]) }; };

  SIX.variant({
    id: 2, name: 'Der Würfel zählt Leute',
    copy: [`Freitagabend.\nAllein raus?\n[[Eher${NB}nicht.]]`, 'Zu zweit?\nSchon\n[[besser.]]', 'Zu dritt?\nKeiner weiß,\n[[wohin.]]', `Zu viert.\nMit mitda\n[[geht’s${NB}raus.]]`],
    marks: [C.flamingo, C.flamingo, C.flamingo, C.ink], markTexts: [C.ink, C.ink, C.ink, C.flamingo],
    lines: {
      wide: [0, 1, 2].map(() => ({ at: [-6.55, 2.75], width: 6.6, high: 3.6, size: .84 })).concat({ at: [-14.95, -1.6], width: 5.2, high: 3.8, size: .92 }),
      phone: [0, 1, 2].map(() => ({ at: [0, 4.75], width: 5.6, high: 3.2, size: .7 })).concat({ at: [0, -13.5], width: 4.8, high: 3.4, size: .76 }),
    },
    length: 3, beats: [.04, .67, 1.30, 2.95],
    // uV: 0-3 lamps, 4 door angle, 5-9 pips (middle, yellow, orange, green, violet), 10-13 bands, 14 light out of the door, 15 phone
    ground: `
      vec3 ground(vec2 p,float px){vec3 g=uGround;bool ph=uV[15]>.5;float R=ph?${phone_.room}:${wide.room},W=ph?${phone_.gate}:${wide.gate},H=ph?${phone_.home}:${wide.home};
        vec2 e=ph?vec2(-p.y,p.x):vec2(-p.x,p.y);
        g=mix(g,uField,aa(length(e-vec2(R,0))-uV[14],px)*step(.01,uV[14]));
        vec2 dc=ph?vec2(${phone_.spots[3].map((v, k) => v + phone_.away[k])}):vec2(${wide.spots[3].map((v, k) => v + wide.away[k])});
        for(int i=0;i<4;i++)if(uV[10+i]>.01)g=mix(g,uSoft[i],aa(tile(p,dc,vec2(uV[10+i]),min(uV[10+i],.62+.3*max(uV[10+i]-1.7,0.))),px));
        g=mix(g,uPlate,aa(tile(p,vec2(0),vec2(R),.8),px));
        const vec2 h[5]=vec2[5](vec2(0),vec2(-1,1),vec2(1,-1),vec2(-1,-1),vec2(1,1));
        for(int i=0;i<5;i++)if(uV[5+i]>.01)g=mix(g,INK,aa(disc(p,h[i]*H+vec2(0,.1),uV[5+i]*H*.62),px));
        for(int s=0;s<2;s++){float m=s==0?1.:-1.;vec2 q=vec2(e.x-R,e.y*m+W);float c=cos(uV[4]),n=sin(uV[4]);q=vec2(c*q.y+n*q.x,c*q.x-n*q.y);
          g=mix(g,INK,aa(tile(q,vec2(W*.5-.03,0),vec2(W*.5-.03,.36),.24),px));
          for(int j=0;j<2;j++){int k=s==0?j:3-j;vec2 b=vec2(W*(.26+.48*float(j)),0);g=mix(g,vec3(.42,.20,.33),aa(disc(q,b,.2),px));if(uV[k]>.01)g=mix(g,uBody[k],aa(disc(q,b,.25*uV[k]),px));}}
        return g;}`,
    draw(y, phone, aspect) {
      const L = phone ? phone_ : wide, h = L.home, top = L.die * 1.04;
      const full = [1, 2, 3].reduce((n, j) => n + smooth(LAND[j - 1], COME[j][1], y), 0);
      const step = (list) => { const i = Math.min(2, Math.floor(full)); return blend(list[i], list[i + 1], full - i); };

      // the die: tossed three times, then it waits outside with the four up
      const i = Math.max(0, TOSS.findLastIndex(([a]) => y >= a)), t = clamp((y - TOSS[i][0]) / (TOSS[i][1] - TOSS[i][0])), [axis, angle] = TURNS[i], [a, b] = [L.spots[i], L.spots[i + 1]];
      const air = clamp((t - .16) / .58), hop = clamp((t - .74) / .2), go = air * .9 + clamp((t - .74) / .26) * .1;
      const turn = t < .2 ? key(t, [[0, 0], [.14, -.05], [.2, 0]]) : 1 - (1 - clamp((t - .2) / .76)) ** 1.6;
      const die = { size: L.die, x: mix(a[0], b[0], go), y: mix(a[1], b[1], go), z: 4 * air * (1 - air) * (i === 2 ? 3 : 2.2) + 4 * hop * (1 - hop) * .28, turn: mul(rot(axis, angle * (1 - turn)), REST[i + 1]) };
      // a tumbling cube rests on its lowest corner, never in the table
      die.z += die.size * (.35 * die.turn[2].reduce((n, v) => n + Math.abs(v), 0) + .17 - .52);

      // every jump of every friend: [from when, to when, to where, how high, size there]
      const [dx, dy] = L.spots[3], o = .245 * L.die * 1.04, c = Math.cos(SPIN), s = Math.sin(SPIN), pip = ([u, v]) => [dx + o * (c * u - s * v), dy + o * (s * u + c * v), top];
      // who goes first and to which pip: the pips far from the door first, so nobody jumps through anybody
      const PIP = [[-1, 1], [1, -1], [-1, -1], [1, 1]], TURN = phone ? [2, 1, 0, 3] : [1, 2, 0, 3], SIDE = PIP.map(([u, v]) => (phone ? u : v));
      const out = (j) => { const at = EXIT[TURN[j]], [ox, oy] = L.door(L.room + .1, SIDE[j] * L.gate * .5); return [[at, at + HOP[0], [ox, oy, 0], .9], [at + HOP[0], at + HOP[0] + HOP[1], pip(PIP[j]), 1.5, L.die * .415]]; };
      const FRIENDS = [
        [[0, 0], [[LAND[0] + .02, .50, [-h, h, 0], .7], ...out(0)]],
        [[L.from, -1], [[...COME[1], [h, -h, 0], 2.2], ...out(1)]],
        [[-1.2, 11], [[...COME[2], [0, 0, 0], 2], [LAND[2] + .02, 1.88, [-h, -h, 0], .7], ...out(2)]],
        [[L.from, 2], [[...COME[3], [h, h, 0], 2.2], ...out(3)]],
      ];
      const thump = LAND.reduce((n, l) => { const q = clamp((y - l) / .1); return n + 4 * q * (1 - q) * .22; }, 0);
      const friends = FRIENDS.map(([at, hops], j) => {
        const f = { x: at[0], y: at[1], z: 0, squash: 1, size: j && y <= COME[j][0] ? 0 : L.size, roll: 0, lookX: 0, lookY: 0 };
        let flying = false;
        for (const [from, to, [tx, ty, tz], high, size] of hops) {
          if (y <= from) break;
          const q = jump((y - from) / (to - from)); f.roll += clamp((f.x - tx) * -.05, -.25, .25) * q.up;
          f.x = mix(f.x, tx, q.go); f.y = mix(f.y, ty, q.go); f.z = mix(f.z, tz, q.go) + q.up * high; f.squash = q.squash; if (size) f.size = mix(f.size, size, q.go); flying ||= y < to;
        }
        if (!flying && f.size) f.z += thump;
        return f;
      });
      // the big one: all four duck, then the die takes them with it
      const ride = jump(clamp((y - GO[0]) / (GO[1] - GO[0])));
      die.x += L.away[0] * ride.go; die.y += L.away[1] * ride.go; die.z += ride.up * 1.1;
      if (y > GO[0]) friends.forEach((f, j) => { f.x += L.away[0] * ride.go; f.y += L.away[1] * ride.go; f.z += ride.up * 1.35; f.squash = ride.squash; f.roll += PIP[j][0] * .07 * ride.go; });
      // where they look: at the die in the air, at whoever arrives, at the door, and at the end at us
      const watch = (from, to, u, v) => smooth(from, from + u, y) * (1 - smooth(to - v, to, y)), [gx, gy] = L.door(L.room + 1, 0);
      friends.forEach((f, j) => {
        const see = [[die, Math.max(...TOSS.map(([from], k) => watch(from - .02, LAND[k] + .06, .05, .04)))], [{ x: gx, y: gy, z: 0 }, watch(1.86, 2.14, .04, .06)]];
        for (let k = 1; k < 4; k++) if (k !== j) see.push([friends[k], watch(COME[k][0] + .02, COME[k][1] + .04, .05, .06)]);
        for (const [q, w] of see) { const ex = q.x - f.x, ey = (q.y - f.y) * .76 + ((q.z ?? 0) - f.z) * .65, l = Math.max(1.2, Math.hypot(ex, ey)); f.lookX += ex / l * w; f.lookY += ey / l * w; }
        const lost = watch(1.18, 1.46, .06, .06), [lx, ly] = [[-1, .5], [1, .8], [-.6, -1], [0, 0]][j]; f.lookX += lx * lost; f.lookY += ly * lost; // three of them, three directions
        f.lookX = clamp(f.lookX, -1, 1); f.lookY = clamp(f.lookY, -1, 1);
        f.wow = LAND.some((l) => y > l - .03 && y < l + .07) || (y > OPEN[0] + .02 && y < 2.04) || (y > GO[0] + .06 && y < GO[1] - .04) ? 1 : 0;
      });
      // alone: slumped, looking at the door that stays shut
      const low = 1 - smooth(.12, .2, y); friends[0].squash *= mix(1, .86, low); friends[0].lookX += (phone ? 0 : -.8) * low; friends[0].lookY -= (phone ? .9 : .35) * low;

      const pan = .42 * smooth(2.02, 2.42, y) + .58 * smooth(GO[0] + .02, GO[1], y), pop = (from) => key(y, [[from, 0], [from + .07, 1.14], [from + .12, 1]]), gone = (from) => 1 - smooth(from, from + .07, y);
      const leave = (j) => gone(EXIT[TURN[j]] + .03);
      return {
        look: [0, 1].map((k) => mix(L.look[0][k], L.look[1][k], pan)), tall: mix(Math.max(L.tall[0], L.need[0] / aspect), Math.max(L.tall[1], L.need[1] / aspect), pan),
        night: mix(.3, 0, full / 3), ground: step([C.night, blend(C.night, C.plum, .5), C.plum, C.plum]), field: C.flamingo, plate: step([blend(C.plum, C.flamingo, .55), C.flamingo, C.soft, C.white]),
        text: y > 2 ? C.ink : C.soft, soft: [C.yellowSoft, C.orangeSoft, C.greenSoft, C.violetSoft], friends, die,
        show: [0, 1, 2, 3].map((k) => [(k ? smooth(IN[k - 1], IN[k - 1] + .1, y) : 1) * (k < 3 ? 1 - smooth(OUT[k] + .01, OUT[k] + .08, y) : 1), (k ? smooth(IN[k - 1] + .04, IN[k - 1] + .15, y) : 1) * (k < 3 ? 1 - smooth(OUT[k] - .03, OUT[k] + .06, y) : 1)]),
        v: [1, ...[1, 2, 3].map((j) => pop(COME[j][1] - .05)), key(y, [[OPEN[0], 0], [OPEN[1], Math.PI]]),
          Math.max(gone(LAND[0] + .02), pop(LAND[1]) * gone(LAND[2] + .02)), pop(LAND[0]) * leave(0), pop(LAND[0]) * leave(1), pop(LAND[2]) * leave(2), pop(LAND[2]) * leave(3),
          ...[0, 1, 2, 3].map((k) => key(y, [[BURST[k], 0], [BURST[k] + .1, 1.06], [BURST[k] + .16, 1]]) * (L.bands[0] + (3 - k) * L.bands[1])),
          30 * smooth(OPEN[0] + .04, 2.4, y) ** 1.6, phone ? 1 : 0],
      };
    },
  });
}
