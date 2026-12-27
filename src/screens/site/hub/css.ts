// The hub pages' own styles, on top of the story's (story/css.ts: hero, sheets, ending and their variables). Web only.
import { brandSurface as b, categoryColors as c, colors, siteStory as s } from '@/constants/theme';

const [surface, line] = [String(colors.surface), String(colors.separator)];
/** Two lines, then an ellipsis: names and titles are not ours. */
const two = 'display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere';

export const HUB_CSS = `
.st .hub a,.st .hub-body a,.st .hub-more a{text-decoration:none}
.st .hub-crumb{display:flex;gap:6px;align-items:center;justify-content:center;font:17px var(--bold);opacity:.85;margin-bottom:-6px}
.st .hub-crumb a{color:inherit;min-height:44px;display:inline-flex;align-items:center}
.st .hub-crumb a:hover{text-decoration:underline;text-underline-offset:4px}
.st .hub>h1{max-width:15em;text-wrap:balance}
.st .hub>.p{max-width:31em}
.st .hub.ink>.p{color:var(--soft)}
.st .hub>.hub-pic{position:absolute;z-index:1;inset:auto 0 56px;display:flex;justify-content:center;align-items:flex-end;gap:24px;padding:0 16px}
.st .hub-po{position:relative;flex:0 1 290px;min-width:0;height:min(276px,33svh);border-radius:28px 28px 0 0;padding:22px 24px 0;text-align:left;overflow:hidden;color:${b.ink};background:var(--a);transition:translate .5s var(--spring)}
.st .hub-po:nth-child(2){height:min(314px,38svh)}
.st .hub-po:only-child{height:min(276px,33svh)}
.st .hub-po::before{content:"";position:absolute;width:210px;height:210px;border-radius:50%;background:var(--b);right:-46px;bottom:-84px}
.st .hub-po>*{position:relative}
.st .hub-po .ico{position:absolute;right:38px;bottom:26px;scale:2.2;transform-origin:100% 100%}
.st .hub-po .U{display:block;font-size:50px;line-height:1.1}
.st .hub-po b{${two};font-size:21px;line-height:1.25;margin-top:6px}
.st .hub-po small{display:block;font-size:17px;line-height:1.4}
.st .hub-film{flex:0 1 200px;min-width:0;aspect-ratio:2/2.6;border-radius:20px 20px 0 0;overflow:hidden;background:var(--plum);color:var(--soft);font:17px/1.25 var(--bold);text-align:left;transition:translate .5s var(--spring)}
.st .hub-film img{display:block;width:100%;aspect-ratio:2/3;object-fit:cover}
.st .hub-film span{display:block;padding:14px;overflow-wrap:anywhere}
.st .hero.go :is(.hub-po,.hub-film){animation:hub-up .9s cubic-bezier(.2,1.1,.3,1) both;animation-delay:calc(.35s + var(--i)*110ms)}
@keyframes hub-up{from{transform:translateY(105%)}}
@media (hover:hover){.st :is(.hub-po,.hub-film):hover{translate:0 -10px}}
.st .hub>.hub-win{display:grid;grid-template-columns:repeat(6,minmax(0,150px));gap:14px}
.st .hub-w{display:block;height:min(104px,12svh);border-radius:18px;padding:12px 14px;text-align:left;background:color-mix(in srgb,var(--flam) 10%,transparent);color:${b.ink};font:16px/1.2 var(--bold);overflow:hidden;transition:background .6s}
.st .hub-w b{${two}}
.st .hub-w small{display:block;font:15px/1.3 var(--body);margin-top:3px}
.st .hub-w.on{background:${c.yellow.soft}}
.st .hub-w.soon{background:${c.orange.soft}}
.st .hero.go .hub-w:is(.on,.soon){animation:hub-lit .5s both;animation-delay:calc(.6s + var(--i)*200ms)}
@keyframes hub-lit{from{background:color-mix(in srgb,var(--flam) 10%,transparent);color:transparent}}
.st .hub>.hub-line{padding:0;height:200px;bottom:76px;align-items:flex-start;gap:0}
.st .hub-line::before{content:"";position:absolute;left:0;right:0;top:26px;height:18px;background:${b.ink}}
.st .hub-line>*{position:relative;flex:0 1 380px;min-width:0;display:flex;flex-direction:column;align-items:center;gap:4px;padding:0 10px;color:inherit;font-size:19px;line-height:1.35}
.st .hub-line i{width:70px;height:70px;border-radius:50%;border:16px solid ${b.ink};background:${s.paper};margin-bottom:12px}
.st .hub-line .U{font-size:clamp(20px,2.4vw,30px);line-height:1.2}
.st .hub-body{padding:48px 0 120px;font-size:19px}
.st .hub-in{max-width:980px;margin:0 auto;padding:0 16px}
.st .hub-near{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:4px 16px}
.st .hub-near::-webkit-scrollbar{display:none}
.st .hub-near>:first-child{margin-left:auto}
.st .hub-near>:last-child{margin-right:auto}
.st .hub-near a{flex:none;display:flex;align-items:center;min-height:46px;padding:0 18px;border-radius:99px;background:${surface};color:var(--st-label);font:17px var(--bold)}
.st .hub-near a[aria-current]{background:var(--st-label);color:var(--st-canvas)}
.st .hub-cols{display:grid;grid-template-columns:minmax(0,1fr) 350px;gap:0 70px;align-items:start}
.st .hub-cols.one{grid-template-columns:minmax(0,1fr)}
.st .hub-body h2{font-size:clamp(26px,3vw,36px);margin:56px 0 6px;display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 12px}
.st .hub-body h2 small{font:18px var(--body);letter-spacing:0;color:var(--st-quiet)}
.st .hub-body h2 a{margin-left:auto;font:17px var(--bold);letter-spacing:0;color:inherit;text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:1px;padding:10px 0}
.st .hub-row{display:flex;align-items:center;gap:16px;padding:14px 0;color:inherit}
.st .hub-row+.hub-row{border-top:1px solid ${line}}
.st .hub-row .th{flex:none;width:96px;border-radius:20px;overflow:hidden}
.st .hub-row .th.poster{width:72px;border-radius:12px}
.st .hub-row .hub-tx{flex:1;min-width:0}
.st .hub-row h3{font:20px/1.3 var(--bold);overflow-wrap:anywhere}
.st .hub-row p{font-size:17px;line-height:1.4;color:var(--st-quiet)}
@media (hover:hover){.st .hub-row:hover h3{text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:1px}}
.st .hub-tag{display:inline-flex;align-items:center;gap:6px;margin:6px 6px 0 0;padding:3px 11px;border-radius:99px;font:15px/1.4 var(--bold);background:${surface};color:var(--st-label)}
.st .hub-tag.deal{background:${b.plum};color:${b.onBlue}}
.st .hub-tag.on{background:${c.green.soft};color:${b.ink}}
.st .hub-tag.soon{background:${c.orange.soft};color:${b.ink}}
.st .hub-q{padding:18px 0 0;color:var(--st-quiet);font-size:17px}
.st .hub-shelf{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:18px 14px;margin-top:14px}
.st .hub-cols:not(.one) .hub-shelf{grid-template-columns:repeat(3,minmax(0,1fr))}
.st .hub-shelf a{color:inherit;font-size:16px;line-height:1.3}
.st .hub-shelf b{${two};margin:8px 0 2px}
.st .hub-shelf span{color:var(--st-quiet)}
.st .hub-vote{position:sticky;top:24px;margin-top:62px;background:${b.ink};color:var(--soft);border-radius:28px;padding:28px 24px 24px;font-size:18px;line-height:1.4;box-shadow:inset 0 0 0 1px color-mix(in srgb,${b.flamingo} 14%,transparent)}
.st .hub-vote h2{font-size:26px;line-height:1.25;color:${b.flamingo};margin:0 0 10px;display:block}
.st .hub-vote ul{list-style:none;margin:18px 0 16px;display:grid;gap:8px}
.st .hub-vote li{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:50px;padding:8px 12px;border-radius:14px;background:color-mix(in srgb,${b.flamingo} 16%,transparent);font:16px/1.25 var(--bold)}
.st .hub-vote li::before{content:"";position:absolute;inset:0 auto 0 0;width:var(--v);background:${b.plum}}
.st .hub-vote li>*{position:relative}
.st .hub-vote li>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.st .hub-vote .fc{display:flex;flex:none}
.st .hub-vote .fc img{width:30px;height:30px;object-fit:contain;border-radius:99px;background:${b.flamingo};border:2px solid ${b.flamingo};margin-left:-8px}
.st .hub-vote .btn{width:100%;justify-content:center;min-height:54px}
.st .hub-vote .f{font-size:16px;opacity:.8;margin-top:12px}
.st .hub-add{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:20px 40px;margin-top:64px;padding:28px;border-radius:28px;background:${surface}}
.st .hub-add h2{margin:0 0 6px;font-size:clamp(22px,2.4vw,30px)}
.st .hub-add p{max-width:25em;font-size:18px;color:var(--st-quiet)}
.st .hub-add span{display:flex;flex-wrap:wrap;gap:10px}
.st .hub-add a{display:inline-flex;align-items:center;min-height:50px;padding:0 22px;border-radius:99px;background:var(--st-label);color:var(--st-canvas);font:17px var(--bold)}
.st .hub-gain{background:${c.violet.soft};padding:88px 0 calc(88px + 56px)}
.st .hub-gain h2{text-align:center}
.st .hub-gain ul{list-style:none;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin-top:44px}
.st .hub-gain li{background:${s.paper};border-radius:28px;padding:26px;font-size:18px;line-height:1.4}
.st .hub-gain li b{display:block;font-size:21px;line-height:1.3;margin:14px 0 4px}
.st .hub-more{display:grid;grid-template-columns:1fr 1fr;gap:36px;padding-top:48px;font-size:18px}
.st .hub-more.solo{grid-template-columns:1fr}
.st .hub-more h2{font:21px var(--bold);letter-spacing:0;margin:0}
.st .hub-more div div{display:flex;flex-wrap:wrap;gap:0 22px;margin-top:4px}
.st .hub-more a{color:inherit;min-height:44px;display:inline-flex;align-items:center;text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:1px}
.st .hub-get{display:grid;gap:12px;text-align:center}
@media (max-width:${s.narrow}px){
.st .hub>.hub-pic{gap:8px;padding:0 12px}
.st .hub-po{height:min(216px,30svh);padding:16px 10px 0;border-radius:20px 20px 0 0}
.st .hub-po:nth-child(2){height:min(250px,34svh)}
.st .hub-po .U{font-size:clamp(24px,8vw,34px)}
.st .hub-po b{font-size:14px;hyphens:auto}
.st .hub-po:only-child{flex-basis:200px}
.st .hub-po small{font-size:15px}
.st .hub-po::before{width:112px;height:112px;right:-26px;bottom:-36px}
.st .hub-po .ico{right:18px;bottom:16px;scale:1.4}
.st .hub-film{border-radius:14px 14px 0 0;flex-basis:33%}
.st .hub-film:nth-child(n+4){display:none}
.st .hub>.hub-win{grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}
.st .hub-w{height:min(84px,10svh);border-radius:16px;padding:9px 9px;font-size:14px;hyphens:auto}
.st .hub-w small{font-size:14px}
.st .hub-w:nth-child(n+13){display:none}
.st .hub>.hub-line{height:180px}
.st .hub-line::before{top:18px;height:14px}
.st .hub-line i{width:50px;height:50px;border-width:12px}
.st .hub-line>*{font-size:16px}
.st .hub-near>:first-child{margin-left:0}
.st .hub-body{padding:32px 0 104px}
.st .hub-cols{display:flex;flex-direction:column;align-items:stretch}
.st .hub-cols>div{display:contents}
.st .hub-cols>div>*{order:2}
.st .hub-cols>div>:first-child{order:0}
.st .hub-vote{order:1;position:relative;top:0;margin-top:40px}
.st .hub-row .th{width:84px}
.st .hub-shelf{grid-template-columns:repeat(3,minmax(0,1fr))}
.st .hub-gain{padding:64px 0 calc(64px + 56px)}
.st .hub-gain ul,.st .hub-more{grid-template-columns:1fr}
.st .hub-gain ul{gap:12px;margin-top:28px}
}
`;
