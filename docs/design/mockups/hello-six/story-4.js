// Story 4: you ask, your question runs out to three sofas, nobody gets up. The six does what your question could not: its wave wakes them, and four islands become one.
{
  const { C, mix, smooth, clamp, blend, rot, mul, dieTurn } = SIX;
  /** A value along the scroll: [[time, value], …], resting before, between equal values and after. */
  const key = (y, ks) => { for (let i = ks.length - 1; i > 0; i--) if (y >= ks[i - 1][0]) return mix(ks[i - 1][1], ks[i][1], smooth(ks[i - 1][0], ks[i][0], y)); return ks[0][1]; };
  /** A jump from a to b: how high, and how the body is pressed before, stretched in the air, pressed on landing. */
  const arc = (y, a, b, h) => { const p = clamp((y - a) / (b - a)); return 4 * h * p * (1 - p); };
  const press = (y, a, b) => key(y, [[a - .06, 1], [a - .012, .8], [a + .03, 1.12], [b - .02, 1.06], [b + .015, .8], [b + .045, 1.05], [b + .075, 1]]) - 1;
  const SOFT = [C.yellowSoft, C.orangeSoft, C.greenSoft, C.violetSoft];
  const YOU = 0;
  // Per composition, order yellow, orange, green, violet: home = the islands at "egal", away = drifted apart at night, end = the group, dieAt = where the die lies, where the six lands
  const WIDE = { scale: 1, size: 1.15, home: [[0, 0], [-5.3, .9], [.2, 3.95], [5.3, .5]], away: [[0, 0], [-6.7, 1.3], [.3, 4.9], [6.7, .7]], end: [[-.73, .05], [-2.17, -.68], [.77, .05], [2.17, -.68]], endSize: 1.32, die: [[1.95, -.6], [.02, -1.5]], nudge: .5, hop: [0, 1.6, .8, 1.2], throwUp: 2.7, dieSize: [.62, .9],
    look: [[-1.7, .1], [0, -.35], [0, -.35], [0, -1.85]], tall: [5.8, 9.3, 11.2, 6] };
  const PHONE = { scale: .8, size: .98, home: [[-.65, .9], [-1.65, 4.95], [1.65, 3.7], [1.55, -2.1]], away: [[-.65, .9], [-1.95, 6], [1.95, 4.3], [1.9, -2.6]], end: [[-1, -.1], [-.74, 1.75], [.74, 1.75], [1, -.1]], endSize: 1.24, die: [[1.3, .35], [0, -1.05]], nudge: 0, hop: [0, 1.2, 1.1, .5], throwUp: 2, dieSize: [.56, .8],
    look: [[0, 2.05], [0, -1.55], [0, -1.25], [0, -.95]], tall: [7.6, 13.6, 14.8, 9.2] };
  SIX.variant({
    id: 4, name: 'Jeder auf seinem Sofa',
    copy: ['Freitagabend.\nDu willst\n[[raus.]]', 'Du fragst.\nAlle so: [[„Egal.“]]', 'Dann halt jeder\nauf [[seinem]] Sofa.', 'Mit mitda\nkommt ihr [[raus.]]'],
    marks: [C.white, C.white, C.flamingo, C.ink], markTexts: [C.ink, C.ink, C.ink, C.flamingo],
    lines: {
      wide: [{ at: [-3.65, .1], width: 4.7, high: 2.6, size: .55 }, { at: [0, -3.05], width: 11, high: 2.8, size: .92, center: true }, { at: [0, -3.65], width: 12.8, high: 3.2, size: 1.06, center: true }, { at: [0, -3.62], width: 7.6, high: 2.2, size: .7, center: true }],
      phone: [{ at: [.02, 4.3], width: 3.7, high: 1.9, size: .4 }, { at: [0, -5.75], width: 6.4, high: 4.4, size: 1, center: true, text: 'Du fragst.\nAlle so:\n[[„Egal.“]]' }, { at: [0, -6.05], width: 7.1, high: 3.8, size: .79, center: true, text: 'Dann halt\njeder auf\n[[seinem]] Sofa.' }, { at: [0, -3.95], width: 4.5, high: 2.9, size: .66, center: true, text: 'Mit mitda\nkommt ihr\n[[raus.]]' }],
    },
    length: 3, beats: [.04, .86, 1.62, 3],
    // uV: 0-7 middles of the islands, 8-11 how far each sofa is unfolded, 12 the six's wave (uPlate.y: the one table filled in), 13 the question's ring, 14 islands become one, 15 their size. uField: middle of the wave, strength of the ring
    ground: `const float TURN[4]=float[4](0.,.13,-.07,-.13);
      vec3 ground(vec2 p,float px){
      float day=1.-smoothstep(uV[12]-1.8,uV[12],length(p-uField.xy)),one=uV[14];
      vec3 plum=vec3(.647,.275,.486),pink=vec3(.980,.780,.882),g=day<.5?mix(uGround,plum,day*2.):mix(plum,pink,day*2.-1.);
      vec3 SO[4]=vec3[4](vec3(1.,.914,.639),vec3(1.,.827,.722),vec3(.776,.941,.839),vec3(.867,.816,1.));
      vec2 mid_=vec2(0);float d=9.,sum=0.;vec3 tint=vec3(0),sofa=vec3(0);float on=0.;
      for(int i=0;i<4;i++){vec2 q=p-vec2(uV[i*2],uV[i*2+1]);float c=cos(TURN[i]*(1.-one)),s=sin(TURN[i]*(1.-one));q=mat2(c,-s,s,c)*q/uV[15];float open=uV[8+i],e=px/uV[15];
        float room=i==0?max(open,0.)*(1.-one):1.-one;vec2 h=mix(vec2(1.28),vec2(1.85,1.42),room);
        float r=tile(q,vec2(0),h,mix(1.28,.62,room))*uV[15];mid_+=vec2(uV[i*2],uV[i*2+1])*.25;
        float k=max(one*1.1,.001),m=max(k-abs(d-r),0.)/k;d=min(d,r)-m*m*k*.25;
        vec3 so=mix(uSoft[i],SO[i],day);float w=exp(-5.*max(r,-.8));tint+=so*w;sum+=w;
        if(open>.01){vec2 a=q/open;e/=open;vec3 b=mix(uBody[i]*.82,uBody[i],max(day,uPlate.x)),dark=mix(so,b,.72),mid=mix(so,b,.5),light=mix(so,b,.24);
          float body=tile(a,vec2(0,.02),vec2(1.3,.86),.28);sofa=mix(sofa,dark,aa(body,e));
          sofa=mix(sofa,mid,aa(min(tile(a,vec2(0,.68),vec2(1.42,.3),.27),tile(vec2(abs(a.x),a.y),vec2(1.25,.0),vec2(.25,.98),.24)),e));
          sofa=mix(sofa,light,aa(tile(vec2(abs(a.x),a.y),vec2(.485,-.26),vec2(.46,.6),.17),e));
          on=max(on,smoothstep(.02,.35,open)*aa(min(body,tile(vec2(abs(a.x),a.y),vec2(1.25,.0),vec2(.25,.98),.24)),e));}
      }
      // the last picture: one table for four, filled in between the islands
      float fill=uPlate.y;if(fill>0.){vec2 h=vec2(0);for(int i=0;i<4;i++)h=max(h,abs(vec2(uV[i*2],uV[i*2+1])-mid_));float r=tile(p,mid_,(h+1.12*uV[15])*fill,1.1*uV[15]*fill),k=.6*fill,m=max(k-abs(d-r),0.)/k;d=min(d,r)-m*m*k*.25;}
      vec3 plate=mix(tint/sum,vec3(1.,.988,.992),one*.4);g=mix(g,plate,aa(d,px));g=mix(g,sofa,on);
      float l=length(p-vec2(uV[0],uV[1])),ring=max(aa(abs(l-uV[13])-.06,px),.55*aa(abs(l-uV[13]+.7)-.04,px))*step(.9,l);
      return mix(g,vec3(1),ring*uField.z);}`,
    draw(y, phone, aspect) {
      const L = phone ? PHONE : WIDE, four = [0, 1, 2, 3], hit = 2.28; // hit: the six lands
      const cam = (a) => key(y, [[.16, a[0]], [.7, a[1]], [1.12, a[1]], [1.5, a[2]], [2.36, a[2]], [2.8, a[3]]]);
      const night = key(y, [[1.08, 0], [1.42, 1], [hit, 1], [2.52, 0]]) * .66, dusk = key(y, [[1.08, 0], [1.42, 1]]);
      const wake = four.map((j) => hit + [0, .04, .1, .16][j]), jump = four.map((j) => wake[j] + .16), land = jump.map((t) => t + .15);
      const isle = four.map((j) => [0, 1].map((k) => {
        const out = (L.home[j][k] - L.home[YOU][k]) * 1.4, dock = mix(L.away[j][k], L.end[j][k], .5);
        if (j === YOU) return key(y, [[1.86, L.home[j][k]], [1.98, L.end[j][k]]]);
        return key(y, [[.16, L.home[j][k] + out], [.62, L.home[j][k]], [1.12, L.home[j][k]], [1.5, L.away[j][k]], [wake[j] + .02, L.away[j][k]], [jump[j] + .02, dock], [land[j], L.end[j][k]]]);
      }));
      const open = four.map((j) => (j === YOU ? key(y, [[1.14, 0], [1.34, 1.05], [1.42, 1], [1.84, 1], [1.96, 0]]) : key(y, [[jump[j], 1], [land[j] - .02, 0]])));
      const grow = (j) => mix(L.size, L.endSize, smooth(jump[j], land[j], y));
      const you = { x: isle[0][0], y: isle[0][1], size: grow(0), z: arc(y, .18, .3, .9) + arc(y, 1.86, 1.98, 1.3) + arc(y, 2.52, 2.63, .5),
        squash: 1 + press(y, .18, .3) + press(y, 1.86, 1.98) + press(y, 2.52, 2.63) + key(y, [[1.2, 0], [1.4, -.1], [1.74, -.1], [1.8, 0]]),
        lookX: key(y, [[.04, .3], [.1, 0], [.5, 0], [.56, -1], [.62, -1], [.68, 1], [.74, 1], [.82, 0], [1.68, 0], [1.76, 1], [2.05, 1], [2.24, .5], [2.36, .5], [2.42, -1], [2.52, -.6], [2.64, 1], [2.84, .5]]),
        lookY: key(y, [[.04, .5], [.1, 0], [.74, 0], [.82, 1], [1.1, 1], [1.3, -1], [1.7, -1], [1.78, -.3], [1.98, 0], [2.08, 1], [2.17, 1], [hit, -.6], [2.42, .2], [2.84, 0]]), wow: (y > .19 && y < .42) || (y > 2 && y < 2.33) ? 1 : 0 };
      // the three: asleep, one short look when the question arrives, over to the other side, and wide awake at the six
      const rest = (j) => {
        const side = [0, 1, -1, -1][j], ask = [0, .52, .64, .58][j], over = [0, 1.12, 1.18, 1.24][j], w = wake[j], up = y > ask && y < ask + .2;
        return { x: mix(isle[j][0], L.end[j][0], 0), y: isle[j][1] - .3 * L.scale * open[j], size: grow(j), z: arc(y, over, over + .12, .22) + arc(y, w, w + .09, .45) + arc(y, jump[j], land[j], L.hop[j]),
          roll: side * key(y, [[ask, 1.15], [ask + .06, .6], [ask + .15, .6], [ask + .22, 1], [over, 1], [over + .12, -1.15], [w, -1.15], [w + .08, .16], [w + .13, 0], [land[j], 0], [land[j] + .06, [0, -.1, .1, .1][j] * side]]),
          squash: 1 + press(y, over + .01, over + .12) * .5 + press(y, jump[j], land[j]),
          shut: up || y > w ? 0 : 1, lookX: y < 1.4 ? -side * .4 : key(y, [[w, 0], [w + .08, [0, 1, 0, -1][j]], [2.8, [0, 1, -1, -1][j]], [2.9, [0, .8, -.6, -.8][j]]]), lookY: y < 1.4 ? -.4 : key(y, [[w + .08, -.6], [2.9, -.1]]),
          wow: (y > ask + .05 && y < ask + .17) || (y > w && y < w + .12) ? 1 : 0 };
      };
      // the die rolls about one axis all evening: five, a hop, one, and one and a half turns later the six
      const go = key(y, [[1.98, 0], [hit, 1]]), left = key(y, [[.3, 3.5], [.46, 3]]) * (1 - clamp((y - 1.98) / (hit - 1.98)));
      const show = (a, b, c, d) => [Math.min(smooth(a, b, y), 1 - smooth(c, d, y)), smooth(b - .05, b + .06, y) * 1.06 - .06];
      return {
        look: [0, 1].map((k) => cam(L.look.map((p) => p[k]))), tall: cam(L.tall) * Math.max(1, (phone ? .5 : 1.6) / aspect), night,
        ground: dusk < .5 ? blend(C.flamingo, C.plum, dusk * 2) : blend(C.plum, C.night, dusk * 2 - 1), text: y > 1.25 && y < 2.4 ? C.soft : C.ink,
        soft: SOFT.map((c, j) => blend(c, blend(C.wellNight, [C.yellow, C.orange, C.green, C.violet][j], .3), dusk)), plate: [1 - dusk, smooth(2.72, 2.9, y), 0],
        friends: [you, rest(1), rest(2), rest(3)],
        die: { x: mix(L.die[0][0] + L.nudge * smooth(1.14, 1.34, y), L.die[1][0], go * go), y: mix(L.die[0][1], L.die[1][1], go), z: arc(y, .3, .46, .9) + arc(y, 1.98, hit, L.throwUp) + arc(y, hit, hit + .08, .22), size: mix(...L.dieSize, go), turn: mul(rot([Math.cos(.3), Math.sin(.3), 0], -left * Math.PI), dieTurn(6)) },
        show: [[1 - smooth(.12, .24, y), 1], show(.54, .7, 1.04, 1.16), show(1.32, 1.48, 2.2, 2.34), show(2.62, 2.78, 9, 10)],
        field: [...L.die[1], key(y, [[.3, .9], [.74, 0]])],
        v: [...isle.flat(), ...open, y < hit ? -1 : mix(0, 17, clamp((y - hit) / .42) ** 1.4), y < .3 ? -5 : mix(.6, phone ? 7 : 7.5, clamp((y - .3) / .44)), smooth(2.46, 2.8, y), L.scale],
      };
    },
  });
}
