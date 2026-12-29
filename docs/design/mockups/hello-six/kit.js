'use strict';
// The shared kit of the four "Eine Sechs" stories (/hello, section 2). A variant is one file: SIX.variant({...}), see story-0.js.
// World: the table is the plane z = 0, x to the right, y away from us, in board units. A friend is about 1.15 wide.
window.SIX = (() => {
  const C = { ink: '#2A0A1E', flamingo: '#FAC7E1', plum: '#A5467C', night: '#4A1A38', soft: '#FFF0F8', paper: '#FFFCFD', white: '#FFFFFF', plateNight: '#6A2C51', wellNight: '#54203F',
    yellow: '#EAB308', orange: '#EA580C', green: '#16A34A', violet: '#7C3AED', yellowSoft: '#FFE9A3', orangeSoft: '#FFD3B8', greenSoft: '#C6F0D6', violetSoft: '#DDD0FF' };
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  /** Two colours (hex or rgb triple) mixed; returns a triple. */
  const blend = (a, b, t) => { const [p, q] = [a, b].map((c) => (typeof c === 'string' ? rgb(c) : c)); return p.map((v, i) => mix(v, q[i], t)); };
  const rot = (axis, a) => {
    const l = Math.hypot(...axis) || 1, [x, y, z] = axis.map((v) => v / l), c = Math.cos(a), s = Math.sin(a), t = 1 - c;
    return [[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]];
  };
  const mul = (A, B) => A.map((r) => B[0].map((_, j) => r.reduce((n, v, i) => n + v * B[i][j], 0)));
  const H = Math.PI / 2, FACE = { 6: [[1, 0, 0], 0], 1: [[1, 0, 0], Math.PI], 2: [[1, 0, 0], H], 5: [[1, 0, 0], -H], 3: [[0, 1, 0], -H], 4: [[0, 1, 0], H] };
  const TILT = .86, LEAN = .52, LENS = Math.tan(.1), VIEW = [0, -Math.cos(TILT), Math.sin(TILT)];
  // half the outline of the app's bush, measured from the picture: height, radius
  const OUTLINE = [[0, .08], [.044, .229], [.123, .36], [.201, .433], [.279, .475], [.396, .5], [.513, .477], [.631, .421], [.748, .335], [.865, .205], [.943, .01]];

  const FRAG = (ground) => `#version 300 es
precision highp float; precision highp int;
out vec4 O; uniform vec2 uRes; uniform int uAA; uniform sampler2D uT0,uT1,uT2,uT3,uT4; uniform vec4 uR[5]; uniform vec3 uShow[5]; uniform vec3 uMark[5],uMarkText[5];
uniform vec3 uGround,uPlate,uField,uText,uBody[4],uSoft[4]; uniform vec3 uEye,uY,uZ; uniform vec2 uTan; uniform vec3 uP[4]; uniform mat3 uM[4]; uniform vec4 uS[4],uFace[4]; uniform vec4 uDie; uniform mat3 uDM; uniform float uLight; uniform float uV[16];
const vec3 INK=vec3(.165,.039,.118); const float DS=.52;
// a friend: the outline of the app's bush, turned. Standing on z=0, one unit wide.
float bush(vec3 p){float r=length(p.xy),s=p.z-.396,g,gr,gz; if(s<0.){g=r*r*4.+s*s*6.377-1.;gr=8.*r;gz=12.754*s;} else {float t=s/.547,a=pow(max(2.*r,1e-4),1.587),b=pow(t,1.7);g=a+b-1.;gr=3.174*a/max(2.*r,1e-4);gz=3.108*b/max(t,1e-4);}
  return g/max(length(vec2(gr,gz)),.9);}
float pips(vec3 p){vec3 a=abs(p);vec2 q;int n;float o=.245;
  if(a.z>a.x&&a.z>a.y){q=p.xy;n=p.z>0.?6:1;} else if(a.x>a.y){q=p.yz;n=p.x>0.?3:4;} else {q=p.xz;n=p.y>0.?2:5;}
  float d=9.; if(n==1||n==3||n==5) d=length(q); if(n>=2) d=min(d,min(length(q-vec2(o)),length(q+vec2(o)))); if(n>=4) d=min(d,min(length(q-vec2(o,-o)),length(q+vec2(o,-o)))); if(n==6) d=min(d,min(length(q-vec2(0,o)),length(q+vec2(0,o))));
  return d-(n==1?.13:.095);}
float die(vec3 p){vec3 q=abs(p)-(DS-.17);return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-.17;}
float friend_(int i,vec3 p){vec3 l=uM[i]*(p-uP[i])/uS[i].xxy;return bush(l)*min(uS[i].x,uS[i].y);}
float objs(vec3 p,int mask,out int id){float d=1e9;id=-1; for(int i=0;i<4;i++) if((mask>>i&1)==1){float e=friend_(i,p);if(e<d){d=e;id=i;}} if((mask>>4&1)==1){float e=die(uDM*(p-uDie.xyz)/uDie.w)*uDie.w;if(e<d){d=e;id=4;}} return d;}
vec2 sph(vec3 ro,vec3 rd,vec3 c,float r){vec3 o=ro-c;float b=dot(o,rd),h=b*b-dot(o,o)+r*r;return h<0.?vec2(1e9,-1.):vec2(-b-sqrt(h),-b+sqrt(h));}
int cull(vec3 ro,vec3 rd,float g,out vec2 rg){int m=0;rg=vec2(1e9,0);
  for(int i=0;i<4;i++){if(uS[i].x<.02)continue;vec3 c=uP[i]+vec3(0,0,.44*uS[i].y)*uM[i];vec2 h=sph(ro,rd,c,.56*max(uS[i].x,uS[i].y)+g);if(h.y>0.){m|=1<<i;rg=vec2(min(rg.x,h.x),max(rg.y,h.y));}}
  if(uDie.w>.02){vec2 h=sph(ro,rd,uDie.xyz,.80*uDie.w+g);if(h.y>0.){m|=16;rg=vec2(min(rg.x,h.x),max(rg.y,h.y));}} rg.x=max(rg.x,0.);return m;}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
const vec3 S=normalize(vec3(-.55,.42,1.15));
float shadow(vec3 p,float k){vec2 rg;int m=cull(p,S,.35,rg);if(m==0)return 1.;float r=1.,t=max(rg.x,.02);int id;for(int i=0;i<30&&t<rg.y;i++){float d=objs(p+S*t,m,id);r=min(r,.5+.5*d*k/t);if(r<0.)break;t+=clamp(d*.8,.025,.25);}r=clamp(r,0.,1.);return r*r*(3.-2.*r);}
float occ(vec3 p,vec3 n,int m){float o=0.,s=1.;int id;for(int i=1;i<=4;i++){float h=.05+.13*float(i);float d=min(objs(p+n*h,m,id),p.z+n.z*h);o+=max(h-d,0.)*s;s*=.72;}return clamp(1.-o*1.1,0.,1.);}
float aa(float d,float px){return clamp(.5-d/px,0.,1.);}
float disc(vec2 p,vec2 c,float r){return length(p-c)-r;}
float tile(vec2 p,vec2 c,vec2 half_,float r){vec2 q=abs(p-c)-half_+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec3 line(vec3 g,vec2 p,float px,int j,sampler2D t){if(uShow[j].x<=0.)return g;vec2 u=(p-uR[j].xy)/uR[j].zw;if(abs(u.x)>=1.||abs(u.y)>=1.)return g;
  vec2 v=vec2(u.x,-u.y)*.5+.5,k=textureLod(t,v,max(log2(px*800./uR[j].z)-.3,0.)).rg;float m=k.g*step(v.x,uShow[j].y);g=mix(g,uMark[j],m*uShow[j].x);return mix(g,mix(uText,uMarkText[j],m),k.r*uShow[j].x);}
${ground}
vec3 print(vec3 g,vec2 p,float px){g=line(g,p,px,0,uT0);g=line(g,p,px,1,uT1);g=line(g,p,px,2,uT2);g=line(g,p,px,3,uT3);return line(g,p,px,4,uT4);}
// a friend's colour as in the picture: flat, darker towards the ground; the face is seen from the front. uFace: eyes shut, look x, look y, mouth open
vec3 skin(int i,vec3 l,vec3 nb){vec3 c=uBody[i]*mix(1.,.66,smoothstep(.10,-.95,nb.z)); if(l.y>0.)return c; vec2 f=vec2(l.x,l.z)-vec2(uFace[i].y,uFace[i].z)*.06; vec2 e=vec2(abs(f.x)-.166,f.y-.375);
  float open=length(e)-.043,shut=max(abs(length(e-vec2(0,.02))-.045)-.012,e.y-.012),d=uFace[i].x>.5?shut:open;
  vec2 q=f-vec2(0,.353);float smile=max(abs(length(q)-.036)-.0125,q.y),wow=length((q+vec2(0,.02))/vec2(1.,1.15))-.042;d=min(d,uFace[i].w>.5?wow:smile);
  return mix(c,uBody[i]*.56,1.-smoothstep(-.004,.004,d));}
vec3 shade(vec3 ro,vec3 rd,int m,vec2 rg){float tp=-ro.z/rd.z;int id=-1;float t=rg.x;bool hit=false;
  if(m!=0){rg.y=min(rg.y,tp+.2);for(int i=0;i<80&&t<rg.y;i++){float d=objs(ro+rd*t,m,id);if(d<.00012*t){hit=true;break;}t+=d*.85;}}
  if(hit){vec3 p=ro+rd*t;int z;vec2 e=vec2(.002,0);vec3 n=normalize(vec3(objs(p+e.xyy,m,z)-objs(p-e.xyy,m,z),objs(p+e.yxy,m,z)-objs(p-e.yxy,m,z),objs(p+e.yyx,m,z)-objs(p-e.yyx,m,z)));vec3 c;
    if(id<4){vec3 l=uM[id]*(p-uP[id])/uS[id].xxy;c=lin(skin(id,l,uM[id]*n))*mix(vec3(.72,.62,.70),vec3(1),mix(.45,1.,shadow(p+n*.03,5.)));}
    else {vec3 l=uDM*(p-uDie.xyz)/uDie.w;float f=dot(n,S);c=mix(lin(vec3(.93,.80,.88)),lin(vec3(1.,.995,.998)),smoothstep(-.1,.85,f))*mix(vec3(.80,.66,.75),vec3(1),occ(p,n,m));c=mix(c,lin(INK),1.-smoothstep(-.008,.006,pips(l)));}
    return c*mix(.45,1.,uLight);}
  vec3 p=ro+rd*tp;float px=tp/uRes.y*2.*uTan.y*1.15;vec2 r2;int ms=cull(p+vec3(0,0,.01),vec3(0,0,1),.85,r2);float o=ms!=0?occ(p,vec3(0,0,1),ms):1.;
  return lin(print(ground(p.xy,px),p.xy,px))*mix(vec3(.55,.33,.47),vec3(1),mix(.3,1.,shadow(p+vec3(0,0,.01),5.)))*mix(vec3(.62,.40,.54),vec3(1),o);}
void main(){vec3 c=vec3(0),x=vec3(1,0,0);vec2 rg,f=(gl_FragCoord.xy/uRes*2.-1.)*uTan;int n=cull(uEye,normalize(x*f.x+uY*f.y+uZ),.03,rg)==0?1:uAA;
  for(int a=0;a<n;a++)for(int b=0;b<n;b++){vec2 s=(vec2(float(a),float(b))+.5)/float(n)-.5;f=((gl_FragCoord.xy+s)/uRes*2.-1.)*uTan;vec3 rd=normalize(x*f.x+uY*f.y+uZ);int m=cull(uEye,rd,0.,rg);c+=pow(clamp(shade(uEye,rd,m,rg),0.,1.),vec3(1./2.2));}
  O=vec4(c/float(n*n),1);}`;

  /** Text for the board, as in the page: `\n` breaks, `[[word]]` gets the marker. */
  function print(text, size, width, high, center) {
    const W = 1600, u = W / width, c = document.createElement('canvas'); c.width = W; c.height = Math.round(high * u);
    const x = c.getContext('2d'), px = size * u, pad = .14 * px, room = W - pad * 3;
    const face = (n) => { x.font = `800 ${n}px Unbounded, sans-serif`; if ('letterSpacing' in x) x.letterSpacing = `${-.035 * n}px`; };
    const off = (row, i) => (i && row[i].marked ? pad : 0), wide = (row) => x.measureText(row.map((w) => w.word).join(' ')).width + row.reduce((n, _, i) => n + off(row, i), 0);
    face(px); const lines = [];
    for (const l of text.split('\n')) { let row = []; for (const part of l.split(' ')) { const n = { word: part.replace(/\[\[|\]\]/g, ''), marked: part.includes('[[') }; if (row.length && wide([...row, n]) > room * 1.2) { lines.push(row); row = []; } row.push(n); } lines.push(row); }
    const set = Math.min(1, room / Math.max(...lines.map(wide))) * px, lead = 1.18 * set; face(set); x.globalCompositeOperation = 'lighter'; let mark = [0, 0];
    lines.forEach((row, i) => { let left = center ? (W - wide(row)) / 2 : pad * 1.4; const base = c.height / 2 - lines.length * lead / 2 + i * lead + lead * .8;
      row.forEach(({ word, marked }, n) => { left += off(row, n); const w = x.measureText(word).width;
        if (marked) { mark = [(left - pad) / W, (left + w + pad) / W]; x.fillStyle = '#0f0'; x.beginPath(); x.roundRect(left - pad, base - set * .9, w + pad * 1.8, set * 1.16, set * .2); x.fill(); }
        x.fillStyle = '#f00'; x.fillText(word, left, base); left += w + x.measureText(' ').width; }); });
    return { c, mark };
  }

  /** The die lying with `face` up at rest; `turn` (radians) is what it still has to roll along `dir` ([x, y]); `spin` turns it on the table. */
  const dieTurn = (face, dir = [1, 0], turn = 0, spin = .3) => { const l = Math.hypot(...dir) || 1; return mul(rot([-dir[1] / l, dir[0] / l, .25], -turn), mul(rot([0, 0, 1], spin), rot(...FACE[face]))); };

  function make(canvas, v, phone, w, h, ratio) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true }); if (!gl) return null;
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 v=vec2(gl_VertexID&1,gl_VertexID>>1);gl_Position=vec4(v*4.-1.,0,1);}'], [gl.FRAGMENT_SHADER, FRAG(v.ground)]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); }
    gl.linkProgram(p); gl.useProgram(p); const L = {}, at = (n) => (L[n] ??= gl.getUniformLocation(p, n));
    const set = (n, a, k = a.length) => gl[`uniform${k}fv`](at(n), a), one = (n, x) => gl.uniform1f(at(n), x);
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); gl.viewport(0, 0, canvas.width, canvas.height); set('uRes', [canvas.width, canvas.height]); set('uTan', [LENS * w / h, LENS]); gl.uniform1i(at('uAA'), ratio < 1.5 ? 2 : 1);
    const shots = v.lines[phone ? 'phone' : 'wide'], marks = [], R = [];
    for (let i = 0; i < 5; i++) { gl.uniform1i(at(`uT${i}`), i); const s = shots[i]; if (!s) { R.push(0, 0, 1, 1); marks.push([0, 0]); continue; }
      const { c, mark } = print(s.text ?? v.copy[i], s.size, s.width, s.high, s.center); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); marks.push(mark); R.push(...s.at, s.width / 2, s.high / 2); }
    set('uR', R, 4); const flat = (a) => a.flatMap((c) => (typeof c === 'string' ? rgb(c) : c)), five = (a, d) => Array.from({ length: 5 }, (_, i) => a?.[i] ?? d);
    set('uMark', flat(five(v.marks, C.white)), 3); set('uMarkText', flat(five(v.markTexts, C.ink)), 3);
    return (s) => {
      // the camera: look = [x, y] on the table, tall = how many board units the window shows from top to bottom
      const far = s.tall / 2 / LENS; set('uEye', [s.look[0] + VIEW[0] * far, s.look[1] + VIEW[1] * far, VIEW[2] * far]); set('uZ', VIEW.map((x) => -x)); set('uY', [0, Math.sin(TILT), Math.cos(TILT)]);
      const n = s.night ?? 0; one('uLight', 1 - n);
      const ground = s.ground ?? (n < .5 ? blend(C.flamingo, C.plum, n * 2) : blend(C.plum, C.night, n * 2 - 1)); set('uGround', flat([ground]));
      set('uPlate', flat([s.plate ?? blend(C.soft, C.plateNight, n)])); set('uField', flat([s.field ?? blend(C.paper, C.plateNight, n)])); set('uText', flat([s.text ?? (n > .5 ? C.soft : C.ink)]));
      set('uSoft', flat(s.soft ?? [C.yellowSoft, C.orangeSoft, C.greenSoft, C.violetSoft].map((c) => blend(c, C.wellNight, n))), 3); set('uBody', flat(s.body ?? [C.yellow, C.orange, C.green, C.violet]), 3);
      const P = [], M = [], SC = [], FC = [];
      for (let i = 0; i < 4; i++) { const f = s.friends[i] ?? { size: 0, x: 0, y: 0 }, size = (f.size ?? 1) * 1.15, q = f.squash ?? 1, sx = size / Math.sqrt(q), sz = size * q;
        const B = mul(rot(VIEW, f.roll ?? 0), rot([-1, 0, 0], LEAN + (f.lean ?? 0))), a = Math.acos(clamp(B[2][2], -1, 1)), low = Math.max(...OUTLINE.map(([z, r]) => r * sx * Math.sin(a) - z * sz * Math.cos(a)));
        const mid = .4 * sz; P.push(f.x - B[0][2] * mid, f.y - B[1][2] * mid, low + (f.z ?? 0)); M.push(...B.flat()); SC.push(sx, sz, 0, 0); FC.push(f.shut ?? 0, f.lookX ?? 0, f.lookY ?? 0, f.wow ?? 0); }
      set('uP', P, 3); gl.uniformMatrix3fv(at('uM'), false, M); set('uS', SC, 4); set('uFace', FC, 4);
      const d = s.die, ds = d ? d.size ?? 1 : 0; set('uDie', [d?.x ?? 0, d?.y ?? 0, .52 * ds + (d?.z ?? 0), ds]); gl.uniformMatrix3fv(at('uDM'), false, (d?.turn ?? dieTurn(6)).flat());
      // show[i] = [how visible the line is, how far its marker is drawn], both 0 to 1
      set('uShow', five(s.show, [0, 0]).flatMap(([a, m], i) => [a, mix(marks[i][0], marks[i][1], m), 0]), 3); gl.uniform1fv(at('uV'), Array.from({ length: 16 }, (_, i) => s.v?.[i] ?? 0)); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }
  const variants = [];
  return { C, clamp, mix, smooth, blend, rot, mul, dieTurn, make, variants, variant: (v) => variants.push(v) };
})();
