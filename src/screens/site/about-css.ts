// The styles of /about alone (about.web.tsx), on top of the story's (story/css.ts). Web only.
import { siteStory as s } from '@/constants/theme';

export const ABOUT_CSS = `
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
.st .earn header{display:grid;gap:14px;margin-bottom:44px}
.st .earn header .p{max-width:24em}
.st .print.seen dl>div{opacity:1;transform:none;transition:opacity .5s,transform .8s var(--out);transition-delay:calc(var(--i)*90ms)}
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
@media (max-width:${s.narrow}px){
.st .firm{grid-template-columns:1fr;gap:36px}
.st .print dl{grid-template-columns:1fr}
.st .print h2{margin-bottom:44px}
.st .print dl{gap:34px}
.st .earn dl{grid-template-columns:1fr 1fr;gap:12px 20px}
.st .earn dl>div:is(:first-child,:last-child){grid-column:1/-1}
.st .firm dl{padding:6px 20px;border-radius:30px}
.st .sides>div{grid-template-columns:1fr}
.st .sides article{padding:28px 24px;border-radius:32px}
.st .sides h3{min-height:0}
.st .doors>div{grid-template-columns:1fr}
}
`;
