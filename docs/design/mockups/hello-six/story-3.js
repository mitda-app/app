// Unterwegs: no house, only the way. Du sets off alone, Lena joins at a fork nobody can read, the way ends on Max's sofa. mitda knows where to: a way
// lights up from the sofa to tonight's place: a six, six hops, Jule comes from the other side, four at one table. The die always shows what is then hopped: 4, 3, 6.
{
  const { C, mix, smooth, clamp, blend, rot, mul, dieTurn } = SIX;
  const FLAT = .758; // the table is seen at an angle: all places below are written as they look on screen, G() lays them on the table
  const G = ([x, y]) => [x, y / FLAT], add = ([a, b], [c, d]) => [a + c, b + d];

  // One board per screen. way 0-7: start, …, 4 = beside Lena, 5 = the fork (Lena), 6 and 7 towards the sofa. none: the two ways that end in nothing. go: the lit way. jule: hers.
  const plan = (b) => {
    const finish = b.finish.map((q) => add(b.look[4], q)), jule = b.jule.map((q) => add(b.look[4], q)), place = add(b.look[4], b.place);
    return { ...b, way: b.way.map(G), none: b.none.map(G), go: finish.map(G), jule: jule.map(G), place: G(place), sofa: G(b.sofa), look: b.look.map(G), die: b.die.map((q, i) => G(add(b.look[i], q))) };
  };
  const WIDE = plan({
    size: 1.35, r: .86, seat: 1.62, order: [-1, 0, 1], big: 3.6, tall: 8.2, across: 13.1,
    look: [[0, 0], [8.2, -.3], [11.4, -6.2], [15.4, -8.6], [23.2, -13.9]],
    way: [[-4.7, -1.45], [-2.4, -2.1], [0, -2.25], [2.4, -1.85], [4.8, -1.15], [7.55, -.95], [9.1, -2.75], [11.2, -3.35]],
    none: [[10.55, .9], [12.2, 1.95], [13.7, 2.6], [10.6, -.95], [12.6, -.8], [14.3, -.4]],
    sofa: [14.6, -6.3], finish: [[-8.4, 5.05], [-6.6, 4.15], [-4.6, 3.45], [-2.5, 3.05], [-.4, 2.6]], jule: [[9.6, 3.9], [7.7, 3.4], [5.75, 2.75]], place: [2.75, -.35],
    die: [[4.3, 1.55], [-2.3, -2.7], [.95, -2.35], [-4.75, 1], [-1.75, -2.2]],
  });
  const PHONE = plan({
    size: 1.2, r: .78, seat: 1.46, order: [1, 0, -1], big: 2.85, tall: 12.2, across: 6.1,
    look: [[0, 0], [5.4, -3.6], [7.6, -12.55], [7.6, -12.25], [8.6, -21.9]],
    way: [[-1.6, .1], [.35, -.35], [1.5, -1.75], [1.75, -3.45], [3.4, -4.2], [5.2, -4.75], [5.55, -6.5], [7.3, -7.3]],
    none: [[6.95, -3.75], [8.35, -3], [9.4, -2.4], [7.1, -5.5], [8.8, -5.9], [10.1, -6]],
    sofa: [7.6, -11], finish: [[.7, 8.5], [-.9, 7.8], [-2.55, 6.95], [-2.4, 5.62], [-.85, 4.6]], jule: [[5.2, 6.2], [3.3, 5.2], [1.6, 4.3]], place: [0, 1.6],
    die: [[-1.35, -2.7], [-1.75, -2.8], [2.1, -.6], [-1.9, -.9], [-2.15, -1.15]],
  });
  const seats = (b) => b.order.map((k) => [b.sofa[0] + k * b.seat, b.sofa[1] - .1]); // du, Lena, Max
  const TABLE = [[.27, .42], [-.27, .42], [-.66, .0], [.66, .0]], chairs = (b) => TABLE.map(([x, y]) => [b.place[0] + x * b.big, b.place[1] + y * b.big]);

  // Every friend is a list of hops [start, end, from, to, height]; before the first it stands, after the last it stays.
  const chain = (t0, hop, stops, gap = 0) => stops.slice(1).map((to, i) => { const from = stops[i], far = Math.hypot(to[0] - from[0], to[1] - from[1]); return [t0 + i * (hop + gap), t0 + i * (hop + gap) + hop, from, to, .45 + far * .22]; });
  const HOP = .075, OFF = 2.2;
  const script = (b, phone) => {
    const s = seats(b), c = chairs(b), w = b.way;
    const late = phone ? .3 : 1.2; // on the phone the others first move up on the sofa
    return [
      [...chain(.24, .078, w.slice(0, 5)), ...chain(.93, .082, [w[4], w[5], w[6], w[7], s[0]]), ...chain(OFF, HOP, [s[0], ...b.go, c[0]])],
      [...chain(.87, .082, [w[5], w[6], w[7], s[1]]), ...chain(OFF + late * HOP, HOP, [s[1], ...(phone ? [s[0]] : []), ...b.go, c[1]])],
      [...chain(OFF + late * 2 * HOP, HOP, [s[2], ...(phone ? [s[1], s[0]] : []), ...b.go, c[2]])],
      chain(2.57, .08, [...b.jule, c[3]]),
    ];
  };
  const track = (u, keys) => { let i = 1; while (i < keys.length - 1 && u > keys[i][0]) i++; return mix(keys[i - 1][1], keys[i][1], smooth(keys[i - 1][0], keys[i][0], u)); };
  const PRESS = [[0, 1], [.16, .84], [.34, 1.12], [.7, 1.04], [.86, .84], [1, 1]];
  const walk = (y, hops) => {
    let h = hops[0]; for (const k of hops) if (y >= k[0]) h = k;
    const [a, b, from, to, high] = h, u = clamp((y - a) / (b - a)), v = clamp((u - .14) / .72), e = mix(v, smooth(0, 1, v), .4);
    return { x: mix(from[0], to[0], e), y: mix(from[1], to[1], e), z: 4 * high * v * (1 - v), squash: track(u, PRESS), dir: to[0] - from[0], on: smooth(0, .15, u) * (1 - smooth(.8, 1, u)) };
  };
  const BOARD = { wide: { ...WIDE, hops: script(WIDE, false) }, phone: { ...PHONE, hops: script(PHONE, true) } };

  // The die really tumbles from one face to the next: it turns whole rounds along its way while the resting pose changes underneath, and its lowest corner touches the table.
  const turned = (A, B, t) => {
    const D = mul(B, A[0].map((_, i) => A.map((r) => r[i]))), a = Math.acos(clamp((D[0][0] + D[1][1] + D[2][2] - 1) / 2, -1, 1));
    return a < .001 ? B : mul(rot([D[2][1] - D[1][2], D[0][2] - D[2][0], D[1][0] - D[0][1]], a * t), A);
  };
  const roll = (from, to, f0, f1, t, rounds, size, high) => {
    const go = 1 - (1 - t) ** 2, dir = [to[0] - from[0], to[1] - from[1]], l = Math.hypot(...dir) || 1;
    const turn = mul(rot([-dir[1] / l, dir[0] / l, 0], go * rounds * Math.PI * 2), turned(dieTurn(f0), dieTurn(f1), smooth(0, .8, t)));
    const low = .17 + .35 * turn[2].reduce((n, v) => n + Math.abs(v), 0), jump = Math.abs(Math.sin(Math.PI * Math.sqrt(t) * 3)) * (1 - t) * high * smooth(0, .08, t);
    return { x: mix(from[0], to[0], go), y: mix(from[1], to[1], go), z: (low - .52) * size + jump, size, turn };
  };

  const glsl = (b) => [...b.way.map((q) => [...q, b.r]), ...b.none.map((q, i) => [...q, b.r * [1, .78, .5][i % 3]]), ...b.go.map((q) => [...q, b.r]), ...b.jule.slice(1).map((q) => [...q, b.r])].map((q) => `vec3(${q.map((n) => n.toFixed(3))})`).join();
  const two = (f) => `(uV[0]>.5?${f(BOARD.phone)}:${f(BOARD.wide)})`, at = ([x, y]) => `vec2(${x.toFixed(3)},${y.toFixed(3)})`, num = (n) => n.toFixed(3);

  SIX.variant({
    id: 3, name: 'Unterwegs',
    copy: ['Freitagabend.\nDu willst\n[[raus.]]', 'Lena auch.\nNur: [[wohin?]]', 'Dann halt\nzu Max aufs\n[[Sofa.]]', 'mitda weiß,\n[[wohin.]]', 'Zu viert\nraus. Mit\n[[mitda.]]'],
    marks: ['#FFFFFF', '#FFFFFF', '#FAC7E1', '#FFE9A3', '#FFE9A3'],
    lines: {
      wide: [{ at: G([-1.75, 1.6]), width: 8.4, high: 4.6, size: 1.12 }, { at: add(WIDE.look[1], G([-2.45, 1.95])), width: 7.6, high: 3.4, size: .92 }, { at: add(WIDE.look[2], G([-3.1, -.1])), width: 6.4, high: 4.2, size: .92 }, { at: add(WIDE.look[3], G([-2.95, -1.7])), width: 5.8, high: 4, size: .86 }, { at: add(WIDE.look[4], G([-3.55, .85])), width: 5.4, high: 4.6, size: .9 }],
      phone: [{ at: G([0, 3.25]), width: 5.7, high: 4.2, size: .78 }, { at: add(PHONE.look[1], G([0, 2.8])), width: 5.7, high: 3.2, size: .82 }, { at: add(PHONE.look[2], G([0, -2.55])), width: 5.7, high: 4.2, size: .82 }, { at: add(PHONE.look[3], G([0, 4.15])), width: 5.7, high: 3, size: .82 }, { at: add(PHONE.look[4], G([0, -3.2])), width: 5.7, high: 3, size: .71, text: 'Zu viert raus.\nMit [[mitda.]]' }],
    },
    length: 3, beats: [.08, .72, 1.42, 2.08, 2.96],
    // uV: 0 phone, 1 how dark the evening is, 2 the empty ways, 3 how far the lit way reaches (1 per field), 4 the place's light, 5 its lamps, 6 the old way
    ground: `const vec3 F[42]=vec3[42](${glsl(WIDE)},${glsl(PHONE)});
      const vec3 YS=vec3(1.,.914,.639),OS=vec3(1.,.827,.722),GS=vec3(.776,.941,.839),VS=vec3(.867,.816,1.),PL=vec3(.647,.275,.486),FL=vec3(.980,.780,.882),PA=vec3(1.,.988,.992),YE=vec3(.918,.702,.031),OR=vec3(.918,.345,.047),GR=vec3(.086,.639,.290),VI=vec3(.486,.227,.929);
      float pop(float t){t=clamp(t,0.,1.);float u=t-1.;return 1.+2.2*u*u*u+1.2*u*u;}
      float ask(vec2 q,float r){q.y*=.8;q/=r;vec2 c=q-vec2(0,.17);float d=abs(length(c)-.21)-.068;if(c.x<0.&&c.y<0.)d=min(length(c+vec2(.21,0))-.068,length(c+vec2(0,.21))-.068);
        d=min(d,length(vec2(q.x,max(abs(q.y+.10)-.07,0.)))-.068);return min(d,length(q-vec2(0,-.36))-.085)*r;}
      vec3 sofa(vec3 g,vec2 q,float s,float px){vec3 dark=mix(uGround,vec3(.647,.275,.486),.55),mid=mix(uGround,vec3(.647,.275,.486),.85),lite=mix(vec3(.647,.275,.486),FL,.22);float w=s*1.5;
        g=mix(g,uGround*.6,aa(tile(vec2(abs(q.x),q.y),vec2(w-.05,-1.62),vec2(.16,.3),.12),px));
        g=mix(g,dark,aa(tile(q,vec2(0,.85),vec2(w+.18,1.25),.6),px));g=mix(g,dark,aa(tile(q,vec2(0,-1.1),vec2(w+.2,.42),.25),px));
        for(int k=-1;k<=1;k++){vec2 c=vec2(float(k)*s,0);g=mix(g,mid,aa(tile(q,c+vec2(0,1.0),vec2(s*.5-.05,.85),.32),px));g=mix(g,lite,aa(tile(q,c+vec2(0,-.42),vec2(s*.5-.04,.72),.26),px));}
        return mix(g,mid,aa(tile(vec2(abs(q.x),q.y),vec2(w+.24,-.35),vec2(.34,1.18),.34),px));}
      vec3 ground(vec2 p,float px){int o=uV[0]>.5?21:0;vec3 g=uGround;
        vec2 pc=${two((b) => at(b.place))};float R=${two((b) => num(b.big))},L=uV[4];vec2 q=p-pc;float l=length(q);
        // the light of the place and of the way falls on the table
        g=mix(g,mix(PL,OR,.35),.62*L*exp(-max(l-R,0.)*.62));
        for(int i=14;i<19;i++){float t=clamp(uV[3]-float(i-14),0.,1.);if(t>0.)g=mix(g,PL,.5*t*exp(-max(length(p-F[o+i].xy)-F[o+i].z,0.)*1.7));}
        for(int i=0;i<21;i++){vec3 f=F[o+i];float t=1.,a=1.;vec3 c=uField;
          if(i==0)c=mix(uSoft[0],uField,.0);if(i==5)c=uSoft[1];
          if(i<8)a=uV[6];if(i>=8&&i<14){a=uV[2]*(1.-float((i-8)%3)*.27);}
          if(i>=14&&i<19){t=pop(uV[3]-float(i-14));c=YS;} if(i>=19){t=pop((uV[3]-5.2)*1.2-float(20-i)*.4);c=VS;}
          if(t<=0.)continue;g=mix(g,c,a*aa(length(p-f.xy)-f.z*t,px));
          if(i==8||i==11||i==6)g=mix(g,PL,uV[2]*aa(ask(p-f.xy,f.z*1.25),px));}
        vec2 sc=${two((b) => at(b.sofa))};float s=${two((b) => num(b.seat))};if(abs(p.x-sc.x)<4.&&abs(p.y-sc.y)<3.)g=sofa(g,p-sc,s,px);
        if(L>0.&&l<R+1.){float e=R*pop(L);g=mix(g,YS,aa(l-e,px));g=mix(g,mix(YS,PA,.62),aa(l-e*.86,px));
          float n=28.,a=(floor(atan(q.y,q.x)/6.28318*n)+.5)/n*6.28318;float k=fract(.25-a/6.28318+1.);g=mix(g,mix(mix(YS,YE,.35),YE,smoothstep(0.,.08,uV[5]*1.1-k)),aa(length(q-vec2(cos(a),sin(a))*e*.93)-.105*R/3.6,px));
          vec2 ch[4]=vec2[4](${TABLE.map(at)});vec3 cc[4]=vec3[4](mix(YS,YE,.35),OS,GS,VS);for(int i=0;i<4;i++)g=mix(g,cc[i],aa(length(q-ch[i]*e)-e*.235,px));
          vec2 tc=vec2(0,-.36)*e;float tr=.36*e;g=mix(g,PL,aa(length(q-tc+vec2(0,.05*e))-tr,px));g=mix(g,FL,aa(length(q-tc)-tr,px));
          vec2 gl[4]=vec2[4](vec2(.08,.19),vec2(-.13,.13),vec2(-.19,-.08),vec2(.21,-.02));vec3 gc[4]=vec3[4](YE,OR,GR,VI);
          for(int i=0;i<4;i++){float d=length(q-tc-gl[i]*e);g=mix(g,PA,aa(d-.078*e,px));g=mix(g,gc[i],aa(d-.055*e,px));}}
        return g;}`,
    draw(y, phone, aspect) {
      const b = BOARD[phone ? 'phone' : 'wide'], legs = [smooth(.22, .56, y), smooth(.86, 1.22, y), smooth(1.62, 1.92, y), smooth(2.22, 2.78, y)];
      const look = [0, 1].map((k) => legs.reduce((n, t, i) => n + t * (b.look[i + 1][k] - b.look[i][k]), b.look[0][k]));
      const dark = smooth(.94, 1.24, y), wake = smooth(1.7, 1.84, y), night = .72 * dark * (1 - wake);
      const ground = dark < .5 ? blend(C.flamingo, C.plum, dark * 2) : blend(C.plum, C.night, dark * 2 - 1);

      const dusk = (c) => { const pink = blend(c, C.plum, .55); return dark < .5 ? blend(c, pink, dark * 2) : blend(pink, C.plateNight, dark * 2 - 1); }; // through plum, never through grey

      const f = b.hops.map((h) => walk(y, h)), cheer = clamp((y - 2.85) / .1), up = cheer * (1 - cheer) * 4;
      const doze = [0, smooth(1.24, 1.34, y), 1].map((d, i) => d * (1 - smooth(1.72 + i * .03, 1.8 + i * .03, y)));
      const friends = f.map((k, i) => {
        const out = { size: b.size, x: k.x, y: k.y, z: k.z + up * .42, squash: k.squash * (1 + .1 * up), lookX: Math.sign(k.dir) * .8 * k.on, lookY: 0 }; // on the way it looks where it goes
        if (i < 3) { const side = phone ? -1 : 1; out.roll = doze[i] * (i === 1 ? -.62 : 1.05) * side; out.shut = doze[i] > .5 ? 1 : 0; }
        out.wow = up > .15 || (i < 3 && y > 1.86 + i * .03 && y < 1.98 + i * .02) ? 1 : 0;
        return out;
      });
      const see = (i, x, z, a, c, d, e) => { const t = smooth(a, c, y) * (1 - smooth(d, e, y)) * (1 - f[i].on); friends[i].lookX += x * t; friends[i].lookY += z * t; };
      see(0, .9, -.5, -2, -1, .2, .24); // along the empty way
      see(0, .8, .9, .56, .61, .76, .8); see(1, .8, -1, .56, .61, .76, .8); see(1, -1, 0, .28, .36, .52, .56); // two friends, two directions
      see(0, 1, 0, .8, .84, .9, .93); see(1, -1, 0, .8, .83, .85, .87);
      see(0, phone ? 1 : -.4, -1, 1.3, 1.36, 1.68, 1.76); // still wants to go
      for (const i of [0, 1, 2]) see(i, phone ? [.6, .2, -.2][i] : .8, -1, 1.8 + i * .03, 1.86 + i * .03, 2.4, 2.5); // the way lights up
      see(0, -.7, -.5, 2.84, 2.9, 9, 10); see(1, .7, -.5, 2.84, 2.9, 9, 10); see(2, 1, .3, 2.84, 2.9, 9, 10); see(3, -1, .3, 2.84, 2.9, 9, 10);
      if (y > 1.28 && y < 1.84) friends[0].squash *= 1 - .07 * smooth(1.28, 1.36, y) * (1 - wake);

      const d = b.die, ds = b.size * .92;
      const die = y < .78 ? roll(d[0], d[1], 1, 4, clamp((y - .18) / .36), 2, ds, .7) : y < 1.5 ? roll(d[1], d[2], 4, 3, clamp((y - .88) / .37), 2, ds, .7)
        : y < 2.1 ? roll(d[2], d[3], 3, 6, clamp((y - 1.58) / .2), 1, ds, 1.6) : roll(d[3], d[4], 6, 6, clamp((y - 2.3) / .48), 3, ds, .7);

      const line = (a, c, e, g) => [smooth(a, c, y) * (1 - smooth(e, g, y)), smooth(c - .03, c + .08, y) * (1 - smooth(e - .08, e + .02, y))];
      return {
        look, tall: Math.max(b.tall, b.across / aspect), night, ground, field: dusk(C.paper), text: dark > .5 ? C.soft : C.ink,
        soft: [C.yellowSoft, C.orangeSoft, C.greenSoft, C.violetSoft].map(dusk),
        friends, die, show: [line(-2, -1, .2, .32), line(.44, .55, .83, .93), line(1.14, 1.25, 1.52, 1.62), line(1.82, 1.92, 2.22, 2.34), line(2.68, 2.79, 8, 9)],
        v: [phone ? 1 : 0, dark, 1 - smooth(.88, 1.05, y), clamp((y - 1.78) / .045, 0, 4) + clamp((y - 2.2) / .06, 0, 3.5), smooth(2.36, 2.66, y), smooth(2.68, 2.92, y), 1 - smooth(1.6, 1.78, y)],
      };
    },
  });
}
