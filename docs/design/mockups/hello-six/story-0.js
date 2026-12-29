// The example: what is on the page today, with the right bushes. Not shown in the page (id 0; ?only=0 shows it).
{
  const { mix, smooth, clamp, dieTurn } = SIX;
  const HOMES = [[-.78, .78], [.78, .78], [-.78, -.78], [.78, -.78]];
  SIX.variant({
    id: 0, name: 'Heute',
    copy: ['Freitagabend.\nKeiner kommt\n[[raus.]]', 'Einer fragt.\nDrei sagen\n[[„egal“.]]', 'Keine Sechs.\nDann halt\n[[Sofa.]]', 'Mit mitda\nkommt ihr [[raus.]]'],
    marks: ['#FFFFFF', '#FFFFFF', '#FAC7E1', '#2A0A1E'], markTexts: ['#2A0A1E', '#2A0A1E', '#2A0A1E', '#FAC7E1'],
    // where each line is printed: at = its middle on the table, width/high = its room, size = the type, all in board units
    lines: {
      wide: [{ at: [-6.2, .1], width: 7.6, high: 3.9, size: .95 }, { at: [7.35, .1], width: 7.6, high: 3.9, size: .95 }, { at: [-6.45, .1], width: 7.6, high: 3.9, size: .95 }, { at: [0, -4.95], width: 11.4, high: 3.2, size: 1.12, center: true }],
      phone: [{ at: [0, 4], width: 5.6, high: 4.4, size: .74 }, { at: [0, -5.35], width: 5.6, high: 4.4, size: .74 }, { at: [0, 4], width: 5.6, high: 4.4, size: .74 }, { at: [0, -5.35], width: 5.6, high: 4.4, size: .74 }],
    },
    length: 2.65, beats: [.05, .8, 1.55, 2.65], // in window heights of scroll
    // GLSL: the table's colour at p. px = one pixel in board units, for aa(). uV[0..15] = your own numbers from draw().v
    ground: `vec3 ground(vec2 p,float px){vec3 g=uGround;g=mix(g,uPlate,aa(tile(p,vec2(0),vec2(1.72),.5),px));
      int w=(p.x>0.?1:0)+(p.y>0.?0:2);g=mix(g,uSoft[w],aa(length(abs(p)-.78)-.65,px));
      vec2 c=vec2((floor(p.x/1.42)+.5)*1.42,uV[0]);return mix(g,uField,aa(disc(p,c,.6),px));}`,
    draw(y, phone, aspect) {
      const u = clamp((y - .05) / .75, 0, 3), k = Math.min(2, Math.floor(u)), go = k + smooth(.12, .8, u - k), i = Math.min(2, Math.floor(go)), g = go - i;
      const looks = phone ? [[0, 1.35], [0, -2.35], [0, 1.35], [0, -2.35]] : [[-4.05, -.5], [4.5, -.5], [-4.3, -.5], [0, -2.7]];
      const night = smooth(1.45, 1.85, u) * (1 - smooth(2.3, 2.62, u));
      return {
        look: [mix(looks[i][0], looks[i + 1][0], g), mix(looks[i][1], looks[i + 1][1], g)], tall: Math.max(phone ? 12.3 : 8.2, (phone ? 6.1 : 13.1) / aspect), night,
        friends: HOMES.map(([x, y0], j) => ({ x, y: y0, roll: night * (j % 2 ? -1.1 : 1.1), shut: night > .8 ? 1 : 0 })),
        die: { x: phone ? 2.3 : 2.75, y: .2, turn: dieTurn(u < 1.5 ? 3 : 6) },
        show: [0, 1, 2, 3].map((j) => [1 - smooth(.3, .62, Math.abs(go - j)), 1 - smooth(.02, .3, Math.abs(go - j))]), v: [phone ? -2.85 : -2.8],
      };
    },
  });
}
