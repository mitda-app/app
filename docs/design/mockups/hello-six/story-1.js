// Story 1, "Einer nach dem anderen": one of four is home. The die counts the people (1, 2, 3), every throw brings one more.
// At three the light goes down; then the six, the fourth, light, and all of them leave. The camera stays put until they get out.
{
  const { C, mix, smooth, clamp, rot, mul, dieTurn, rgb } = SIX;
  const D = 1.3, BIG = 1.74, GATE = -3.8, STEP = 1.75; // half the way between two spots, a friend's size, the field in front of the house
  const SEAT = -.6; // a friend is drawn a little behind its middle: this puts it into the spot
  const HOME = [[-D, D + SEAT], [D, D + SEAT], [-D, -D + SEAT], [D, -D + SEAT]];
  const vec = (h) => `vec3(${[1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(4))})`;
  /** 0 → 1 → 0 between a and b, the peak early. */
  const kick = (a, b, y) => { const t = clamp((y - a) / (b - a)); return Math.sin(Math.PI * Math.sqrt(t)); };
  const out = (a, b, y) => 1 - (1 - clamp((y - a) / (b - a))) ** 3;

  // A throw turns the die from one face to the next about one axis, so no face ever jumps.
  const AXIS = [.3, .95, 0]; // rolls to the right, towards the house
  const throwTo = (from, face) => {
    let best = { fit: -9 };
    for (let spin = -.7; spin < .7; spin += .02) {
      const q = mul(dieTurn(face, [1, 0], 0, spin), from[0].map((_, j) => from.map((r) => r[j]))), a = Math.acos(clamp((q[0][0] + q[1][1] + q[2][2] - 1) / 2, -1, 1));
      const ax = [q[2][1] - q[1][2], q[0][2] - q[2][0], q[1][0] - q[0][1]].map((n) => n / (2 * Math.sin(a))), fit = ax[0] * AXIS[0] + ax[1] * AXIS[1];
      if (Math.abs(fit) > best.fit) best = { fit: Math.abs(fit), ax: ax.map((n) => n * Math.sign(fit)), a: (fit > 0 ? a : 2 * Math.PI - a) + 2 * Math.PI };
    }
    return (t) => mul(rot(best.ax, best.a * t), from);
  };
  const one = dieTurn(1, [1, 0], 0, .3), two = throwTo(one, 2), three = throwTo(two(1), 3), six = throwTo(three(1), 6);
  const THROWS = [[.12, .34, two], [.74, .96, three], [1.5, 1.74, six]];

  /** A way in hops: stops = [x, y], times = [take-off, landing] of each hop, high = how high. */
  const travel = (y, stops, times, high) => {
    let [x, py] = stops[0], z = 0, squash = 1;
    times.forEach(([a, b], i) => {
      const t = clamp((y - a) / (b - a)), [p, q] = [stops[i], stops[i + 1]];
      if (t > 0) { x = mix(p[0], q[0], t); py = mix(p[1], q[1], t); }
      z += 4 * high[i] * t * (1 - t); squash += .13 * Math.sin(Math.PI * t) - (i > 1 ? .14 : .2) * kick(b, b + .07, y) - .14 * kick(a - .035, a + .012, y);
    });
    return { x, y: py, z, squash };
  };

  SIX.variant({
    id: 1, name: 'Einer nach dem anderen',
    copy: ['Freitagabend.\nDu willst\n[[raus.]]', 'Lena\nist dabei.\nNur [[wohin?]]', 'Max\nsagt „egal“.\nAlso [[Sofa?]]', 'Jule weiß,\n[[wohin.]]', 'Mit mitda\nkommt ihr [[raus.]]'],
    marks: [C.white, C.white, C.flamingo, C.white, C.ink], markTexts: [C.ink, C.ink, C.ink, C.ink, C.flamingo],
    lines: {
      wide: [...Array.from({ length: 4 }, () => ({ at: [-6.6, 1.55], width: 7.1, high: 4.8, size: .9 })), { at: [0, -14.95], width: 11, high: 3.2, size: 1.12, center: true }],
      phone: [...Array.from({ length: 4 }, () => ({ at: [0, 5.75], width: 5.7, high: 3.8, size: .71 })), { at: [0, -16], width: 5.4, high: 3.6, size: .8, text: 'Mit mitda\nkommt ihr\n[[raus.]]' }],
    },
    length: 3, beats: [.04, .67, 1.42, 2.08, 2.95],
    // uV: 0 light's radius, 1 its soft edge, 2-3 its middle, 4-7 the place outside (y, half width, half height, corner), 8 last y of the way out, 9 how far the way out has opened, field by field, 10 how far the rings outside have spread
    ground: `vec3 dusk(vec3 day,vec3 dark,float n){vec3 m=${vec(C.plum)};return n<.5?mix(day,mix(m,dark,.15),n*2.):mix(mix(m,dark,.15),dark,n*2.-1.);}
      vec3 ground(vec2 p,float px){float n=smoothstep(uV[0]-uV[1],uV[0]+uV[1],length(p-vec2(uV[2],uV[3])));
      vec3 g=dusk(${vec(C.flamingo)},${vec(C.night)},n),plate=dusk(${vec(C.soft)},${vec(C.plateNight)},n),field=dusk(${vec(C.paper)},${vec(C.plateNight)},n);
      if(uV[10]>.001)for(int i=3;i>=0;i--){float w=uV[10]*float(i+1);g=mix(g,uSoft[(i*3+1)%4],aa(tile(p,vec2(0,uV[4]),vec2(uV[5],uV[6])+w,uV[7]+w),px)*min(uV[10]*20.,1.));}
      g=mix(g,field,aa(tile(p,vec2(0,uV[4]),vec2(uV[5],uV[6]),uV[7]),px));
      g=mix(g,plate,aa(tile(p,vec2(0),vec2(2.72),.95),px));
      int w=(p.x>0.?1:0)+(p.y>0.?0:2);vec2 c=sign(p)*${D.toFixed(2)};vec3 well=dusk(uSoft[w],mix(${vec(C.wellNight)},uBody[w],w==3?.34:.1),n);
      float d=disc(p,c,1.04);g=mix(g,well,aa(d,px));
      g=mix(g,mix(well,mix(uBody[w],${vec(C.night)},n*.6),.3),aa(max(d,-disc(p,c-vec2(-.06,.11),1.02)),px));
      vec2 q=vec2(max(floor(p.x/${STEP}+.5)*${STEP},0.),${GATE.toFixed(1)});g=mix(g,field,aa(disc(p,q,.68),px));
      q=vec2(0,${GATE.toFixed(1)}-floor((${GATE.toFixed(1)}-p.y)/${STEP}+.5)*${STEP});if(q.y<${GATE.toFixed(1)}&&q.y>uV[8]){float k=clamp(uV[9]-(${GATE.toFixed(1)}-q.y)/${STEP}+1.,0.,1.);g=mix(g,field,aa(disc(p,q,.68*k),px)*step(.01,k));}
      return g;}`,
    draw(y, phone, aspect) {
      const go = smooth(2.26, 2.78, y), tall = mix(Math.max(phone ? 12.2 : 8.7, (phone ? 6.1 : 13.9) / aspect), Math.max(phone ? 12.2 : 8.2, (phone ? 6.1 : 13) / aspect), go);
      const look = phone ? [0, mix(.75, -11.7, go)] : [mix(-3.55, 0, go), mix(-.45, -12.5, go)], edge = (phone ? 0 : -3.55) + tall * aspect / 2 + 1.3;
      // the ways in: from the street over the field at the gate to the free spot
      const F1 = [STEP, GATE], F0 = [0, GATE], from = [Math.max(edge, 4.2), GATE];
      const LAND = [0, .56, 1.16, 1.94]; // when each one is in
      const END = phone ? [[-1.13, -10.35], [1.13, -10.35], [-1.13, -12.75], [1.13, -12.75]] : [[-1.1, -11.25], [1.1, -11.25], [-3.3, -11.25], [3.3, -11.25]];
      const friends = HOME.map(([hx, hy], i) => {
        const l = LAND[i], first = i ? travel(y, hx < 0 ? [from, F1, F0, [hx, hy]] : [from, [STEP * 2, GATE], F1, [hx, hy]], [[l - .24, l - .165], [l - .155, l - .095], [l - .085, l]], [.9, .7, 1.5]) : { x: hx, y: hy, z: 0, squash: 1 };
        const f = { ...first, size: i && y < l - .24 ? 0 : BIG, roll: 0, lookX: 0, lookY: 0, wow: 0, shut: 0 };
        // everyone who is there feels a landing: a small jump, a lean away, a look
        LAND.forEach((t, j) => { if (j && j > i) { const k = kick(t, t + .11, y); f.z += .22 * k; f.squash += .05 * k; f.roll += .13 * k * Math.sign(HOME[j][0] - hx || .001) * (HOME[j][0] === hx ? 0 : 1); } });
        return f;
      });
      const [du, lena, max, jule] = friends;
      const glance = (f, x, z, w) => { f.lookX = mix(f.lookX, x, w); f.lookY = mix(f.lookY, z, w); };
      // alone: he looks at the empty spots; every throw and every arrival draws the eyes
      glance(du, 1.5, -.8, 1); du.squash -= .08 * (1 - smooth(LAND[1] - .02, LAND[1] + .06, y));
      THROWS.forEach(([a, b], n) => friends.forEach((f, i) => { if (i <= n) glance(f, i === 1 ? -1.6 : -.6, -1.7, smooth(a, a + .05, y)); }));
      glance(du, 1.8, .1, smooth(.4, .5, y) * (1 - smooth(.74, .79, y))); glance(lena, -1.8, .1, smooth(.56, .62, y) * (1 - smooth(.74, .79, y)));
      // three: Max tips over, du sinks, Lena looks at the spot that is still free
      const tired = smooth(1.17, 1.29, y) * (1 - smooth(1.72, 1.8, y));
      max.roll += 1.12 * tired; max.shut = tired > .55 ? 1 : 0; du.squash -= .13 * tired; du.roll += .16 * tired; du.shut = tired > .8 ? 1 : 0;
      lena.squash -= .06 * tired; glance(lena, .2, -1.8, tired);
      // four: all look at her, then the big way out in step
      const four = smooth(1.86, 1.94, y); glance(du, 1.2, -1.3, four); glance(lena, 0, -1.6, four); glance(max, 1.8, 0, four); glance(jule, -1.5, .9, four);
      friends.forEach((f, i) => {
        if (y > 1.74 && y < 1.98 && i < 3) f.wow = 1;
        const late = [.03, .045, 0, .015][i], [hx, hy] = HOME[i], [ex, ey] = END[i], at = (k) => [mix(hx, ex, k * k) * (phone ? 1 : mix(.92, 1, k)), mix(hy, ey, k)];
        const t0 = 2.2 + late, w = .15, way = travel(y, [[hx, hy], at(.36), at(.7), [ex, ey]], [0, 1, 2].map((k) => [t0 + k * (w + .012), t0 + k * (w + .012) + w]), [1.9, 1.8, 1.8]);
        if (y > t0 - .04) { f.x = way.x; f.y = way.y; f.z += way.z; f.squash += way.squash - 1; f.wow = y > t0 && y < t0 + 3 * w + .05 ? 1 : 0; }
        const side = Math.sign(ex); glance(f, 0, .3, smooth(2.2, 2.3, y)); glance(f, -side * (Math.abs(ex) > 1.5 || phone ? 1.3 : -.9), .2, smooth(2.7, 2.8, y));
        f.roll += side * (Math.abs(ex) > 1.5 || phone ? .13 : .04) * smooth(2.68, 2.78, y);
      });
      // the die: thrown up from its place, one bounce, still
      let turn = one, dz = 0, dx = 0; for (const [a, b, f] of THROWS) if (y > a) { const t = clamp((y - a) / (b - a)); turn = f(1 - (1 - Math.min(1, t / .97)) ** 1.35); dz = t < .7 ? (phone ? 1.9 : 1.1) * 4 * (t / .7) * (1 - t / .7) : .3 * 4 * ((t - .7) / .3) * (1 - (t - .7) / .3); dz += .16 * Math.sin(Math.PI * t); dx += 1.7 * (1 - (1 - t) ** 1.5); }
      // on the phone it lies where they all want through: it rolls out of their way
      const off = phone ? smooth(2.1, 2.27, y) : 0; if (off) { turn = mul(rot([0, 1, 0], -2.6 * off), turn); dx = -2.6 * off; dz += .22 * Math.abs(Math.sin(5.2 * off)); }
      const die = { x: phone ? -1.95 + (off && dx) : -8.75 + dx, y: phone ? -4.5 : -3.35, z: dz, size: phone ? 1.12 : 1.5, turn };
      // light: closes on the spot that is still empty, opens again from the six
      const lit = y > 1.6, R = lit ? mix(-2, 28, smooth(1.7, 1.92, y) ** 1.5) : mix(18, -1.2, smooth(1.07, 1.29, y));
      const night = .85 * smooth(1.13, 1.29, y) * (1 - smooth(1.72, 1.8, y));
      const ring = clamp(1 - Math.cos(2.6 * Math.PI * clamp((y - 2.69) / .17) / 1.3) * (1 - clamp((y - 2.69) / .17)) ** 1.5, 0, 1.2);
      const seen = (a, b, c, d) => [smooth(a, a + .07, y) * (1 - smooth(d - .07, d, y)), out(b, c, y) * (1 - smooth(d - .1, d - .02, y))];
      return {
        look, tall, night, friends, die, text: y > 1.13 && y < 1.68 ? C.soft : C.ink, soft: [C.yellowSoft, C.orangeSoft, C.greenSoft, C.violetSoft],
        show: [seen(-2, -2, -1, .38), seen(.42, .5, .6, 1.08), seen(1.19, 1.26, 1.35, 1.64), seen(1.87, 1.92, 2.02, 2.28), seen(2.72, 2.78, 2.88, 9)],
        v: [R, 1.1, lit ? die.x : D, lit ? die.y : -D, phone ? -11.3 : -10.9, phone ? 2.4 : 4.75, phone ? 2.4 : 1.4, 1.4, -7.4, 2 * smooth(2.12, 2.34, y) * (phone ? 1 : 1 - smooth(2.56, 2.72, y)), (phone ? .14 : .22) * ring],
      };
    },
  });
}
