// The partner pages' stylesheet (docs/tech/SITE.md "The partner pages"; mock-up docs/design/mockups/partner-pages-4.html).
// Web only. Classes live under `.st`, keyframes start with `st-`. Colours come from the theme as variables. What moves with
// the scroll reads a variable that scroll.ts writes: --s (a scene's way through the window), --e (a sheet arriving),
// --f / --lvl (the ground of the brands' line), --p (the film's progress), --l / --o (a slide's), --g (the end rising).
import { brandSurface as b, categoryColors as c, colors, signColors, siteMotion as sm, siteStory as s } from '@/constants/theme';

const vars = `
--ink:${b.ink};--flam:${b.flamingo};--blue:${b.blue};--plum:${b.plum};--white:${b.onBlue};--soft:${b.onRecap};--paper:${s.paper};
--green:${c.green.soft};--violet:${c.violet.soft};--go:${s.kinds[0].strong};--g1:${s.greys[0]};--g2:${s.greys[1]};--g3:${s.greys[2]};--g4:${s.greys[3]};--grp:${s.greys[0]};
--mint:${signColors.mint};--shop:${s.art.box};--lamp:${s.art.cap};--dusk:${s.dusk};--night:${s.night};--k:${s.kinds[0].strong};--ks:${s.kinds[0].ground};
--st-canvas:${String(colors.background)};--st-label:${String(colors.label)};--st-quiet:${String(colors.secondaryLabel)};--mut:color-mix(in srgb,var(--ink) 72%,transparent);
--disp:Unbounded_800ExtraBold,sans-serif;--body:DMSans_400Regular,sans-serif;--bold:DMSans_700Bold,sans-serif;
--scene:clamp(210px,32svh,300px);--hall:330px;--nights:clamp(240px,38svh,400px);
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
.st .kind{display:inline-block;background:var(--k);color:var(--white);border-radius:.22em;padding:0 .2em .03em;transition:background .4s}
@keyframes st-hit{from{transform:translateY(.3em) rotate(-3deg);opacity:.2}}
.st .seg{display:flex;gap:6px;padding:5px;border-radius:99px;background:var(--grp)}
.st .seg button{min-height:44px;padding:0 20px;border:0;border-radius:99px;background:none;font-size:17px;font-family:var(--bold);cursor:pointer;transition:background .3s,color .3s}
.st .seg button[aria-pressed=true]{background:var(--ink);color:var(--white)}
.st .scene{position:absolute!important;left:0;right:0;bottom:0;height:270px;z-index:1!important;pointer-events:none}
.st .bar{position:absolute;z-index:2;left:0;right:0;bottom:0;height:42%;background:var(--k);transition:background .4s;display:grid;place-items:center;overflow:hidden;box-shadow:inset 0 14px 0 color-mix(in srgb,var(--white) 16%,transparent)}
.st .bar span{font:400 clamp(24px,4.4vw,56px)/1 var(--disp);letter-spacing:-.04em;color:var(--white);white-space:nowrap;padding-top:14px}
.st .seats{position:absolute;left:0;right:0;margin:0 auto;bottom:38%;width:min(940px,100%);display:flex;justify-content:space-around}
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
.st .inkhall .seatc{fill:var(--flam)}
.st .inkhall .dome{color:var(--ink)}
.st .inkhall .dome small{color:var(--ink)}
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
.st .pay{background:var(--paper);padding:15svh max(24px,calc((100vw - 1120px)/2)) 20svh}
.st .pay h2{margin-bottom:44px}
.st .pay dl{margin:0 0 40px}
.st .pay dl>div{display:grid;grid-template-columns:1fr 1.7fr 1.6fr;align-items:baseline;gap:6px 32px;padding:26px 0;border-top:1px solid color-mix(in srgb,var(--ink) 16%,transparent)}
.st .pay dl>div:last-child{border-bottom:1px solid color-mix(in srgb,var(--ink) 16%,transparent)}
.st .pay dt{font-family:var(--bold)}
.st .pay dd{margin:0;font:400 clamp(24px,2.5vw,34px)/1.2 var(--disp);letter-spacing:-.035em}
.st .pay dl p{font-size:18px;color:var(--mut)}
.st .pay>.p{max-width:24em}
.st .end{height:100svh;min-height:640px;overflow:hidden;display:flex;flex-direction:column;align-items:center;text-align:center;gap:20px;padding:13svh 16px 0}
.st .end>*{position:relative;z-index:2}
.st .giant{position:absolute!important;z-index:1!important;left:0;right:0;bottom:-.17em;text-align:center;font:400 min(25vw,calc(128vw/var(--len,10)))/.9 var(--disp);letter-spacing:-.06em;color:var(--k);white-space:nowrap;transition:color .4s}
.st .giant .nm{display:inline-block;transform:translateY(calc(var(--g,1)*60%))}
.st .giant .ob{position:absolute;left:50%;bottom:calc(.88em + 0px);width:clamp(76px,9vw,120px);height:clamp(104px,12.4vw,165px);margin-left:14vw;letter-spacing:0;transform:translateY(calc(var(--g,1)*160%)) rotate(calc(var(--g,1)*-40deg + 6deg))}
.st .end h2{font-size:var(--h1);line-height:1.12}
.st .word{position:absolute!important;z-index:1!important;left:3vw;right:3vw;bottom:-3.4vw}
.st .word .let{transform:translateY(calc(var(--g,1)*760px))}
.st .word .hand{transform-origin:1240px 420px;transform:translateY(calc(var(--g,1)*1500px))}
.st .seen .word .hand g{transform-origin:1240px 420px;animation:st-hi 1.5s .55s ease-in-out 2}
@keyframes st-hi{0%,100%{transform:none}20%,60%{transform:rotate(-22deg)}40%,80%{transform:rotate(16deg)}}
.st .end .p{color:inherit}
.st .end .fine{font-size:16px;opacity:.85}
.st #hub footer{background:var(--ink);color:var(--flam);--mut:color-mix(in srgb,var(--soft) 80%,transparent)}
@media (max-width:800px){
.st .hero{gap:15px;padding-top:86px}
.st .scene{height:210px}
.st .seat{height:100px}
.st .seat img{width:70px;height:67px;left:0}
.st .seat .ob{left:49px;width:40px;height:55px}
.st .bar span{font-size:26px}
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
.st .pay dl>div{grid-template-columns:1fr;padding:20px 0}
}
.st .hero>.top{position:absolute;z-index:6;top:0;left:0;right:0;padding:16px clamp(16px,2.6vw,32px)}
.st .hero.canvas,.st .sheet.canvas{background:var(--st-canvas);color:var(--st-label);--mut:var(--st-quiet)}
.st .seg{color:var(--ink)}
.st .act{width:min(520px,100%);text-align:left}
.st .col{color:var(--ink);--mut:color-mix(in srgb,var(--ink) 72%,transparent)}
.st .pay{background:none}
.st .pay dl>div,.st .pay dl>div:last-child{border-color:color-mix(in srgb,currentColor 16%,transparent)}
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
.st .both{display:grid;gap:12px}
.st .card .shop{object-fit:contain}
.st .tables{position:absolute;inset:0;z-index:1;transition:opacity .5s}
.st .tables>div{position:absolute;width:clamp(74px,9.5vw,130px);translate:-50% -50%;opacity:.16}
.st .tables svg,.st .top svg{display:block;width:100%;height:100%}
.st .four:not([data-now="0"]) .tables{opacity:0}
.st .mate.top{z-index:2;width:240px;height:240px;margin:-120px 0 0 -120px}
.st .house{position:absolute;inset:0;display:grid;place-content:center;text-align:center;font:15px/1.2 var(--bold);color:var(--flam);opacity:0;transform:scale(.6);transition:.2s}
.st .house .U{font-size:36px;line-height:1.1}
.st [data-now="3"] .house{opacity:1;transform:none;transition:opacity .2s .5s,transform .7s .5s var(--spring)}
.st .front-end{min-height:800px}
.st .front{position:absolute!important;z-index:1!important;left:50%;bottom:0;width:min(860px,100% - 32px);translate:-50% 0}
.st .fascia{position:relative;z-index:2;padding:.42em 24px .5em;border-radius:18px 18px 0 0;background:var(--ink);color:var(--flam);font-size:clamp(24px,3vw,38px);line-height:1.1;text-align:center;overflow-wrap:anywhere}
.st .awning{position:relative;z-index:2;height:46px;margin:0 -12px;--w:calc(100%/12);background:repeating-linear-gradient(90deg,var(--plum) 0 var(--w),var(--soft) 0 calc(var(--w)*2));-webkit-mask:linear-gradient(var(--ink) 0 0) top/100% 24px no-repeat,radial-gradient(circle at 50% 0,var(--ink) 69%,transparent 71%) 0 100%/var(--w) 24px repeat-x;mask:linear-gradient(var(--ink) 0 0) top/100% 24px no-repeat,radial-gradient(circle at 50% 0,var(--ink) 69%,transparent 71%) 0 100%/var(--w) 24px repeat-x}
.st .wall{display:flex;align-items:flex-end;gap:clamp(8px,1.8vw,20px);height:clamp(96px,14svh,130px);margin-top:-22px;padding:34px clamp(12px,2.4vw,28px) 0;background:var(--shop)}
.st .wall i{flex:1;align-self:stretch;margin-bottom:18px;border-radius:10px;background:color-mix(in srgb,var(--ink) 78%,var(--shop));transition:background .5s}
.st .wall span{flex:none;width:clamp(44px,7vw,76px);align-self:stretch;border-radius:10px 10px 0 0;background:var(--ink)}
.st .seen .wall i{background:var(--lamp);transition-delay:calc(.5s + var(--n,0)*220ms)}
.st .wall i:nth-child(2){--n:1}
.st .wall i:nth-child(4){--n:2}
.st .wall i:nth-child(5){--n:3}
.st .feed.second{margin-top:-190px}
.st .dark{background:var(--ink);color:var(--flam)}
.st .dark .p{color:var(--soft)}
.st .brand{background:var(--ks);transition:background .4s}
.st .wash{background:transparent}
.st [data-now="2"] .wash{background:var(--violet)}
.st [data-now="3"] .wash{background:var(--green)}
.st .four{height:500svh}
.st .stack h2{font-size:var(--h1)}
.st .pay .why{font:18px/1.45 var(--body);letter-spacing:0;color:var(--mut)}
.st .qs{padding:clamp(16px,3vw,40px) 0 clamp(72px,8vw,120px)}
.st .word{display:block;width:94vw;height:auto;overflow:visible}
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
.st .hero.ink [data-m=venue-pill]:focus-within{outline-color:var(--flam)!important}
.st .day{background:var(--flam);color:var(--ink)}
.st .week{position:absolute!important;left:0;right:0;bottom:56px;display:grid;gap:14px;justify-items:center}
.st .week .ask{font:18px var(--bold)}
.st .nights{display:flex;gap:clamp(5px,1.1vw,14px);width:min(760px,100% - 32px);height:var(--nights)}
.st .nights button{flex:1;display:flex;flex-direction:column;gap:8px;padding:0;border:0;background:none;cursor:pointer;font:16px var(--bold);opacity:.75;transition:opacity .3s}
.st .nights button[aria-pressed=true],.st .nights button:hover{opacity:1}
.st .tube{flex:1;display:flex;flex-direction:column-reverse;align-items:center;gap:5px;padding:8px 6px 12px;border-radius:99px 99px 0 0;background:color-mix(in srgb,var(--soft) 12%,transparent);transition:background .3s,transform .6s var(--spring);transform-origin:50% 100%}
.st .nights button:hover .tube{transform:scaleY(1.03)}
.st .nights [aria-pressed=true] .tube{background:none;box-shadow:inset 0 0 0 3px var(--flam);margin-bottom:-6px;padding-bottom:18px}
.st .tube i{flex:none;width:min(42px,78%);aspect-ratio:1;border-radius:50%;background:color-mix(in srgb,var(--flam) 36%,transparent)}
.st .nights [aria-pressed=true] i{background:var(--flam);animation:st-land .7s var(--spring) both;animation-delay:calc(var(--first,0ms) + var(--i)*110ms)}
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
.st .cost{padding:clamp(24px,4vw,56px) 0 72px}
.st .duo{display:grid;grid-template-columns:1.2fr 1fr;align-items:center;gap:4vw;padding:16svh max(24px,calc((100vw - 1120px)/2)) calc(16svh + 40px)}
.st .duo h2{margin-bottom:18px}
.st .duo .p{max-width:28em}
.st .trio{display:flex;justify-content:center;align-items:flex-end}
.st .trio .ob{width:min(11vw,140px);height:min(15.2vw,192px);margin:0 -2px;opacity:0;transform:translateY(-140px) rotate(-14deg)}
.st .seen .trio .ob{opacity:1;transform:rotate(calc((var(--i) - 1)*7deg));transition:opacity .2s,transform .8s var(--spring);transition-delay:calc(var(--i)*140ms)}
.st .flam{background:var(--flam)}
@media (max-width:${s.narrow}px){.st{--scene:210px;--hall:225px;--nights:clamp(200px,34svh,300px)}.st .mate.top{width:240px;height:240px;margin:-120px 0 0 -120px}.st .front-end{min-height:760px}.st .solo img{width:150px;height:143px;margin-left:-118px}.st .nights button{font-size:15px}.st .tube{padding:6px 4px 10px;gap:4px}.st .tube i{width:min(30px,80%)}.st .duo{grid-template-columns:1fr;gap:44px}.st .trio .ob{width:104px;height:143px}}
@media (max-width:${s.narrow}px){.st .hero>.top{padding:8px 16px}}
@media (prefers-reduced-motion:reduce){.st *,.st *::before,.st *::after{animation:none!important;transition:none!important}.st .seatc{opacity:1!important}}
`;
