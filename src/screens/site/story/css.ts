// The partner pages' stylesheet (docs/tech/SITE.md "The partner pages"; mock-up docs/design/mockups/partner-pages-4.html).
// Web only. Classes live under `.st`, keyframes start with `st-`. Colours come from the theme as variables. What moves with
// the scroll reads a variable that scroll.ts writes: --s (a scene's way through the window), --e (a sheet arriving),
// --f / --lvl (the ground of the brands' line), --p (the film's progress), --l / --o (a slide's), --g (the end rising).
import { brandSurface as b, categoryColors as c, colors, signColors, siteMotion as sm, siteStory as s } from '@/constants/theme';

const vars = `
--ink:${b.ink};--flam:${b.flamingo};--blue:${b.blue};--plum:${b.plum};--white:${b.onBlue};--soft:${b.onRecap};--paper:${s.paper};
--green:${c.green.soft};--violet:${c.violet.soft};--go:${s.kinds[0].strong};--g1:${s.greys[0]};--g2:${s.greys[1]};--g3:${s.greys[2]};--g4:${s.greys[3]};--grp:${s.greys[0]};
--mint:${signColors.mint};--lamp:${s.art.cap};--dusk:${s.dusk};--night:${s.night};--k:${s.kinds[0].strong};--ks:${s.kinds[0].ground};
--st-canvas:${String(colors.background)};--st-label:${String(colors.label)};--st-quiet:${String(colors.secondaryLabel)};--mut:color-mix(in srgb,var(--ink) 72%,transparent);
--disp:Unbounded_800ExtraBold,sans-serif;--body:DMSans_400Regular,sans-serif;--bold:DMSans_700Bold,sans-serif;
--scene:clamp(262px,35svh,320px);--hall:330px;--nights:clamp(240px,38svh,400px);
--spring:${sm.spring};--out:${sm.out};
--h1:clamp(32px,5.7vw,78px);--h2:clamp(30px,4vw,54px);--p:clamp(18px,1.7vw,22px)`;

export const STORY_CSS = `
.st{${vars};position:relative;color:var(--ink);font:21px/1.45 var(--body);overflow-x:clip}
.st *{box-sizing:border-box}
.st :is(h1,h2,h3,p,ul,dl,dd,figure){margin:0;padding:0;font-weight:400}
.st b{font-weight:400;font-family:var(--bold)}
.st button{font:inherit;color:inherit}
.st .btn{border:0;cursor:pointer;display:inline-flex;align-items:center;min-height:56px;padding:0 28px;border-radius:99px;background:var(--blue);color:var(--white);font:18px var(--bold);text-decoration:none;transition:transform .5s var(--spring)}
.st .btn:hover{transform:scale(1.04)}
.st .btn:active{transform:scale(.97);transition-duration:.12s}
.st .btn.on-brand{background:var(--white);color:var(--k)}
.st .U,
.st h1,
.st h2{font-family:var(--disp);font-weight:400;letter-spacing:-.035em}
.st h1{font-size:var(--h1);line-height:1.12}
.st h2{font-size:var(--h2);line-height:1.14;text-wrap:balance}
.st .p{font-size:var(--p);line-height:1.45;color:var(--mut);text-wrap:balance}
.st .hero{position:relative;height:100svh;min-height:660px;overflow:hidden;display:flex;flex-direction:column;align-items:center;text-align:center;padding:clamp(84px,11.5svh,116px) 16px 0;gap:18px}
.st .hero>:not(nav){position:relative;z-index:2}
.st .w{display:inline-block;white-space:pre}
.st .hero.go .w{animation:st-rise .8s var(--out) both;animation-delay:calc(var(--i)*70ms)}
.st .hero.go .late{animation:st-rise .8s var(--out) both;animation-delay:var(--d)}
@keyframes st-rise{from{opacity:0;transform:translateY(.55em)}}
.st .w.long{white-space:normal;overflow-wrap:anywhere}
.st .kind{display:inline-block;background:var(--k);color:var(--white);border-radius:.22em;padding:0 .2em .03em;transition:background .4s}
.st .seg{display:flex;gap:6px;padding:6px;margin-top:14px;border-radius:99px;background:color-mix(in srgb,var(--ink) 22%,transparent);pointer-events:auto}
.st .seg button{min-height:44px;padding:0 20px;border:0;border-radius:99px;background:none;font-size:17px;font-family:var(--bold);cursor:pointer;color:var(--white);transition:background .3s,color .3s}
.st .seg button[aria-pressed=true]{background:var(--white);color:var(--k)}
.st .scene{position:absolute!important;left:0;right:0;bottom:0;height:270px;z-index:1!important;pointer-events:none}
.st .bar{position:absolute;z-index:2;left:0;right:0;bottom:0;height:118px;background:var(--k);transition:background .4s;display:grid;place-items:center;overflow:hidden;box-shadow:inset 0 14px 0 color-mix(in srgb,var(--white) 16%,transparent)}
.st .seats{position:absolute;left:0;right:0;margin:0 auto;bottom:104px;width:min(940px,100%);display:flex;justify-content:space-around}
.st .seat{position:relative;width:23%;height:150px}
.st .seat img{position:absolute;z-index:1;bottom:0;left:6%;width:136px;height:130px;object-fit:contain;object-position:bottom}
.st .seat .ob{position:absolute;z-index:3;bottom:0;left:calc(6% + 108px);width:78px;height:107px}
.st .hero.go .seat img{animation:st-peek .8s var(--spring) both;animation-delay:calc(.7s + var(--i)*110ms)}
@keyframes st-peek{from{transform:translateY(130px)}}
.st .ob svg{display:block;width:100%;height:100%;overflow:visible}
@keyframes st-drop{from{opacity:0;transform:translateY(-120px) rotate(-14deg)}}
.st .sheet{position:relative;isolation:isolate;margin-top:-56px;clip-path:inset(0 round calc(var(--e,1)*56px) calc(var(--e,1)*56px) 0 0)}
.st .hero{padding-bottom:0}
.st .hero{isolation:isolate;height:calc(100svh + 56px)!important}
.st .hero>.scene,
.st .hero>.hall{bottom:56px!important}
.st .hero>.scene .bar{box-shadow:inset 0 14px 0 color-mix(in srgb,var(--white) 16%,transparent),0 57px 0 var(--k)}
.st .film>.sec{padding-bottom:56px;height:calc(135svh + 56px)}
.st .film>.sec.sheet{isolation:auto}
.st .say{height:340svh;position:relative}
.st .pin{position:sticky;top:0;height:100svh;overflow:hidden}
.st .ln{position:absolute;z-index:4;inset:0;display:grid;place-items:center;text-align:center;padding:0 16px;font:400 clamp(33px,5.6vw,76px)/1.18 var(--disp);letter-spacing:-.04em;opacity:0;visibility:hidden;transition:transform .7s cubic-bezier(.6,-.1,.3,1),opacity .45s,visibility 0s .7s}
.st .ln.on{opacity:1;visibility:visible;transition:opacity .2s}
.st .ln b{display:inline-block;font-family:inherit;opacity:.13;transform:translateY(.12em);transition:opacity .35s,transform .5s var(--spring)}
.st .ln b.lit{opacity:1;transform:none}
.st .ln mark{white-space:nowrap;background:linear-gradient(var(--mk,var(--flam)),var(--mk,var(--flam))) 0 50%/0 100% no-repeat;color:inherit;border-radius:.2em;padding:0 .16em;margin:0;transition:background-size .6s .1s var(--out);-webkit-box-decoration-break:clone}
.st .ln mark:has(.lit){background-size:100% 100%}
.st .ln.past.wipe{transform:translateX(110vw) rotate(6deg);opacity:0}
.st .ln.past.lift{transform:translateY(-18svh);opacity:0}
.st .feed{position:absolute;z-index:1;top:-14%;width:210px;display:grid;gap:64px;transform:translateY(calc(var(--s)*-900px)) rotate(var(--r))}
.st .feed>div{transition:transform .8s cubic-bezier(.6,-.1,.3,1),opacity .6s;transition-delay:calc(var(--i)*35ms)}
.st .ad{border-radius:22px;padding:14px;background:var(--g1);display:grid;gap:9px;color:color-mix(in srgb,var(--ink) 42%,transparent);font-size:12px;font-family:var(--bold)}
.st .ad i{display:block;border-radius:12px;background:var(--g2);height:110px}
.st .ad u{display:block;height:9px;border-radius:9px;background:var(--g2);width:var(--w)}
.st .chat{width:240px;gap:92px;opacity:.75;transition:opacity .5s}
.st .chat i{display:block;height:46px;border-radius:23px;background:var(--g1);width:var(--w)}
.st .chat i.me{margin-left:auto;background:var(--violet)}
.st .four:not([data-now="0"]):not([data-now="1"]) .chat{opacity:0}
.st .say:not(.four):not([data-now="0"]) .feed>div{transform:translateX(120vw) rotate(12deg);opacity:0}
.st .flood{position:absolute;z-index:2;inset:0;transform:translateY(calc(104% - var(--f,0)*104%))}
.st .flood .body{position:absolute;inset:0;background:var(--ks)}
.st .fx{position:absolute;inset:0;overflow:hidden}
.st [data-kind="0"] .flood .body{top:calc(var(--lvl,0)*58%)}
.st [data-kind="0"] .fx svg.wv{position:absolute;left:0;width:200%;height:64px;top:calc(var(--lvl,0)*58% - 62px);transform:translateX(calc(var(--s)*-50%));fill:var(--ks)}
.st [data-kind="0"] .fx{overflow:visible}
.st .bb{position:absolute;border-radius:50%;background:color-mix(in srgb,var(--white) 60%,transparent);bottom:calc(-10% + var(--s)*var(--v)*1%)}
.st .bite{position:absolute;transform:scale(.2);opacity:0;transition:transform .5s var(--spring),opacity .1s}
.st .bite svg{display:block;width:100%;height:100%;overflow:visible}
.st .bite.on{transform:none;opacity:1}
.st .crumb{position:absolute;border-radius:40%;background:var(--k);opacity:0}
.st .bite.on .crumb{animation:st-crumb 1s cubic-bezier(.4,0,.9,.6) both;animation-delay:calc(var(--i)*40ms)}
@keyframes st-crumb{from{opacity:.9;transform:none}to{opacity:0;transform:translate(var(--cx),46svh) rotate(200deg)}}
.st [data-kind="2"] .flood{transform:translateY(calc(104% - var(--f,0)*104%)) rotate(calc((var(--s) - .6)*7deg));transform-origin:50% 0}
.st [data-kind="2"] .flood .body{top:27%;left:9vw;right:9vw;bottom:-20%;border-radius:26px 26px 0 0}
.st [data-kind="2"] .fx{overflow:visible}
.st [data-kind="2"] .fx svg{position:absolute;left:50%;top:27%;width:34vw;translate:-50% -92%;overflow:visible}
.st .mate{--x:0;--y:0;position:absolute;z-index:3;left:50%;top:50%;width:128px;height:122px;margin:-61px 0 0 -64px;transform:translate(var(--x),var(--y)) scale(var(--z,1));transition:transform .9s var(--spring)}
.st .mate img{width:100%;height:100%;object-fit:contain}
.st .bub::after{content:"";position:absolute;left:50%;top:calc(100% - 7px);width:16px;height:16px;margin-left:-8px;background:inherit;border-radius:4px;transform:rotate(45deg)}
.st .bub{position:absolute;bottom:103%;left:50%;translate:-50% 0;padding:12px 18px;border-radius:22px;background:var(--white);font-size:19px;font-family:var(--bold);white-space:nowrap;box-shadow:0 10px 30px -10px color-mix(in srgb,var(--ink) 35%,transparent);opacity:0;transform:translateY(16px) scale(.6);transition:.18s}
.st .bub.on{opacity:1;transform:none;transition:opacity .2s,transform .6s var(--spring);transition-delay:calc(.1s + var(--i)*110ms)}
.st .bub.yes{background:var(--go);color:var(--white)}
.st .wires{position:absolute;z-index:2;left:50%;top:50%;width:1000px;height:700px;translate:-50% -50%}
.st .wires line{stroke:var(--ink);stroke-width:5;stroke-linecap:round;stroke-dasharray:1 14;opacity:0;transition:opacity .25s}
.st [data-now="2"] .wires line{opacity:.55;transition:opacity .4s .45s;animation:st-run 1s linear infinite}
@keyframes st-run{to{stroke-dashoffset:-15}}
.st .wires .nar{display:none}
.st .wash{position:absolute;inset:0;transition:background .6s}
.st .wash::before,
.st .wash::after{content:"";position:absolute;width:70vw;aspect-ratio:1;border-radius:50%;left:calc(-20vw + var(--s)*50vw);top:calc(40svh - var(--s)*60svh);background:radial-gradient(circle,color-mix(in srgb,var(--white) 75%,transparent),transparent 65%)}
.st .wash::after{left:auto;right:calc(-10vw + var(--s)*30vw);top:calc(-30svh + var(--s)*60svh)}
.st .cmp{padding:15svh max(16px,calc((100vw - 1160px)/2)) 16svh}
.st .cmp h2{max-width:13em;margin-bottom:48px}
.st .cols{display:grid;grid-template-columns:1fr 1fr 1.5fr;gap:16px}
.st .col{position:relative;border-radius:32px;background:var(--grp);padding:28px;min-height:520px;display:flex;flex-direction:column;overflow:hidden;opacity:0;transform:translateY(60px);transition:.7s var(--out)}
.st .col.in{opacity:1;transform:none;transition-delay:calc(var(--i)*140ms)}
.st .col h3{font:400 24px/1.2 var(--disp);letter-spacing:-.03em}
.st .col .shot{position:relative;flex:1;margin:18px -28px;overflow:hidden}
.st .col .a{font-size:20px;line-height:1.35;font-family:var(--bold);text-wrap:balance}
.st .col.us{background:var(--ks);transition:.7s var(--out),background .4s}
.st .col.us h3{font-size:34px}
.st .col.us .a{font-size:25px;line-height:1.3}
.st .col.us .shot{margin-bottom:22px}
.st .walk{position:absolute;bottom:0;left:0;display:flex;gap:26px;transform:translateX(calc(-340px + var(--s)*420px))}
.st .walk i{width:44px;height:92px;border-radius:44px 44px 0 0;background:var(--g3);filter:blur(2.5px)}
.st .board{text-align:center;position:absolute;left:50%;top:14px;translate:-50% 0;width:190px;height:118px;border-radius:14px;background:var(--white);border:7px solid var(--g4);display:grid;place-items:center;font:400 17px var(--disp);color:var(--g4)}
.st .board::after{content:"";position:absolute;top:100%;width:10px;height:200px;background:var(--g4);margin-top:7px}
.st .tel{position:absolute;left:50%;top:14px;translate:-50% 0;width:170px;height:320px;border-radius:30px;border:7px solid var(--g4);overflow:hidden;background:var(--white)}
.st .tel .run{display:grid;gap:10px;padding:10px;transform:translateY(calc(var(--s)*-760px))}
.st .tel .ad{font-size:11px;padding:10px;border-radius:14px}
.st .tel .ad i{height:70px}
.st .solo img{position:absolute;left:50%;bottom:0;width:178px;height:170px;object-fit:contain;margin-left:-138px;transform:translateY(calc((1 - var(--in,0))*60px));transition:transform .8s var(--spring)}
.st .solo .ob{position:absolute;left:50%;bottom:0;width:96px;height:132px;margin-left:44px}
.st .tagc{position:absolute;padding:10px 16px;border-radius:99px;background:var(--white);font-size:16px;font-family:var(--bold);opacity:0;transform:scale(.4)}
.st .in .tagc{opacity:1;transform:none;transition:opacity .2s,transform .7s var(--spring);transition-delay:calc(.6s + var(--i)*160ms)}
.st .in .solo img{--in:1}
.st .film{position:relative;isolation:isolate;overflow-x:clip}
.st .sec{height:135svh}
.st .sec .tx{position:sticky;top:0;height:100svh;display:flex;flex-direction:column;justify-content:center;gap:18px;padding-left:max(88px,calc((100vw - 1120px)/2 + 64px));width:calc(50vw + 24px)}
.st .sec .p{color:inherit;opacity:.85;max-width:20em}
.st .sec .n{font:400 20px var(--disp);opacity:.55}
.st .over{position:absolute;inset:0;pointer-events:none;z-index:3}
.st .over>div{position:sticky;top:0;height:100svh}
.st .pic{position:absolute;top:50%;left:calc(75vw - 24px);width:460px;height:600px;margin:-300px 0 0 -230px}
.st .lay{position:absolute;inset:0}
.st .rail{position:absolute;left:max(24px,calc((100vw - 1120px)/2));top:50%;height:360px;margin-top:-180px;width:12px;border-radius:99px;color:var(--ink);background:color-mix(in srgb,currentColor 16%,transparent);transition:color .6s,background .6s}
.st .rail i{position:absolute;left:0;right:0;top:0;height:calc(12px + var(--p,0)*(100% - 12px));border-radius:99px;background:currentColor}
.st .rail img{position:absolute;left:-17px;top:calc(var(--p,0)*100%);width:46px;height:44px;margin-top:-24px}
.st .pop{opacity:0;transform:scale(.3);transition:.15s}
.st .on .pop{opacity:1;transform:none;transition:opacity .2s,transform .7s var(--spring);transition-delay:calc(.05s + var(--i)*110ms)}
.st .dev{position:absolute;left:85px;top:0;width:290px;height:600px;border-radius:48px;background:var(--ink);padding:9px;box-shadow:0 0 0 1px color-mix(in srgb,var(--white) 18%,transparent)}
.st .scr{position:relative;height:100%;border-radius:39px;overflow:hidden;background:var(--paper);font-size:15px;line-height:1.35;color:var(--ink)}
.st .card{margin:0 10px 14px;border-radius:24px;overflow:hidden;background:var(--g1);transform:translateY(calc((.5 - var(--l,0))*40px))}
.st .card .ph{height:150px;background:var(--ks);display:flex;justify-content:center;align-items:flex-end;gap:10px;padding-bottom:12px;transition:background .4s}
.st .card .ob{width:56px;height:88px}
.st .card .ti{padding:12px 14px}
.st .card .ti b{display:block;font-size:17px}
.st .hem{display:flex;align-items:center;gap:9px;padding:12px 12px;line-height:1.25;background:var(--k);color:var(--white);font-family:var(--bold);transition:background .4s}
.st .hem .U{font-size:19px}
.st .hem small{display:block;font-size:12.5px}
.st .hem .lg{margin-left:auto}
.st .lg{flex:none;width:40px;height:40px;border-radius:12px;background:var(--white);color:var(--k);display:grid;place-items:center;font:400 19px var(--disp)}
.st .fan{position:absolute;inset:0}
.st .fan .ob{position:absolute;left:50%;top:130px;width:168px;height:231px;margin-left:-84px;transform-origin:50% 185%;transform:rotate(calc(var(--a)*var(--o,0)*1deg))}
.st .thr{position:absolute;inset:0;width:100%;height:100%;z-index:2;overflow:visible}
.st .thr path{fill:none;stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:calc(1 - clamp(0,var(--o,0)*1.6 - var(--d),1))}
.st .thr .m{fill:var(--k);stroke:var(--white);stroke-width:3;stroke-dasharray:none;transform-box:fill-box;transform-origin:50% 100%;transform:scale(clamp(0,var(--o,0)*4 - 2.6,1))}
.st .thr .m2{fill:var(--white);transform-box:fill-box;transform-origin:50% 50%;transform:scale(clamp(0,var(--o,0)*4 - 2.8,1))}
.st .pinn{z-index:3;position:absolute;width:76px;height:76px;border-radius:24px;background:var(--white);padding:9px;box-shadow:0 8px 18px -4px color-mix(in srgb,var(--ink) 45%,transparent)}
.st .pinn .ob{height:100%}
.st .rep{position:absolute;left:0;right:0;top:50%;translate:0 -50%;border-radius:34px;background:var(--paper);color:var(--ink);padding:28px;display:flex;flex-direction:column;font-size:17px}
.st .rep header{display:flex;align-items:center;gap:12px;padding-bottom:20px;font-family:var(--bold);font-size:19px}
.st .rep header .lg{background:var(--k);color:var(--white)}
.st .rep header em{margin-left:auto;font-style:normal;font-size:14px;padding:5px 12px;border-radius:99px;background:var(--grp);color:var(--mut)}
.st .rep .big{display:flex;align-items:baseline;gap:12px}
.st .rep .big .U{font-size:76px;line-height:1;font-variant-numeric:tabular-nums}
.st .meter{height:14px;border-radius:9px;background:var(--g2);margin:16px 0 8px;overflow:hidden}
.st .meter i{display:block;height:100%;border-radius:9px;background:var(--k);width:62.4%;transform-origin:0;transform:scaleX(0);transition:transform 1.2s .2s var(--out)}
.st .on .meter i{transform:none}
.st .rep .r{display:grid;grid-template-columns:128px 1fr 40px;align-items:center;gap:12px;padding:13px 0;border-top:1px solid color-mix(in srgb,var(--ink) 10%,transparent)}
.st .rep .r i{height:22px;border-radius:7px;background:var(--ks);transform-origin:0;transform:scaleX(0);transition:transform .9s var(--out);transition-delay:calc(.35s + var(--i)*120ms)}
.st .on .rep .r i{transform:none}
.st .rep .r b{text-align:right}
.st .rep .sum{margin:12px 0 26px;font-family:var(--bold)}
.st .ev{border-radius:22px;background:var(--violet);padding:16px;margin:0 14px;font-size:15px}
.st .ev .U{font-size:21px;line-height:1.15;overflow-wrap:anywhere}
.st .ev small{font-size:13px;font-family:var(--bold);display:block;margin-bottom:4px}
.st .ev.out{position:absolute;z-index:3;left:44px;right:44px;margin:0;padding:18px 20px;box-shadow:0 18px 40px -14px color-mix(in srgb,var(--ink) 50%,transparent)}
.st .ev.out .U{font-size:25px}
.st .row{display:flex;justify-content:space-between;gap:12px;padding:15px 4px;margin:0 14px;border-bottom:1px solid color-mix(in srgb,var(--ink) 10%,transparent)}
.st .row b{text-align:right}
.st .scr .t{font:400 21px/1.15 var(--disp);letter-spacing:-.03em;padding:56px 18px 14px}
.st .vb{height:10px;border-radius:9px;background:color-mix(in srgb,var(--ink) 10%,transparent);overflow:hidden;margin:12px 16px}
.st .vb i{display:block;height:100%;border-radius:9px;background:var(--plum);transform:scaleX(0);transform-origin:0;transition:transform 1s .2s var(--out)}
.st .on .vb i{transform:scaleX(var(--v))}
.st .faces{display:flex;justify-content:center;margin:6px 0 22px}
.st .faces img{width:54px;height:54px;object-fit:contain;border-radius:99px;background:var(--flam);border:3px solid var(--paper);margin:0 -5px;padding:5px}
.st .ok{margin:16px 14px;text-align:center;padding:14px;border-radius:99px;background:var(--blue);color:var(--white);font-family:var(--bold)}
.st .hall{position:absolute!important;z-index:1!important;left:50%;bottom:0;width:1180px;height:330px;margin-left:-590px;pointer-events:none}
.st .seatc{fill:var(--plum);opacity:.2;transform-box:fill-box;transform-origin:center}
.st .go .seatc,
.st [data-wave="1"] .seatc,
.st .seen .seatc{animation:st-told .9s var(--out) both;animation-delay:calc(var(--w)*1ms)}
.st .hero [data-wave="1"] .seatc{animation-name:st-again;animation-delay:calc(var(--w)*1ms - .9s)}
@keyframes st-told{0%{opacity:.2;transform:none}35%{opacity:1;transform:scale(1.5)}100%{opacity:1;transform:none}}
@keyframes st-again{0%,100%{opacity:1;transform:none}35%{opacity:1;transform:scale(1.5)}}
.st .dome{position:absolute;left:50%;bottom:0;width:420px;height:150px;translate:-50% 0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:26px 20px 0;color:var(--flam);text-align:center}
.st .dome small{font-size:16px;color:var(--soft);font-family:var(--bold)}
.st .dome .U{font-size:32px;line-height:1.12;overflow-wrap:anywhere}
.st .discs{display:flex;justify-content:center;gap:clamp(16px,2.6vw,40px);margin-top:clamp(12px,3svh,34px)}
.st .disc{flex:none;width:min(30vw,410px,53svh);border:0;background:none;padding:0;cursor:pointer;text-align:center;transition:translate .6s var(--spring)}
.st .disc:hover{translate:0 -12px}
.st .disc svg{display:block;width:100%;overflow:visible}
.st svg[data-disc] text{font:400 34px var(--disp);letter-spacing:-.04em}
.st .hero.go .disc{animation:st-up2 1s var(--spring) both;animation-delay:calc(.4s + var(--i)*130ms)}
@keyframes st-up2{from{opacity:0;transform:translateY(40%) scale(.8)}}
.st .it{transform-box:fill-box;transform-origin:center}
.st .hero.go .it,
.st .disc:hover .it,
.st .seen .it{animation:st-it .7s var(--spring) both;animation-delay:calc(var(--b,0ms) + var(--i)*var(--g,60ms))}
.st .hero.go .it{--b:.9s}
@keyframes st-it{from{opacity:0;transform:scale(0)}}
.st .stack{position:sticky;top:0;height:100svh;display:grid;grid-template-columns:1fr 1fr;align-items:center;gap:4vw;padding:0 max(32px,calc((100vw - 1120px)/2));border-radius:48px 48px 0 0;overflow:hidden}
.st .stack+.stack{box-shadow:0 -20px 60px -20px color-mix(in srgb,var(--ink) 35%,transparent)}
.st .stack .tx{display:flex;flex-direction:column;align-items:flex-start;gap:20px}
.st .stack .p{max-width:22em;color:inherit}
.st .stack .art{justify-self:center;position:relative}
.st .stack .art>svg{display:block;width:min(440px,78vw)}
.st .stacks{position:relative;isolation:isolate}
.st .wk{display:flex;gap:9px}
.st .wk div{width:52px;height:300px;border-radius:99px;background:color-mix(in srgb,var(--soft) 12%,transparent);padding:5px;display:flex;flex-direction:column-reverse;gap:5px}
.st .wk .tu{background:none;box-shadow:inset 0 0 0 3px var(--flam)}
.st .wk i{flex:none;width:42px;height:42px;border-radius:99px;background:color-mix(in srgb,var(--flam) 36%,transparent)}
.st .wk .tu i{background:var(--flam);opacity:0;transform:translateY(-150px)}
.st .seen .tu i{opacity:1;transform:none;transition:opacity .15s,transform .7s var(--spring);transition-delay:calc(.35s + var(--i)*150ms)}
.st .end{height:100svh;min-height:640px;overflow:hidden;display:flex;flex-direction:column;align-items:center;text-align:center;gap:20px;padding:13svh 16px 0}
.st .end>*{position:relative;z-index:2}
.st .end h2{font-size:var(--h1);line-height:1.12}
.st .end .p{color:inherit}
.st .end .fine{font-size:16px;opacity:.85}
@media (max-width:800px){
.st .hero{gap:15px;padding-top:86px}
.st .scene{height:210px}
.st .seat{height:100px}
.st .seat img{width:70px;height:67px;left:0}
.st .seat .ob{left:49px;width:40px;height:55px}
.st .feed{width:150px}
.st .mate{width:84px;height:80px;margin:-40px 0 0 -42px}
.st .bub{font-size:16px;padding:9px 14px}
.st .cols{grid-template-columns:1fr}
.st .col{min-height:420px}
.st .col .shot{min-height:230px}
.st .sec .tx{width:100%;justify-content:flex-start;padding:40px 20px 0;gap:10px}
.st .sec .n{font-size:16px}
.st .rail{display:none}
.st .pic{left:50%;top:auto;bottom:84px;margin:0 0 0 -230px;transform:scale(.72);transform-origin:50% 100%}
.st .hall{zoom:.68}
.st .stack{display:flex;flex-direction:column;justify-content:flex-start;align-items:stretch;gap:36px;padding:44px 20px 0;border-radius:36px 36px 0 0}
.st .stack .art{align-self:center}
.st .stack .wk{zoom:.82}
.st .discs{flex-direction:column;align-items:center;gap:14px;margin-top:4px}
.st .disc{width:196px}
.st .disc:nth-child(1){margin-left:-128px}
.st .disc:nth-child(2){margin:-46px -128px 0 0}
.st .disc:nth-child(3){margin:-46px 0 0 -128px}
.st .wires .wid{display:none}
.st .wires .nar{display:inline}
}
.st .hero>.top{position:absolute;z-index:6;top:0;left:0;right:0}
.st .hero.canvas,.st .sheet.canvas{background:var(--st-canvas);color:var(--st-label);--mut:var(--st-quiet)}
.st .act{width:min(520px,100%);text-align:left}
.st .col{color:var(--ink);--mut:color-mix(in srgb,var(--ink) 72%,transparent)}
.st .scene:not(.x){z-index:1}
.st .end .act{z-index:3}
.st .lines{white-space:pre-line}
.st [aria-hidden=true]{user-select:none;-webkit-user-select:none}
.st .hero{justify-content:safe center;padding-top:76px;padding-bottom:calc(var(--pic,0px) + 56px)}
.st .hero>.scene{height:var(--scene)}
.st .turn{display:inline-grid;overflow:hidden;vertical-align:bottom;padding:0;transition:width .55s var(--out),background .55s}
.st .turn>span{grid-area:1/1;justify-self:start;padding:0 .2em .03em;white-space:nowrap;opacity:0;transform:translateY(.7em);transition:opacity .22s,transform .4s var(--out)}
.st .turn>.now{opacity:1;transform:none;transition:opacity .35s .14s,transform .6s .1s var(--out)}
.st .ob{display:block}
.st .card .ob,.st .pinn .ob{position:relative}
.st .three>span{position:absolute;inset:0;opacity:0;transform:translateY(10px) scale(.82);transform-origin:50% 100%;transition:opacity .22s,transform .35s var(--out);transition-delay:calc(var(--i,0)*35ms)}
.st .three>.now{opacity:1;transform:none;transition:opacity .3s,transform .6s var(--out);transition-delay:calc(.14s + var(--i,0)*45ms)}
.st .hero.go .seat .ob{animation:st-drop .7s var(--out) both;animation-delay:calc(1.1s + var(--i)*90ms)}
.st .bar,.st .hem,.st .card .ph,.st .brand,.st .col.us{transition:background .55s}
.st .col.us{transition:opacity .7s var(--out),transform .7s var(--out),background .55s}
.st .card .shop{object-fit:contain}
.st .tables{position:absolute;inset:0;z-index:1;transition:opacity .5s}
.st .tables>div{position:absolute;width:clamp(74px,9.5vw,130px);translate:-50% -50%;opacity:.16}
.st .tables svg,.st .top svg{display:block;width:100%;height:100%}
.st .four:not([data-now="0"]) .tables{opacity:0}
.st .mate.top{z-index:2;width:240px;height:240px;margin:-120px 0 0 -120px}
.st .house{position:absolute;inset:0;display:grid;place-content:center;text-align:center;font:15px/1.2 var(--bold);color:var(--flam);opacity:0;transform:scale(.6);transition:.2s}
.st .house .U{font-size:36px;line-height:1.1}
.st [data-now="3"] .house{opacity:1;transform:none;transition:opacity .2s .5s,transform .7s .5s var(--spring)}
.st .feed.second{margin-top:-190px}
.st .dark{background:var(--ink);color:var(--flam)}
.st .dark .p{color:var(--soft)}
.st .brand{background:var(--ks);transition:background .4s}
.st .wash{background:transparent}
.st [data-now="2"] .wash{background:var(--violet)}
.st [data-now="3"] .wash{background:var(--green)}
.st .four{height:500svh}
.st .stack h2{font-size:var(--h1)}
.st .qs{padding:clamp(16px,3vw,40px) 0 clamp(72px,8vw,120px)}
.st .ad.small{font-size:11px;padding:10px;border-radius:14px}
.st .ad.small i{height:70px}
.st .feedtop{height:124px;margin-bottom:8px}
.st .evtop{height:176px;background:linear-gradient(var(--violet) 150px,transparent 0)}
.st .ev+.row{margin-top:14px}
.st .ev.other{background:var(--g1)}
.st .dome .long{font-size:23px}
.st svg[data-disc] .small{font-size:28px}
.st .bite.top{width:max(38vw,300px);aspect-ratio:1;right:max(-15vw,-190px);top:max(-15vw,-190px)}
.st .bite.left{width:max(30vw,240px);aspect-ratio:1;left:min(-20vw,-150px);bottom:3svh}
.st .hero.ink{color:var(--flam);--mut:var(--soft)}
.st .hero.ink [data-m=venue-pill]:focus-within{outline-color:var(--flam)!important}
.st .day{background:var(--flam);color:var(--ink)}
.st .week{position:absolute!important;left:0;right:0;bottom:56px;display:grid;gap:14px;justify-items:center}
.st .week .ask{font:18px var(--bold)}
.st .week .nights{display:flex;gap:clamp(5px,1.1vw,14px);width:min(760px,100% - 32px);height:var(--nights)}
.st .week .nights button{flex:1;display:flex;flex-direction:column;gap:8px;padding:0;border:0;background:none;cursor:pointer;font:16px var(--bold);opacity:.75;transition:opacity .3s}
.st .week .nights button[aria-pressed=true],.st .nights button:hover{opacity:1}
.st .tube{flex:1;display:flex;flex-direction:column-reverse;align-items:center;gap:5px;padding:8px 6px 12px;border-radius:99px 99px 0 0;background:color-mix(in srgb,var(--soft) 12%,transparent);transition:background .3s,transform .6s var(--spring);transform-origin:50% 100%}
.st .week .nights button:hover .tube{transform:scaleY(1.03)}
.st .week .nights [aria-pressed=true] .tube{background:none;box-shadow:inset 0 0 0 3px var(--flam);margin-bottom:-6px;padding-bottom:18px}
.st .tube i{flex:none;width:min(42px,78%);aspect-ratio:1;border-radius:50%;background:color-mix(in srgb,var(--flam) 36%,transparent)}
.st .week .nights [aria-pressed=true] i{background:var(--flam);animation:st-land .7s var(--spring) both;animation-delay:calc(var(--first,0ms) + var(--i)*110ms)}
@keyframes st-land{from{opacity:0;transform:translateY(-190px)}}
.st h1,.st .ln p{text-wrap:balance}
.st .tiers{margin:0 14px;border-radius:22px;overflow:hidden;background:var(--plum);color:var(--white);font-family:var(--bold)}
.st .tiers>div{display:flex;align-items:center;gap:12px;padding:16px}
.st .tiers>div+div{border-top:1px solid color-mix(in srgb,var(--white) 22%,transparent)}
.st .tiers .U{font-size:22px;min-width:44px}
.st .tiers+.row{margin-top:12px}
.st .card .shop{width:auto;height:122px}
.st .live{background:var(--plum);color:var(--white);display:flex;flex-direction:column;align-items:center;gap:10px;padding-top:66px;text-align:center;font-size:15px}
.st .live small{font:14px var(--bold)}
.st .live>.U{font-size:21px;line-height:1.2;padding:0 16px}
.st .mint{background:var(--mint);color:var(--ink)}
.st .round{width:178px;height:178px;border-radius:50%;box-shadow:0 0 0 9px color-mix(in srgb,var(--white) 24%,transparent);display:grid;place-content:center;gap:2px;margin:14px 0 20px}
.st .round .U{font-size:27px}
.st .ours{position:absolute;z-index:4;left:18px;right:18px;top:436px;display:flex;align-items:center;gap:16px;padding:16px 18px;border-radius:26px;background:var(--white);box-shadow:0 18px 40px -14px color-mix(in srgb,var(--ink) 50%,transparent)}
.st .ours .mint{width:64px;height:64px;border-radius:18px}
.st .ours small{display:block;font-size:15px;color:var(--mut)}
.st .ours .U{font-size:26px;line-height:1.15}
.st .ours em{margin-left:auto;font:17px var(--bold);padding:10px 16px;border-radius:99px;background:var(--go);color:var(--white)}
.st .bars{display:flex;gap:10px;height:210px;margin-top:22px;text-align:center;font-size:15px}
.st .bars>div{flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:6px;color:var(--mut)}
.st .bars i{width:100%;height:calc(var(--h)*140px);border-radius:10px;background:var(--g2);transform:scaleY(0);transform-origin:50% 100%;transition:transform .8s var(--spring);transition-delay:calc(.2s + var(--i)*70ms)}
.st .on .bars i{transform:none}
.st .bars .on-day{color:var(--ink);font-family:var(--bold)}
.st .bars .on-day i{background:var(--plum)}
.st .cost{padding:0 0 72px}
.st .duo{display:grid;grid-template-columns:1.2fr 1fr;align-items:center;gap:4vw;padding:16svh max(24px,calc((100vw - 1120px)/2)) calc(16svh + 40px)}
.st .duo h2{margin-bottom:18px}
.st .duo .p{max-width:28em}
.st .trio{display:flex;justify-content:center;align-items:flex-end}
.st .trio .ob{width:min(11vw,140px);height:min(15.2vw,192px);margin:0 -2px;opacity:0;transform:translateY(-140px) rotate(-14deg)}
.st .seen .trio .ob{opacity:1;transform:rotate(calc((var(--i) - 1)*7deg));transition:opacity .2s,transform .8s var(--spring);transition-delay:calc(var(--i)*140ms)}
.st .flam{background:var(--flam)}
.st .why{display:grid;grid-template-columns:1fr 1.2fr;gap:5vw;align-items:start;padding:15svh max(24px,calc((100vw - 1160px)/2)) calc(7svh + 56px)}
.st .why .head{position:sticky;top:0;height:84svh;display:flex;flex-direction:column;justify-content:center;gap:20px}
.st .why h2{font-size:clamp(30px,3.3vw,48px)}
.st .pile{display:grid;gap:22svh}
.st .pile article{position:sticky;top:calc(5svh + var(--i)*60px);display:flex;flex-direction:column;gap:14px;min-height:min(560px,64svh);padding:20px 32px 32px;border-radius:36px;color:var(--ink);overflow:hidden}
.st .pile h3{font:400 clamp(22px,2.2vw,28px)/1.2 var(--disp);letter-spacing:-.035em;padding-bottom:14px}
.st .pile p{font-size:clamp(18px,1.5vw,21px);line-height:1.5;max-width:30em}
.st .pile .fact{font-family:var(--bold)}
.st .wart{margin-top:auto;padding-top:24px;display:flex;justify-content:center;align-items:flex-end;min-height:190px}
.st .wart>svg{display:block;max-width:100%;overflow:visible}
.st .wart .trio .ob{width:min(24vw,112px);height:min(33vw,154px);position:relative}
.st .talk{align-self:stretch;flex:1;display:flex;flex-direction:column;gap:10px;justify-content:flex-end}
.st .talk span{align-self:flex-start;padding:13px 20px;border-radius:24px 24px 24px 6px;background:var(--white);font:19px var(--bold)}
.st .talk span:nth-child(2){align-self:flex-end;border-radius:24px 24px 6px 24px;background:var(--ink);color:var(--flam)}
.st .talk span,.st .rows>div,.st .push,.st .chips span{opacity:0;transform:translateY(26px)}
.st .seen :is(.talk span,.rows>div,.push,.chips span),.st .seen.push{opacity:1;transform:none;transition:opacity .35s,transform .7s var(--spring);transition-delay:calc(.15s + var(--i,0)*170ms)}
.st .rows{align-self:stretch;flex:1;border-radius:26px;overflow:hidden;background:var(--white);align-self:flex-end}
.st .rows>div{display:flex;justify-content:space-between;align-items:baseline;gap:16px;padding:16px 22px;font-size:19px;color:var(--ink)}
.st .rows>div+div{border-top:1px solid color-mix(in srgb,var(--ink) 10%,transparent)}
.st .rows b{font:400 20px var(--disp);letter-spacing:-.03em;text-align:right}
.st .chips{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;align-items:center;align-self:center}
.st .chips span{position:relative;padding:12px 20px;border-radius:99px;background:var(--white);font:20px var(--bold)}
.st .chips .no{background:color-mix(in srgb,var(--white) 55%,transparent);color:color-mix(in srgb,var(--ink) 62%,transparent)}
.st .chips .no::after{content:"";position:absolute;left:12px;right:12px;top:50%;height:4px;margin-top:-1px;border-radius:9px;background:var(--ink);transform:scaleX(0);transform-origin:0}
.st .seen .chips .no::after{transform:none;transition:transform .5s var(--out);transition-delay:calc(.7s + var(--i)*140ms)}
.st .chips span:not(.no){background:var(--ink);color:var(--flam)}
.st .chips.big span{font:400 clamp(24px,2.7vw,36px)/1.2 var(--disp);letter-spacing:-.035em;padding:16px 28px 20px}
.st .push{align-self:center;display:flex;align-items:center;gap:16px;width:min(440px,100%);padding:18px 20px;border-radius:28px;background:var(--white);text-align:left;font-size:18px;line-height:1.35}
.st .push i{flex:none;width:52px;height:52px;border-radius:15px;display:grid;place-items:center;background:var(--flam)}
.st .push b{display:block}
.st .table{width:190px}
.st .spread{width:520px;fill:var(--k)}
.st .spread path:not([transform]){fill:none;stroke:var(--k);stroke-width:4;stroke-linecap:round;stroke-dasharray:240;stroke-dashoffset:240}
.st .seen .spread path:not([transform]){stroke-dashoffset:0;transition:stroke-dashoffset .8s var(--out);transition-delay:calc(.15s + var(--i)*230ms)}
.st .pile .it{opacity:0}
.st .pile .seen .it,.st .pile .seen.it{opacity:1}
.st .glasses{width:420px}
.st .glasses g{opacity:0;transform:translateY(-50px)}
.st .seen .glasses g{opacity:1;transform:none;transition:opacity .2s,transform .7s var(--spring);transition-delay:calc(.15s + var(--i)*140ms)}
.st .pane{width:460px;margin-bottom:-32px}
.st .come{opacity:0;transform:translateX(150px)}
.st .seen .come{opacity:1;transform:none;transition:opacity .4s,transform 1.1s var(--out);transition-delay:calc(.4s + var(--i)*260ms)}
.st .flips{display:grid;grid-template-columns:1fr 1fr;gap:10px;width:min(400px,100%);align-self:center}
.st .flips span{display:grid;height:58px;border-radius:99px;overflow:hidden;background:var(--white);font:20px var(--bold);text-align:center}
.st .flips :is(i,b){grid-area:1/1;display:grid;place-items:center;font-style:normal;transition:transform .55s var(--out);transition-delay:calc(.5s + var(--i)*190ms)}
.st .flips b{background:var(--go);color:var(--white);transform:translateY(100%)}
.st .seen .flips b{transform:none}
.st .seen .flips i{transform:translateY(-100%)}
.st .line{position:relative;align-self:center;display:flex;justify-content:space-between;align-items:center;width:min(460px,100%);height:120px}
.st .line::before,.st .line::after{content:"";position:absolute;left:14px;right:14px;top:50%;height:12px;margin-top:-6px;border-radius:99px;background:color-mix(in srgb,var(--ink) 16%,transparent)}
.st .line::after{background:var(--go);transform:scaleX(0);transform-origin:0}
.st .seen .line::after{transform:none;transition:transform 1.5s .3s var(--out)}
.st .line i{position:relative;z-index:1;width:34px;height:34px;border-radius:50%;background:var(--white);border:9px solid var(--go)}
.st .line b{position:absolute;right:0;top:-8px;font-size:30px}
.st .paid{padding:15svh 0 calc(14svh + 56px);text-align:center}
.st .paid>h2{padding:0 24px}
.st .paid [data-m]{text-align:left}
.st .paid>.p{padding:0 24px;max-width:32em;margin:0 auto}
.st .guests{display:flex;flex-wrap:wrap;justify-content:center;align-items:baseline;gap:4px 16px;padding:0 24px;margin-bottom:12px;font-size:var(--p)}
.st .guests .U{font-size:clamp(24px,2.4vw,32px)}
.st .mark{display:block;width:min(84vw,130svh,1300px);height:auto;overflow:visible;transition:transform .32s cubic-bezier(.5,0,.8,.5),opacity .28s}
.st .mark.off{transform:translateY(-60px);opacity:0}
.st .curtain>.mark{position:absolute;margin:auto;inset:0;width:clamp(210px,24vw,340px)}
.st .curtain{justify-content:center;padding-top:0}
.st .curtain>div{width:100%;display:flex;flex-direction:column;align-items:center;gap:22px;opacity:0;pointer-events:none}
.st .curtain.asked>div{opacity:1;pointer-events:auto}
.st .curtain.asked>div>*{animation:st-rise .8s var(--out) both}
.st .curtain.asked>div>:nth-child(2){animation-delay:.12s}
.st .curtain.asked>div>:nth-child(3){animation-delay:.24s}
.st .end{margin-bottom:-1px}
.st .end.flam{--site-fg:var(--ink);--site-muted:color-mix(in srgb,var(--ink) 72%,transparent);--site-card:var(--white);--site-bg:var(--flam);--site-fill:color-mix(in srgb,var(--ink) 10%,transparent)}
.st .agenda{display:grid;gap:9px;padding:0 12px}
.st .agenda>div{display:flex;align-items:center;gap:14px;height:76px;padding:0 16px;border-radius:22px;font-family:var(--bold);font-size:16px}
.st .agenda .U{font-size:19px}
.st .trip>.U{font-size:118px;line-height:1.1;font-variant-numeric:tabular-nums}
.st .trip>span{font:19px var(--bold)}
.st .trip ol{list-style:none;margin:20px 0 0;padding:0;font:20px var(--bold)}
.st .trip li{position:relative;padding:0 0 34px 46px;line-height:28px}
.st .trip li:last-child{padding-bottom:0}
.st .trip li::before{content:"";box-sizing:border-box;position:absolute;z-index:1;left:0;top:0;width:28px;height:28px;border-radius:50%;background:var(--paper);border:8px solid var(--go)}
.st .trip li:not(:last-child)::after{content:"";position:absolute;left:10px;top:14px;height:100%;width:8px;background:var(--go);transform-origin:50% 0;transform:scaleY(clamp(0,var(--o,0)*2.6 - var(--i),1))}
.st .tip{position:absolute;left:20px;right:20px;top:calc(38px + var(--i)*134px);height:116px;display:flex;align-items:center;padding:0 32px;border-radius:32px;opacity:clamp(0,var(--o,0)*4 - var(--i)*.7,1);transform:translateX(calc((1 - clamp(0,var(--o,0)*2.6 - var(--i)*.45,1))*140px)) rotate(calc(var(--a)*1deg))}
.st .tip .U{font-size:32px}
.st .hero.ink:has(.photo){justify-content:flex-end;padding-bottom:calc(8svh + 56px)}
.st .hero.ink:has(.photo)>.p{max-width:32em}
.st .hero.ink>.photo{position:absolute;z-index:0;left:0;top:0;width:100%;height:80%;object-fit:cover;object-position:50% 58%}
.st .hero.ink:has(.photo)::before{content:"";position:absolute;z-index:1;inset:0;background:linear-gradient(color-mix(in srgb,var(--ink) 62%,transparent),transparent 24%),linear-gradient(transparent 26%,color-mix(in srgb,var(--ink) 88%,transparent) 58%,var(--ink) 72%)}
.st .hero>.credit{position:absolute;right:16px;top:76px;font:14px var(--body);color:var(--soft);text-decoration:none;padding:6px 12px;border-radius:99px;background:color-mix(in srgb,var(--ink) 60%,transparent)}
.st .city{height:400svh;color:var(--flam)}
.st .houses{position:absolute;left:0;bottom:0;width:100%;height:clamp(230px,40svh,400px)}
.st .houses g>rect:not(:first-child){fill:color-mix(in srgb,var(--flam) 9%,var(--night));transition:fill .5s;transition-delay:calc(var(--i)*38ms)}
.st .city:is([data-now="1"],[data-now="2"]) .houses .early,.st .city[data-now="2"] .houses g>rect:not(:first-child){fill:var(--lamp)}
.st .sides{padding:15svh max(24px,calc((100vw - 1160px)/2)) calc(14svh + 56px)}
.st .sides h2{margin-bottom:44px;font-size:var(--h1);text-align:center}
.st .sides>div{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.st .sides article{display:flex;flex-direction:column;align-items:flex-start;gap:18px;padding:36px;border-radius:40px;background:var(--flam);color:var(--ink)}
.st .sides .partner{background:var(--ink);color:var(--soft)}
.st .sides small{font:17px var(--bold)}
.st .sides h3{font:400 clamp(26px,2.9vw,40px)/1.15 var(--disp);letter-spacing:-.035em;min-height:2.3em;text-wrap:balance}
.st .sides .partner h3{color:var(--flam)}
.st .sides ul{list-style:none;display:grid;gap:0;align-self:stretch;margin-bottom:12px}
.st .sides .btn{margin-top:auto}
.st .sides .partner .btn{background:var(--flam);color:var(--ink)}
.st .sides .guest .btn{background:var(--ink);color:var(--flam)}
.st .name{display:flex;flex-direction:column;align-items:center;gap:20px;text-align:center;padding:18svh 24px calc(14svh + 56px)}
.st .name .p{max-width:27em}
.st .end.doors{height:auto;padding:0;background:var(--ink)}
.st .doors>div{display:grid;grid-template-columns:1fr 1fr;align-items:stretch;gap:0;min-height:100svh}
.st .doors>div>a{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:34px;padding:40px 24px;text-align:center;text-decoration:none;color:var(--ink);background:var(--flam)}
.st .doors>div>.in{background:var(--ink);color:var(--flam)}
.st .doors .U{font-size:clamp(32px,4.4vw,66px);line-height:1.12;max-width:8.4em;transition:transform .6s var(--spring)}
.st .doors a:hover .U{transform:scale(1.04)}
.st .doors .out .btn{background:var(--ink);color:var(--flam)}
.st .doors .in .btn{background:var(--flam);color:var(--ink)}
.st .sides li{display:flex;align-items:center;gap:14px;padding:12px 0;border-top:1px solid color-mix(in srgb,currentColor 20%,transparent);line-height:1.35}
.st .sides li>i{flex:none;display:grid;place-items:center;width:44px;height:44px;border-radius:15px;background:color-mix(in srgb,var(--white) 62%,transparent)}
.st .sides .partner li>i{background:color-mix(in srgb,var(--flam) 16%,transparent)}
.st .firm{display:grid;grid-template-columns:1fr 1.05fr;align-items:center;gap:6vw;padding:16svh max(24px,calc((100vw - 1160px)/2)) calc(14svh + 56px)}
.st .firm h2{margin-bottom:20px;font-size:clamp(30px,3.4vw,46px)}
.st .firm .p{margin-bottom:26px;max-width:26em;text-wrap:pretty}
.st .firm dl{border-radius:36px;background:color-mix(in srgb,var(--flam) 9%,transparent);padding:10px 30px}
.st .firm dl>div{display:grid;grid-template-columns:52px 1fr;column-gap:18px;align-items:center;padding:20px 0}
.st .firm dl>div+div{border-top:1px solid color-mix(in srgb,var(--flam) 18%,transparent)}
.st .firm dl i{grid-row:span 2;display:grid;place-items:center;width:52px;height:52px;border-radius:17px;background:var(--flam)}
.st .firm dt{font-size:16px;color:color-mix(in srgb,var(--soft) 78%,transparent);line-height:1.3}
.st .firm dd{font:20px/1.3 var(--bold);color:var(--soft)}
.st .vote{display:grid;grid-template-columns:1fr 1.05fr;align-items:center;gap:6vw;padding:15svh max(24px,calc((100vw - 1160px)/2)) calc(13svh + 56px)}
.st .vote h2{font-size:clamp(30px,3.4vw,46px);margin-bottom:18px}
.st .vote header .p{max-width:24em;text-wrap:pretty}
.st .end.form{height:auto;min-height:100svh;padding:10svh 16px 9svh}
.st .form>div>h2{font-size:clamp(30px,4.3vw,60px)}
.st .form>div>.p{margin-bottom:12px;max-width:26em}
.st .form>div>div{text-align:left}
.st .form>.mark{bottom:auto;top:calc(50svh - 60px)}
.st .eve{display:grid;grid-template-columns:auto 1fr;gap:4.6vw;padding:0 max(24px,calc((100vw - 1160px)/2)) 56px;background:var(--violet);transition:color .5s}
.st .eve[data-now="1"]{color:var(--soft)}
.st .eve[data-now="2"]{color:var(--flam)}
.st .sky{position:absolute;z-index:-1;inset:0}
.st .sky>div{position:sticky;top:0;height:100svh;overflow:hidden}
.st .sky i{position:absolute}
.st .sky :is(.dusk,.night,.again,.glow,.stars){position:absolute;inset:0}
.st .sky .dusk{background:var(--dusk);opacity:clamp(0,var(--t,0)*2.7,1)}
.st .sky .night{background:var(--night);opacity:clamp(0,(var(--t,0) - .36)*1.6,1)}
.st .sky .again{background:var(--flam);opacity:var(--d,0)}
.st .sky .glow{background:radial-gradient(60vw 62svh at 88% 104%,color-mix(in srgb,var(--lamp) 75%,transparent),transparent);opacity:calc(.35 + clamp(0,var(--t,0)*2,.5) - clamp(0,(var(--t,0) - .3)*2.4,.85))}
.st .sky .stars{opacity:clamp(0,(var(--t,0) - .3)*1.7,1)}
.st .sky .stars i{border-radius:50%;background:var(--soft);opacity:.75;animation:st-star 4s ease-in-out infinite alternate;animation-delay:calc(var(--i)*-1.3s)}
@keyframes st-star{to{opacity:.2}}
.st .sky svg{position:absolute;left:88%;top:0;width:clamp(120px,12vw,176px);translate:-50% -50%;overflow:visible}
.st .sun{transform:translateY(calc(70svh + var(--t,0)*115svh))}
.st .rays{transform-origin:100px 100px;transform:rotate(calc(var(--t,0)*150deg))}
.st .moon{transform:translateY(calc(118svh - clamp(0,(var(--t,0) - .3)*1.43,1)*94svh))}
.st .clock{position:sticky;top:0;height:100svh;display:grid;align-items:center;font-size:clamp(44px,5.8vw,84px);line-height:1}
.st .clock>div{display:flex;align-items:center;gap:.3em}
.st .clock svg{display:block;width:1.6em;height:1.6em;overflow:visible}
.st .clock :is(.hour,.minute){transform-origin:100px 100px;transform:rotate(var(--h))}
.st .clock .minute{transform:rotate(var(--m))}
.st .clock p{display:flex}
.st .clock span{width:.84em;text-align:center}
.st .clock span:nth-child(3){width:.36em}
.st .eve h2{padding:25svh 0;font-size:clamp(23px,2.85vw,41px);line-height:1.28;text-wrap:initial;white-space:nowrap}
.st .eve h2>span{display:flex;align-items:center;height:50svh}
.st .eve mark{color:inherit;border-radius:.2em;padding:0 .16em;margin:0;background:linear-gradient(var(--mk,var(--flam)),var(--mk,var(--flam))) 0 50%/0 100% no-repeat;transition:background-size .5s var(--out),color .3s}
.st .eve .on mark{background-size:100% 100%;color:var(--ink)}
.st .eve h2>:first-child{--mk:var(--white)}
.st .eve h2>:last-child{--mk:var(--ink)}
.st .eve h2>.on:last-child mark{color:var(--flam)}
.st .field{position:relative;height:470px;--grow:.8s cubic-bezier(.3,.9,.25,1)}
.st .field>div{position:absolute;z-index:0;left:0;right:0;overflow:hidden;border-radius:30px;color:var(--ink);transition:top var(--grow),height var(--grow),opacity .35s .25s,z-index 0s .8s}
.st .field>.won{z-index:2;transition:top var(--grow),height var(--grow),opacity .2s,z-index 0s}
.st .field.done>div:not(.won){opacity:0;transition:top var(--grow),height var(--grow),opacity .3s .1s,z-index 0s}
.st .field .what{position:absolute;left:24px;top:50%;translate:0 -50%;display:grid;white-space:nowrap;transform-origin:0 50%;transition:transform var(--grow)}
.st .field .what small{grid-area:1/1;display:flex;align-items:center;gap:6px;font:17px var(--bold);transition:opacity .3s}
.st .field .what .fixed,.st .won small:not(.fixed){opacity:0}
.st .field .won .fixed{opacity:1;transition-delay:.25s}
.st .field .what .U{font-size:26px;line-height:1.25}
.st .field .won .what{transform:translateY(-34px) scale(1.7)}
.st .field .glyph{position:absolute;right:28px;bottom:26px;opacity:0;transition:opacity .25s}
.st .field .won .glyph{opacity:1;transition:opacity .5s .35s}
.st .field .tags{position:absolute;right:20px;top:50%;translate:0 -50%;display:flex;flex-direction:row-reverse;gap:6px;transition:opacity .25s}
.st .field .tags>span{display:flex;align-items:center;gap:8px;padding:5px 15px 5px 5px;border-radius:99px;background:var(--ink);color:var(--flam);font:16px var(--bold);animation:st-stamp .5s var(--out) both}
.st .field .tags .you{background:var(--blue);color:var(--white)}
.st .field .tags i{flex:none;display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--flam)}
.st .field .tags img{display:block;width:26px;height:auto}
.st .field .tags em{font-style:normal}
.st .field .group{flex-direction:row;right:auto;left:24px;top:auto;bottom:26px;translate:none;opacity:0}
.st .field .won .tags:not(.group){opacity:0}
.st .field .won .group{opacity:1;transition:opacity .5s .35s}
@keyframes st-stamp{from{opacity:0;transform:scale(.6)}}
.st .field>em{position:absolute;z-index:3;right:20px;top:18px;font:14px var(--body);padding:5px 12px;border-radius:99px;background:color-mix(in srgb,var(--white) 70%,transparent);color:var(--ink);opacity:0;transition:opacity .3s}
.st .field.done>em{opacity:1}
.st .reasons{padding:14svh max(24px,calc((100vw - 1160px)/2)) calc(13svh + 56px)}
.st .reasons header,.st .earn header{display:grid;gap:14px;margin-bottom:44px}
.st .earn header .p{max-width:24em}
.st .reasons ul{list-style:none;display:grid;grid-template-columns:1fr 1fr;gap:16px}
.st .reasons li{display:flex;flex-direction:column;gap:44px;padding:32px;border-radius:36px;color:var(--ink);opacity:0;transform:translateY(40px)}
.st .reasons.seen li,.st .print.seen dl>div{opacity:1;transform:none;transition:opacity .5s,transform .8s var(--out);transition-delay:calc(var(--i)*90ms)}
.st .reasons h3{font:400 clamp(22px,2.2vw,30px)/1.2 var(--disp);letter-spacing:-.035em;margin-bottom:10px}
.st .reasons li p{font-size:19px;line-height:1.5;color:color-mix(in srgb,var(--ink) 80%,transparent);max-width:28em;text-wrap:pretty}
.st .print{padding:15svh max(24px,calc((100vw - 1160px)/2)) calc(14svh + 56px)}
.st .print h2{font-size:clamp(30px,9.4vw,122px);line-height:1;letter-spacing:-.05em;margin-bottom:84px}
.st .print h2 small{display:block;font:18px/1.4 var(--body);letter-spacing:0;margin-bottom:10px}
.st .xl{position:relative;display:inline-block;white-space:nowrap}
/* Registered names count for the whole page: never one another scene uses (--x, --y are the friends'). */
@property --lx{syntax:"<number>";inherits:true;initial-value:1}
@property --ly{syntax:"<number>";inherits:true;initial-value:0}
@property --ls{syntax:"<number>";inherits:true;initial-value:1}
.st .loupe{--lx:-.12;--ly:0;--ls:1;--off:calc(1.04em - (1 - var(--ls))*.92em);--top:calc(50% + var(--ly)*1em);--at:calc(var(--lx)*(100% + var(--off)));position:absolute;inset:0;opacity:0}
.st .seen .loupe{--lx:1;--ls:.48;opacity:1;animation:st-read 3s .2s cubic-bezier(.55,.05,.25,1) both,st-rest .7s 3.3s var(--out) both}
@keyframes st-read{0%{--lx:-.12;--ly:.22;opacity:0}10%{opacity:1}35%{--ly:-.08}65%{--ly:.1}100%{--lx:1;--ly:0;opacity:1}}
@keyframes st-rest{from{--ls:1}to{--ls:.48}}
.st .lens{position:absolute;inset:-1em -2em;padding:1em 2em;background:var(--paper);clip-path:circle(calc(var(--ls)*.6em) at calc(2em + var(--lx)*(100% - 4em + var(--off))) var(--top))}
.st .lens>span{display:block;transform-origin:var(--at) var(--top);transform:scale(1.32)}
.st .loupe svg{position:absolute;left:var(--at);top:var(--top);width:1.67em;height:1.67em;margin:-.7em 0 0 -.7em;overflow:visible;transform-origin:42% 42%;transform:scale(var(--ls))}
.st .print dl{display:grid;grid-template-columns:1fr 1fr;gap:48px 6vw;counter-reset:n}
.st .print dl>div{position:relative;padding-left:34px;counter-increment:n;opacity:0;transform:translateY(30px)}
.st .print dl>div::before{content:counter(n);position:absolute;left:0;top:0;font:20px/1 var(--bold);color:var(--mut)}
.st .print dt{font:400 clamp(25px,2.7vw,38px)/1.15 var(--disp);letter-spacing:-.04em;margin-bottom:12px}
.st .print dd{font-size:19px;line-height:1.5;color:var(--mut);max-width:26em;text-wrap:pretty}
.st .earn{padding:14svh max(24px,calc((100vw - 1160px)/2)) calc(12svh + 56px)}
.st .earn dl{display:grid;grid-template-columns:1.5fr 1fr 1fr 1fr;gap:0 32px;margin-bottom:28px}
.st .earn dl>div{border-top:2px solid var(--ink);padding:18px 0}
.st .earn dt{font:19px var(--bold)}
.st .earn .U{font-size:clamp(30px,3.6vw,50px);line-height:1.2;margin:26px 0 8px}
.st .earn dd:not(.U){font-size:18px;line-height:1.4;color:var(--mut);max-width:15em;text-wrap:pretty}
.st .end.hi{height:auto;min-height:88svh;justify-content:center;padding:12svh 16px calc(9svh)}
.st .bio{display:grid;grid-template-columns:1.15fr 1fr;align-items:center;gap:5vw;padding:15svh max(24px,calc((100vw - 1160px)/2)) calc(13svh + 56px);background:var(--own);transition:background .9s}
.st .bio h2{margin-bottom:20px}
.st .bio .p{max-width:25em;text-wrap:pretty}
.st .addr{display:inline-flex;align-items:center;gap:14px;max-width:100%;margin-top:36px;padding:18px 28px 18px 22px;border-radius:32px;background:var(--white);font-size:clamp(19px,2vw,27px);line-height:1.3}
.st .addr>span{min-width:0;overflow-wrap:anywhere}
.st .bio .fine{margin-top:14px;font-size:17px;color:var(--mut)}
.st .holds{position:relative;width:290px;height:600px;justify-self:center}
.st .holds .dev{left:0}
.st .own{display:flex;flex-direction:column;align-items:center;gap:7px;margin:44px 10px 10px;padding:18px 14px 16px;border-radius:26px;background:var(--own);transition:background .9s;text-align:center}
.st .own i{display:grid;place-items:center;width:62px;height:62px;border-radius:99px;background:var(--ink);color:var(--own);font-size:27px;font-style:normal;transition:color .9s}
.st .own b{font-size:21px;line-height:1.15;overflow-wrap:anywhere;max-width:100%}
.st .own>span{font-size:13px}
.st .own .soc{display:flex;gap:18px;padding:3px 0}
.st .own em{padding:9px 24px;border-radius:99px;background:var(--blue);color:var(--white);font:15px var(--bold)}
.st .holds .top{display:grid;gap:3px;margin:0 10px 10px;padding:14px 16px;border-radius:22px;background:var(--ink);color:var(--flam)}
.st .holds .top small{font:13px var(--bold)}
.st .holds .top b{font-size:17px;line-height:1.2}
.st .holds .tiers{margin:0 10px}
.st .holds .row{align-items:center;justify-content:flex-start;padding:12px 4px;font-family:var(--bold)}
.st .holds .row>:last-child{margin-left:auto}
.st .hero:has(>.deck){--deck:clamp(230px,43svh,440px)}
.st .hero>.deck{position:absolute;z-index:1;left:0;right:0;bottom:0;height:calc(var(--deck) + 56px);display:flex;align-items:flex-end}
.st .deck button{position:relative;flex:1.18;min-width:0;height:var(--h);margin-left:-40px;padding:24px 56px 0 32px;border:0;border-radius:44px 44px 0 0;display:flex;flex-direction:column;align-items:flex-start;gap:18px;text-align:left;overflow:hidden;cursor:pointer;color:var(--ink);transition:translate .6s var(--spring)}
.st .deck button::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 1px 0 color-mix(in srgb,var(--white) 40%,transparent);pointer-events:none}
.st .hero.go .deck button{animation:st-file 1s var(--spring) both;animation-delay:calc(.35s + var(--i)*110ms)}
@keyframes st-file{from{transform:translateY(105%)}}
.st .deck b{display:inline-flex;align-items:center;gap:8px;font-size:20px}
.st .deck span{flex:1;min-height:0;width:100%;font-size:18px;line-height:1.35}
.st .deck .texts{--h:88%;margin-left:0;background:var(--violet)}
.st .deck q{quotes:none;display:block;font:400 clamp(18px,1.95vw,30px)/1.28 var(--disp);letter-spacing:-.03em;hyphens:auto}
.st .deck .facts{--h:100%;background:${c.yellow.soft}}
.st .deck em{display:block;font:400 clamp(56px,8.6vw,140px)/1 var(--disp);letter-spacing:-.06em;white-space:nowrap;margin-bottom:.12em}
.st .deck .logos{--h:80%;background:var(--ink);color:var(--flam)}
.st .deck .logos img{display:block;width:100%;height:auto;margin-top:14%}
.st .deck .screens{--h:94%;padding-right:32px;background:var(--green)}
.st .deck .screens img{display:block;width:min(100%,300px);margin:0 auto;border-radius:32px 32px 0 0}
@media (hover:hover){.st .deck button:hover{translate:0 -14px}}
@media (max-width:${s.narrow}px){
.st .hero:has(>.deck){--deck:46svh}
.st .hero>.deck{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;align-items:stretch}
.st .deck button{height:calc(100% + 40px);margin:0!important;padding:16px 16px 0 20px!important;border-radius:32px 32px 0 0;gap:8px}
.st .deck button:nth-child(n+3){margin-top:-8px!important}
.st .deck b{font-size:18px}
.st .deck span{font-size:15px}
.st .deck q{font-size:15px}
.st .deck em{font-size:52px}
.st .deck .logos img{margin-top:18px}
}
.st .guide{padding:13svh max(24px,calc((100vw - 1160px)/2)) calc(11svh + 56px)}
.st .guide>.p{max-width:32em;margin-top:14px;text-wrap:pretty}
.st .guide ul{list-style:none}
.st .guide small{display:block;font-size:16px;color:var(--mut)}
.st .guide li a:not(.btn),.st .fonts a{font-family:var(--bold);color:inherit;text-underline-offset:4px}
.st .logos{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:32px 20px}
.st .guide>.logos{margin-top:44px}
.st .logos li{display:grid;grid-template-columns:minmax(0,1fr) auto;align-content:start;gap:16px 12px;line-height:1.3;font-size:18px}
.st .logos li:nth-child(-n+2){grid-column:span 2}
.st .logos li>div{grid-column:1/-1;display:flex;align-items:center;justify-content:center;height:clamp(150px,17vw,220px);border-radius:32px}
.st .logos li:nth-child(-n+2)>div{height:clamp(190px,25vw,320px)}
.st .logos .black{box-shadow:inset 0 0 0 1px var(--g2)}
.st .logos img{width:62%;height:auto}
.st .logos :is(.symbol,.icon)>img{width:auto;height:clamp(78px,9vw,116px)}
.st .logos .icon>img{border-radius:22%}
.st .logos li>span{display:flex;gap:14px}
.st .logos a{padding:10px 4px;margin:-10px -4px}
.st .guide.air{background:var(--ink);color:var(--flam);--mut:var(--soft)}
.st .guide .two{display:grid;grid-template-columns:7fr 4fr;gap:clamp(28px,5vw,72px);align-items:end;margin-top:44px}
.st .zone{--w:min(46vw,560px);--h:calc(var(--w)*.104);position:relative;width:calc(var(--w) + 2*var(--h));padding:var(--h);background:color-mix(in srgb,var(--flam) 16%,transparent);border-radius:14px}
.st .zone>img{display:block;width:var(--w);height:auto;background:var(--ink)}
.st .zone i{position:absolute;width:var(--h);height:var(--h)}
.st .zone i img{position:absolute;left:50%;top:50%;translate:-50% -50%;max-width:none;width:auto;height:var(--h);opacity:.75}
.st .zone :is(.t,.b){left:calc(50% - var(--h)/2)}
.st .zone .t{top:0}
.st .zone .b{bottom:0}
.st .zone :is(.l,.r){top:calc(50% - var(--h)/2)}
.st .zone .l{left:0}
.st .zone .r{right:0}
.st .zone .l img{rotate:-90deg}
.st .zone .r img{rotate:90deg}
.st .least{display:grid;gap:22px;font-size:19px}
.st .least>div{display:grid;grid-template-columns:96px 1fr;align-items:center;gap:18px}
.st .guide.look{padding-left:0;padding-right:0}
.st .look>:is(h2,.p,.fonts){margin-left:max(24px,calc((100vw - 1160px)/2));margin-right:max(24px,calc((100vw - 1160px)/2))}
.st .stripes{display:flex;position:relative;height:clamp(300px,38vw,480px);margin-top:44px}
.st .stripes button{flex:var(--f);min-width:0;padding:26px 24px;border:0;display:flex;flex-direction:column;justify-content:flex-end;text-align:left;cursor:pointer;transition:flex .6s var(--out)}
.st .stripes button:focus-visible{outline-offset:-6px;outline-color:currentColor}
.st .stripes b{font:400 clamp(16px,2vw,28px)/1.2 var(--disp);letter-spacing:-.03em}
.st .stripes span{font-size:17px;line-height:1.4}
.st .stripes .hex{font-family:var(--bold)}
.st .stripes .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@media (hover:hover){.st .stripes button:hover{flex:calc(var(--f) + 1.2)}}
.st .fonts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:28px 5vw;margin-top:56px;font-size:19px}
.st .fonts p:first-child{font-size:clamp(34px,5.2vw,70px);line-height:1.1;letter-spacing:-.04em;margin-bottom:14px;white-space:nowrap}
.st .fonts .display p:first-child{font-family:var(--disp)}
.st .pairs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:36px clamp(28px,4vw,56px);margin-top:44px}
.st .pairs>div{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.st .pairs figure>div{display:flex;align-items:center;justify-content:center;height:clamp(140px,16vw,204px);border-radius:28px;background:var(--white);overflow:hidden}
.st .pairs figure>div>img{width:64%;height:auto}
.st .pairs .squashed{transform:scale(1.15,.6)}
.st .pairs q{quotes:none;padding:0 14px;font:400 clamp(16px,1.6vw,23px)/1.3 var(--disp);letter-spacing:-.03em;text-align:center;text-wrap:balance}
.st .pairs figcaption{display:grid;grid-template-columns:30px 1fr;gap:10px;margin-top:14px;font:17px/1.3 var(--bold)}
.st .pairs figcaption .verdict{margin-top:-4px}
.st .verdict{display:grid;place-items:center;width:30px;height:30px;border-radius:99px}
.st .verdict.yes{background:${s.right}}
.st .verdict.no{background:${s.wrong}}
.st .flyer{display:grid;justify-items:center;gap:20px}
.st .flyer img{width:58%;height:auto}
.st .flyer em{font:16px/1.2 var(--bold);text-align:center;white-space:nowrap}
.st .flyer.tight{gap:0}
.st .flyer.tight em{font-size:20px;line-height:1;margin-top:-3px}
.st .guide .credit{margin-top:36px;font-size:15px}
.st .may h2{font-size:clamp(40px,10.4vw,150px);line-height:1.02;letter-spacing:-.05em}
.st .guide.may .two{grid-template-columns:1fr 1fr;align-items:start;gap:28px 6vw;margin-top:clamp(36px,5vw,64px)}
.st .may h3{font:400 clamp(21px,2.3vw,30px)/1.2 var(--disp);letter-spacing:-.03em;margin-bottom:14px}
.st .may li{display:grid;grid-template-columns:30px 1fr;gap:14px;align-items:start;padding:13px 0;border-top:1px solid color-mix(in srgb,var(--ink) 18%,transparent);font-size:19px;line-height:1.5}
.st .may .btn{margin-top:20px}
.st .kit{padding:13svh max(24px,calc((100vw - 1160px)/2)) calc(11svh + 56px)}
.st .kit header{display:grid;gap:14px;margin-bottom:44px}
.st .kit article{display:grid;grid-template-columns:200px 1fr auto;gap:12px 5vw;align-items:start;padding:32px 0;border-top:1px solid color-mix(in srgb,currentColor 16%,transparent)}
.st .kit h3{font:20px/1.4 var(--bold)}
.st .kit small{font-size:16px;color:var(--mut)}
.st .kit article>p{font-size:clamp(18px,1.6vw,21px);line-height:1.55;max-width:36em;text-wrap:pretty}
.st .copy{display:inline-grid;min-height:48px;padding:0 20px;border:0;border-radius:99px;background:var(--blue);color:var(--white)!important;font:17px var(--bold)!important;cursor:pointer;transition:transform .5s var(--spring)}
.st .copy:active{transform:scale(.97)}
.st .copy>span{grid-area:1/1;display:inline-flex;align-items:center;justify-content:center;gap:8px;transition:opacity .2s,transform .4s var(--out)}
.st .copy:not(.done)>span:last-child{opacity:0;transform:translateY(8px)}
.st .copy.done>span:first-child{opacity:0;transform:translateY(-8px)}
.st .kit-facts dl{display:grid;grid-template-columns:1fr 1fr;gap:0 5vw;margin-top:44px}
.st .kit-facts dl>div{display:grid;grid-template-columns:150px 1fr;gap:16px;padding:20px 0;border-top:1px solid color-mix(in srgb,var(--ink) 22%,transparent);font-size:19px;line-height:1.4}
.st .kit-facts dt{color:var(--mut)}
.st .kit-facts dd{font-family:var(--bold);text-wrap:pretty}
.st .kit ul{list-style:none;display:grid;grid-template-columns:repeat(4,1fr);gap:32px 20px}
.st .kit-screens ul{grid-template-columns:repeat(2,1fr);max-width:640px}
.st .kit li{display:grid;align-content:start;grid-template-columns:1fr auto;align-items:start;gap:0 12px;line-height:1.3;font-size:18px}
.st .kit li>:is(div,img){grid-column:1/-1;margin-bottom:16px}
.st .kit-screens li>img{display:block;width:100%;height:auto;border-radius:34px}
.st .kit li>span{display:flex;gap:14px}
.st .kit li a{font-family:var(--bold);color:inherit;text-underline-offset:4px;padding:10px 4px;margin:-10px -4px}
@media (max-width:${s.narrow}px){
.st .bio{grid-template-columns:1fr;gap:44px;padding-left:20px;padding-right:20px}
.st .guide{padding-left:20px;padding-right:20px}
.st .logos{grid-template-columns:repeat(2,minmax(0,1fr));gap:26px 14px}
.st .logos li:nth-child(n+3){grid-template-columns:minmax(0,1fr);gap:12px}
.st .logos li>div,.st .pairs figure>div{border-radius:24px}
.st .guide .two,.st .guide.may .two,.st .fonts,.st .pairs{grid-template-columns:minmax(0,1fr)}
.st .zone{--w:66vw}
.st .look>:is(h2,.p,.fonts){margin-left:20px;margin-right:20px}
.st .stripes{flex-direction:column;height:auto}
.st .stripes button{flex:none!important;height:calc(88px + var(--f)*22px);padding:18px 20px}
.st .stripes b{font-size:20px}
.st .pairs{gap:26px}
.st .pairs q{padding:0 8px}
.st .pairs figcaption{font-size:16px;gap:8px}
.st .flyer em{font-size:14px}
.st .flyer.tight em{font-size:16px}
.st .kit{padding-left:20px;padding-right:20px}
.st .kit article{grid-template-columns:1fr}
.st .copy{justify-self:start}
.st .kit-facts dl{grid-template-columns:1fr}
.st .kit-facts dl>div{grid-template-columns:118px 1fr;font-size:18px}
.st .kit ul{grid-template-columns:1fr 1fr;gap:28px 14px}
.st .kit-screens ul{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;margin:0 -20px;padding:0 20px 8px;scroll-padding:20px}
.st .kit-screens li{flex:none;width:62%;scroll-snap-align:start}
.st .firm{grid-template-columns:1fr;gap:36px}
.st .eve{display:block;padding:0 20px 56px;text-align:center}
.st .clock{height:0;z-index:1;font-size:clamp(44px,13vw,64px)}
.st .clock>div{position:absolute;left:0;right:0;top:16svh;justify-content:center}
.st .eve h2{padding:33svh 0 17svh;font-size:clamp(18px,5.8vw,36px)}
.st .eve h2>span{justify-content:center}
.st .sky svg{left:80%;width:112px}
.st .moon{transform:translateY(calc(118svh - clamp(0,(var(--t,0) - .3)*1.43,1)*77svh))}
.st .vote,.st .reasons ul,.st .print dl{grid-template-columns:1fr}
.st .vote{gap:36px}
.st .field{height:420px}
.st .field>div{border-radius:26px}
.st .field .what{left:18px}
.st .field .what .U{font-size:22px}
.st .field .won .what{transform:translateY(-26px) scale(1.6)}
.st .field .tags{right:14px}
.st .field .tags>span{padding:5px 12px 5px 5px;gap:6px;font-size:14px}
.st .field .tags:not(.group)>span{padding:5px}
.st .field .tags:not(.group) em{display:none}
.st .field .group{right:auto;left:18px;bottom:20px;gap:4px}
.st .field .tags i{width:30px;height:30px}
.st .field .tags img{width:23px}
.st .field .glyph{bottom:78px;right:18px}
.st .reasons li{padding:26px 24px;gap:28px;border-radius:30px}
.st .reasons li p{font-size:18px}
.st .print h2{margin-bottom:44px}
.st .print dl{gap:34px}
.st .earn dl{grid-template-columns:1fr 1fr;gap:12px 20px}
.st .earn dl>div:is(:first-child,:last-child){grid-column:1/-1}
.st .firm dl{padding:6px 20px;border-radius:30px}
.st .why{grid-template-columns:1fr;gap:36px;padding-left:16px;padding-right:16px}
.st .why .head{position:static;height:auto;padding:0 8px}
.st .pile{gap:16svh}
.st .pile article{top:calc(64px + var(--i)*54px);padding:16px 22px 24px;border-radius:30px;min-height:min(520px,66svh)}
.st .wart{min-height:150px;padding-top:16px}
.st .pane{margin-bottom:-24px}
.st .sides>div{grid-template-columns:1fr}
.st .sides article{padding:28px 24px;border-radius:32px}
.st .sides h3{min-height:0}
.st .doors>div{grid-template-columns:1fr}
.st .hero>.scene{height:230px}.st .bar{height:98px}.st .seats{bottom:86px}
.st .seg button{padding:0 18px}
}
@media (max-width:${s.narrow}px){.st{--scene:230px;--hall:225px;--nights:clamp(200px,34svh,300px)}.st .mate.top{width:240px;height:240px;margin:-120px 0 0 -120px}.st .solo img{width:150px;height:143px;margin-left:-118px}.st .nights button{font-size:15px}.st .tube{padding:6px 4px 10px;gap:4px}.st .tube i{width:min(30px,80%)}.st .duo{grid-template-columns:1fr;gap:44px}.st .trio .ob{width:104px;height:143px}}
@media (prefers-reduced-motion:reduce){.st *,.st *::before,.st *::after{animation:none!important;transition:none!important}.st .seatc{opacity:1!important}}
`;
