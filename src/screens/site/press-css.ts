// The styles of /press alone (press.web.tsx, brand-guide.web.tsx), on top of the story's (story/css.ts). Web only.
import { categoryColors as c, siteStory as s } from '@/constants/theme';

export const PRESS_CSS = `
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
}
`;
