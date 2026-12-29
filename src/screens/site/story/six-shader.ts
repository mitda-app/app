// The start page's board game as the graphics card draws it (six-story.ts says what happens, six-scene.ts hands it over): each
// pixel looks along a ray for a friend or the die, else for the table. Rays that pass neither cost next to nothing.
import { brandSurface, categoryColors, siteSix, siteStory } from '@/constants/theme';

import { BOX, off, PLAN, rgb } from './six-story';

export const VERTEX = '#version 300 es\nvoid main(){vec2 v=vec2(gl_VertexID&1,gl_VertexID>>1);gl_Position=vec4(v*4.-1.,0,1);}';

const vec = (v: readonly number[]) => `vec${v.length}(${v.map((n) => n.toFixed(3)).join()})`;
const color = (name: string, hex: string) => `${name}=${vec(rgb(hex))}`;
const colors = [
  color('YS', categoryColors.yellow.soft), color('OS', categoryColors.orange.soft), color('GS', categoryColors.green.soft), color('VS', categoryColors.violet.soft),
  color('PL', brandSurface.plum), color('FL', brandSurface.flamingo), color('PA', siteStory.paper), color('INK', brandSurface.ink), color('PARK', siteSix.park), color('TREE', siteSix.tree),
];
const bodies = siteSix.friends.map((hex) => vec(rgb(hex))).join();
// Per board: 8 fields of the way, 6 of the ways that end in nothing (smaller and smaller), 5 of the lit one. The third number is the radius.
const fields = [PLAN.wide, PLAN.phone].flatMap((b) => [...b.way, ...b.none, ...b.lit].map((q, i) => vec([...q, b.field * (i > 7 && i < 14 ? [1, 0.78, 0.5][(i - 8) % 3] : 1)])));
const [wide, phone] = [PLAN.wide, PLAN.phone];
/** A list of the map as constants, the wide board's first, then the phone's. */
const both = (name: string, list: (b: typeof wide) => (readonly number[])[]) => {
  const all = [...list(wide), ...list(phone)];
  return `const vec${all[0].length} ${name}[${all.length}]=vec${all[0].length}[${all.length}](${all.map(vec).join()});`;
};
const count = { trees: Math.max(wide.trees.length, phone.trees.length), pins: Math.max(wide.others.length, phone.others.length) + 1 };
const maps = [
  both('PK', (b) => b.park.map((q) => off(b, q))),
  both('TR', (b) => Array.from({ length: count.trees }, (_, i) => (b.trees[i] ? [...off(b, b.trees[i]), b.trees[i][2]] : [0, 0, 0]))),
].join('');
const ofBoard = (f: (b: (typeof PLAN)['wide']) => string) => `(uPhone?${f(phone)}:${f(wide)})`;

export const FRAGMENT = `#version 300 es
precision highp float; precision highp int;
layout(location=0) out vec4 O; layout(location=1) out vec4 V; uniform vec2 uRes,uVel[7]; int seen=5; uniform int uAA; uniform bool uPhone;
uniform vec3 uGround,uField,uOwn[2]; uniform float uLight,uNone,uOld,uLit,uGone,uFront,uGlow; uniform vec2 uWave;
uniform vec3 uEye,uY,uZ; uniform vec2 uTan; uniform vec3 uP[4]; uniform mat3 uM[4]; uniform vec2 uS[4]; uniform vec4 uFace[4],uDie; uniform mat3 uDM;
uniform sampler2D uPlan; uniform int uPins; uniform vec4 uPin[${count.pins}]; uniform vec2 uPinS[${count.pins}]; uniform mat3 uPinM[2];
const float DS=.52; const vec3 ${colors.join()},BODY[4]=vec3[4](${bodies}),F[${fields.length}]=vec3[${fields.length}](${fields.join()});
${maps}
// A friend: the outline of the app's bush, measured from its picture and turned. Standing on z=0, one unit wide.
float bush(vec3 p){float r=length(p.xy),s=p.z-.396,g,gr,gz;
  if(s<0.){g=r*r*4.+s*s*6.377-1.;gr=8.*r;gz=12.754*s;} else {float t=s/.547,a=pow(max(2.*r,1e-4),1.587),b=pow(t,1.7);g=a+b-1.;gr=3.174*a/max(2.*r,1e-4);gz=3.108*b/max(t,1e-4);}
  return g/max(length(vec2(gr,gz)),.9);}
float pips(vec3 p){ // the distance to the nearest pip on the face p looks at
  vec3 a=abs(p);vec2 q;int n;float o=.245;
  if(a.z>a.x&&a.z>a.y){q=p.xy;n=p.z>0.?6:1;} else if(a.x>a.y){q=p.yz;n=p.x>0.?3:4;} else {q=p.xz;n=p.y>0.?2:5;}
  float d=9.;
  if(n==1||n==3||n==5) d=length(q);
  if(n>=2) d=min(d,min(length(q-vec2(o)),length(q+vec2(o))));
  if(n>=4) d=min(d,min(length(q-vec2(o,-o)),length(q+vec2(o,-o))));
  if(n==6) d=min(d,min(length(q-vec2(0,o)),length(q+vec2(0,o))));
  return d-(n==1?.13:.095);}
float die(vec3 p){vec3 q=abs(p)-(DS-.17);return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-.17;}
// A pin: a soft drop on its tip, one unit wide, with a hollow in its face where the light is.
const vec3 HOLE=vec3(0,-.66,.98); const float HR=.41;
float pin(vec3 p){vec2 q=vec2(length(p.xy),p.z);const float a=.06,b=.5,h=.98,s=(a-b)/h,c=sqrt(1.-s*s);float k=dot(q,vec2(-s,c));
  float d=k<0.?length(q)-a:k>c*h?length(q-vec2(0,h))-b:dot(q,vec2(c,s))-a,e=HR-length(p-HOLE),m=max(.05-abs(d-e),0.)/.05;return max(d,e)+m*m*.0125;}
vec3 inPin(int i,vec3 p){return uPinM[min(i,1)]*(p-uPin[i].xyz)/uPinS[i].xxy;}
float objs(vec3 p,int mask,out int id){float d=1e9;id=-1;
  for(int i=0;i<4;i++) if((mask>>i&1)==1){float e=bush(uM[i]*(p-uP[i])/uS[i].xxy)*min(uS[i].x,uS[i].y);if(e<d){d=e;id=i;}}
  if((mask>>4&1)==1){float e=die(uDM*(p-uDie.xyz)/uDie.w)*uDie.w;if(e<d){d=e;id=4;}}
  if(mask>31) for(int i=0;i<uPins;i++) if((mask>>(5+i)&1)==1){float e=pin(inPin(i,p))*min(uPinS[i].x,uPinS[i].y);if(e<d){d=e;id=5+i;}} return d;}
vec2 sph(vec3 ro,vec3 rd,vec3 c,float r){vec3 o=ro-c;float b=dot(o,rd),h=b*b-dot(o,o)+r*r;return h<0.?vec2(1e9,-1.):vec2(-b-sqrt(h),-b+sqrt(h));}
int cull(vec3 ro,vec3 rd,float g,out vec2 rg){int m=0;rg=vec2(1e9,0);
  for(int i=0;i<4;i++){vec2 h=sph(ro,rd,uP[i]+vec3(0,0,.44*uS[i].y)*uM[i],.56*max(uS[i].x,uS[i].y)+g);if(h.y>0.){m|=1<<i;rg=vec2(min(rg.x,h.x),max(rg.y,h.y));}}
  vec2 h=sph(ro,rd,uDie.xyz,.80*uDie.w+g);if(h.y>0.){m|=16;rg=vec2(min(rg.x,h.x),max(rg.y,h.y));}
  for(int i=0;i<uPins;i++){float s=max(uPinS[i].x,uPinS[i].y);if(s<.01)continue;h=sph(ro,rd,uPin[i].xyz+vec3(0,0,.72*uPinS[i].y)*uPinM[min(i,1)],.78*s+g);if(h.y>0.){m|=32<<i;rg=vec2(min(rg.x,h.x),max(rg.y,h.y));}}
  rg.x=max(rg.x,0.);return m;}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
const vec3 S=normalize(vec3(-.55,.42,1.15));
float shadow(vec3 p,float k){vec2 rg;int m=cull(p,S,.35,rg);if(m==0)return 1.;float r=1.,t=max(rg.x,.02);int id;
  for(int i=0;i<30&&t<rg.y;i++){float d=objs(p+S*t,m,id);r=min(r,.5+.5*d*k/t);if(r<0.)break;t+=clamp(d*.8,.025,.25);} r=clamp(r,0.,1.);
  if((m&32)!=0)r=mix(r,1.,smoothstep(1.,5.,uPin[0].z)); // the falling pin's shadow gathers as it comes near
  return r*r*(3.-2.*r);}
float occ(vec3 p,vec3 n,int m){float o=0.,s=1.;int id;for(int i=1;i<=4;i++){float h=.05+.13*float(i);float d=min(objs(p+n*h,m,id),p.z+n.z*h);o+=max(h-d,0.)*s;s*=.72;}return clamp(1.-o*1.1,0.,1.);}
float aa(float d,float px){return clamp(.5-d/px,0.,1.);}
float tile(vec2 p,vec2 c,vec2 size,float r){vec2 q=abs(p-c)-size+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float pop(float t){t=clamp(t,0.,1.);float u=t-1.;return 1.+2.2*u*u*u+1.2*u*u;}
vec3 sofa(vec3 g,vec2 q,float s,float px){vec3 dark=mix(uGround,PL,.55),mid=mix(uGround,PL,.85),lite=mix(PL,FL,.22);float w=s*1.5;
  g=mix(g,uGround*.6,aa(tile(vec2(abs(q.x),q.y),vec2(w-.05,-1.62),vec2(.16,.3),.12),px)); // feet
  g=mix(g,dark,aa(tile(q,vec2(0,.85),vec2(w+.18,1.25),.6),px));g=mix(g,dark,aa(tile(q,vec2(0,-1.1),vec2(w+.2,.42),.25),px));
  for(int k=-1;k<=1;k++){vec2 c=vec2(float(k)*s,0);g=mix(g,mid,aa(tile(q,c+vec2(0,1.),vec2(s*.5-.05,.85),.32),px));g=mix(g,lite,aa(tile(q,c+vec2(0,-.42),vec2(s*.5-.04,.72),.26),px));}
  return mix(g,mid,aa(tile(vec2(abs(q.x),q.y),vec2(w+.24,-.35),vec2(.34,1.18),.34),px));}
// The night map, q from the place. Streets are the table itself; the blocks between them stand up from it as flat slabs.
const float HIGH=.3;
vec2 plan(vec2 q){return texture(uPlan,(q-${vec(BOX.from)})/${vec(BOX.size)}).rg;} // how far to the next street, and to the square
float risen(vec2 q,float o){return clamp((uFront-o-length(q-${ofBoard((b) => vec(off(b, b.lit[0])))}))/4.,0.,1.);}
bool park(vec2 q){int o=uPhone?4:0;int n=0;for(int i=0;i<4;i++){vec2 a=PK[o+i],b=PK[o+(i+1)%4]-a;q-=a;if(b.x*q.y-b.y*q.x>0.)n++;q+=a;}return n==0||n==4;}
vec3 city(vec3 g,vec2 q,float px,vec3 rd){float up=risen(q,0.),w=(length(q)-uWave.x)/1.4,h=HIGH*pop(up)*(1.+uWave.y*exp(-w*w));
  vec2 here=plan(q);float sq=here.y,lit=smoothstep(0.,3.,uGlow-length(q)),near=exp(-max(sq,0.)*.9-max(length(q)-2.4,0.)*.16)*lit;
  float foot=-here.x,top=-plan(q-vec2(0,.861*h)).x;
  vec3 warm=mix(PL,BODY[1],.35);bool green=park(q-vec2(0,.861*h));
  g=mix(mix(g,warm,min(near*2.,1.)),YS,smoothstep(.25,.95,near)); // from the dark through a warm red into the light, never through grey
  g=mix(g,mix(mix(uGround,INK,.45),mix(warm,BODY[1],.35),near),aa(foot,px)*up);
  g=mix(g,green?PARK:mix(uField,warm,.45*exp(-max(sq,0.)*.55)*lit),aa(top,px)*up);
  if(green||park(q-vec2(0,2.))){int o=uPhone?${count.trees}:0;
    for(int i=0;i<${count.trees};i++){vec3 t=TR[o+i];vec2 c=q-t.xy-vec2(0,.861*h);g=mix(g,g*vec3(.62,.57,.64),risen(t.xy,2.)*smoothstep(1.35,.6,length((c+vec2(-.42,.32)*t.z*1.75)/t.z)));}
    for(int i=0;i<${count.trees};i++){vec3 t=TR[o+i];float r=t.z*pop(risen(t.xy,2.))*step(.01,t.z);if(r<=0.||length(q-t.xy)>4.)continue;
      vec3 c=vec3(t.xy+${ofBoard((b) => vec(b.place))},h+r*1.75)-uEye,s=rd*(dot(c,uZ)/dot(rd,uZ))-c;vec2 v=vec2(s.x,dot(s,uY)*.92)/r; // where the ray passes the tree's middle
      float l=length(v);g=mix(g,mix(uGround,INK,.3),aa(tile(v,vec2(0,-1.2),vec2(.11,.35),.05)*r,px)*step(v.y,0.));if(l>1.2)continue;
      vec3 n=vec3(v.x,0,0)+v.y*vec3(0,.758,.652)+sqrt(max(1.-l*l,0.))*vec3(0,-.652,.758);
      g=mix(g,TREE*mix(.5,1.12,smoothstep(-.35,.95,dot(n,normalize(vec3(-.55,.42,1.15))))),aa((l-1.)*r,px));}}
  return g;}
float haze=0.; // how far the city has sunk into the night: towards the top of the window, where the line stands
vec3 table(vec2 p,float px,vec3 rd){int o=uPhone?19:0;vec3 g=uGround;
  if(uFront>0.&&haze<1.)g=mix(city(g,p-${ofBoard((b) => vec(b.place))},px,rd),g,haze);
  // The light of the way falls on the table.
  if(uLit>0.)for(int i=14;i<19;i++){float t=clamp(uLit-float(i-14),0.,1.)*(1.-clamp(uGone-float(i-14),0.,1.));if(t>0.)g=mix(g,PL,.5*t*exp(-max(length(p-F[o+i].xy)-F[o+i].z,0.)*1.7));}
  for(int i=0;i<19;i++){vec3 f=F[o+i];float far=length(p-f.xy);if(far>f.z*1.3)continue;vec3 c=i==0?uOwn[0]:i==5?uOwn[1]:uField;float t=1.,a=i<8?uOld:uNone*(1.-float((i-8)%3)*.27);
    if(i>=8&&i<14)c=mix(uField,i<11?VS:GS,uNone);if(i==6)c=mix(uField,YS,uNone); // music, a market, a drink: the icons lie on top (six.web.tsx)
    if(i>=14){t=pop(uLit-float(i-14));a=1.-clamp(uGone-float(i-14),0.,1.);c=YS;}
    if(t<=0.)continue;g=mix(g,c,a*aa(far-f.z*t,px));}
  vec2 s=p-${ofBoard((b) => vec(b.sofa))};if(abs(s.x)<4.&&abs(s.y)<3.)g=sofa(g,s,${ofBoard((b) => b.seat.toFixed(3))},px);
  return g;}
// A friend's colour as in the picture: flat, darker towards the ground, the face seen from the front. uFace: how far the lids are down, look x, look y, mouth (-1 flat, 0 a smile, 1 amazed).
vec3 skin(int i,vec3 l,vec3 n){vec3 c=BODY[i]*mix(1.,.66,smoothstep(.10,-.95,n.z));if(l.y>0.)return c;
  vec2 f=l.xz-uFace[i].yz*.06,e=vec2(abs(f.x)-.166,f.y-.375),q=f-vec2(0,.353);
  float lid=uFace[i].x,eye=lid>.93?max(abs(length(e-vec2(0,.02))-.045)-.012,e.y-.012):max(length(e)-.043,e.y-mix(.05,-.045,lid));
  float smile=max(abs(length(q)-.036)-.0125,q.y),flat_=length(vec2(max(abs(q.x)-.036,0.),q.y+.016))-.0125,wow=length((q+vec2(0,.02))/vec2(1.,1.15))-.042;
  float mouth=uFace[i].w<0.?mix(smile,flat_,-uFace[i].w):mix(smile,wow,uFace[i].w);
  return mix(c,BODY[i]*.56,1.-smoothstep(-.004,.004,min(eye,mouth)));}
vec3 shade(vec3 ro,vec3 rd,int m,vec2 rg){float tp=-ro.z/rd.z;int id=-1;float t=rg.x;bool hit=false;
  if(m!=0){rg.y=min(rg.y,tp+.2);for(int i=0;i<80&&t<rg.y;i++){float d=objs(ro+rd*t,m,id);if(d<.00012*t){hit=true;break;}t+=d*.85;}}
  seen=!hit||id>5?5:id==5?6:id;
  if(hit){vec3 p=ro+rd*t,c;int z;vec2 e=vec2(.002,0);
    vec3 n=normalize(vec3(objs(p+e.xyy,m,z)-objs(p-e.xyy,m,z),objs(p+e.yxy,m,z)-objs(p-e.yxy,m,z),objs(p+e.yyx,m,z)-objs(p-e.yyx,m,z)));
    if(id<4) c=lin(skin(id,uM[id]*(p-uP[id])/uS[id].xxy,uM[id]*n))*mix(vec3(.72,.62,.70),vec3(1),mix(.45,1.,shadow(p+n*.03,5.)));
    else if(id>4){vec3 l=inPin(id-5,p);vec3 own=id==5?FL:id==6?VS:id==7?OS:GS;float e=smoothstep(.03,.0,length(l-HOLE)-HR);
      c=lin(own*mix(1.,.62,smoothstep(.15,-.95,dot(n,S))))*mix(vec3(.72,.62,.70),vec3(1),mix(.45,1.,shadow(p+n*.03,5.)));
      float on=uPin[id-5].w;c=mix(c,mix(mix(lin(mix(own,PL,.8)*.6),lin(mix(BODY[1],BODY[0],.6)),min(on*2.,1.)),lin(mix(mix(YS,BODY[0],.45),mix(YS,PA,.4),smoothstep(-.46,-.3,l.y))),max(on*2.-1.,0.)),e);}
    else {c=mix(lin(vec3(.93,.80,.88)),lin(PA),smoothstep(-.1,.85,dot(n,S)))*mix(vec3(.80,.66,.75),vec3(1),occ(p,n,m));c=mix(c,lin(INK),1.-smoothstep(-.008,.006,pips(uDM*(p-uDie.xyz)/uDie.w)));}
    return c*mix(.45,1.,uLight);}
  vec3 p=ro+rd*tp;float px=tp/uRes.y*2.*uTan.y*1.15;vec2 r2;int ms=cull(p+vec3(0,0,.01),vec3(0,0,1),.85,r2);float o=ms!=0?occ(p,vec3(0,0,1),ms):1.;
  return lin(table(p.xy,px,rd))*mix(vec3(.55,.33,.47),vec3(1),mix(.3,1.,shadow(p+vec3(0,0,.01),5.)))*mix(vec3(.62,.40,.54),vec3(1),o);}
void main(){vec3 c=vec3(0),x=vec3(1,0,0);vec2 rg,f=(gl_FragCoord.xy/uRes*2.-1.)*uTan;haze=smoothstep(.2,.52,gl_FragCoord.y/uRes.y*2.-1.);
  int n=cull(uEye,normalize(x*f.x+uY*f.y+uZ),.03,rg)==0?1:uAA; // only near a friend or the die one look is not enough
  for(int a=0;a<n;a++)for(int b=0;b<n;b++){vec2 s=(vec2(float(a),float(b))+.5)/float(n)-.5;f=((gl_FragCoord.xy+s)/uRes*2.-1.)*uTan;
    vec3 rd=normalize(x*f.x+uY*f.y+uZ);int m=cull(uEye,rd,0.,rg);c+=pow(clamp(shade(uEye,rd,m,rg),0.,1.),vec3(1./2.2));}
  O=vec4(c/float(n*n),1);V=vec4((clamp(uVel[seen],-63.,63.)*2.+128.)/255.,0,1);}`; // how fast it goes past, for MOTION

/** Motion blur, as a camera sees it: each pixel is drawn out along its own way through the frame (V above, in px). */
export const MOTION = `#version 300 es
precision highp float;
out vec4 O; uniform vec2 uRes; uniform sampler2D uPicture,uWay;
vec2 way(vec2 p){return (texture(uWay,p).rg*255.-128.)*.5;}
void main(){vec2 p=gl_FragCoord.xy/uRes,v=way(p);float l=length(v);if(l<.8){O=texture(uPicture,p);return;}
  float all=0.;vec3 c=vec3(0);int n=int(clamp(l*.75,6.,32.));
  for(int i=0;i<n;i++){vec2 q=p+v*((float(i)+.5)/float(n)-.5)/uRes;float w=distance(way(q),v)<l*.4+2.?1.:.12;c+=texture(uPicture,q).rgb*w;all+=w;} // what goes another way hardly mixes in
  O=vec4(c/all,1);}`;
