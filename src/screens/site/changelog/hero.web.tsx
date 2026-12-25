// The changelog's hero (docs/tech/SITE.md "Changelog"): the newest version from edge to edge, each digit in a colour of
// ours. It opens on the oldest version of the page and rolls through to the newest.
import { useEffect, useState } from 'react';

import { brandSurface as b, categoryColors as c, siteMotion as sm, siteStory } from '@/constants/theme';

import { Css } from '../motion';
import { SiteNav } from '../shell';
import { Digits } from './digits';

const CSS = `
.chero{position:relative;display:flex;flex-direction:column;min-height:clamp(480px,82svh,860px);background:${b.ink};color:${b.flamingo};text-align:center;overflow:hidden;--roll:2.2s}
.chero .words{flex:1;display:grid;align-content:center;justify-items:center;gap:16px;padding:24px 20px 8px}
.chero h1{margin:0;font:400 clamp(32px,5vw,68px)/1.12 Unbounded_800ExtraBold,sans-serif;letter-spacing:-.035em}
.chero p{margin:0;max-width:30em;font:clamp(18px,1.7vw,22px)/1.45 DMSans_400Regular,sans-serif;color:${b.onInkMuted};text-wrap:balance}
.chero .number{align-self:center}
.chero .digits{font-size:19vw;letter-spacing:0;color:${b.onInk};margin-bottom:clamp(8px,2.5vw,36px)}
.chero [data-place="0"],.chero [data-place="1"],.chero [data-place="2"]{color:${b.flamingo}}
.chero [data-place="3"]{color:${c.yellow.soft}}
.chero [data-place="4"]{color:${c.green.soft}}
.chero [data-place="5"]{color:${c.orange.soft}}
.chero [data-place="6"],.chero [data-place="7"],.chero [data-place="8"]{color:${c.violet.soft}}
.chero .digits>span:nth-of-type(2) .reel>span{transition-delay:.12s}
.chero h1,.chero p{animation:chero-in .8s ${sm.out} both}
.chero p{animation-delay:.12s}
@keyframes chero-in{from{opacity:0;transform:translateY(.55em)}}
@media (max-width:${siteStory.narrow}px){.chero{min-height:min(440px,82svh)}.chero .digits{font-size:20vw}}
@media (prefers-reduced-motion:reduce){.chero *{animation:none!important}}
`;

export function ChangelogHero({ title, lead, from, to }: { title: string; lead: string; from: string; to: string }) {
  const [version, setVersion] = useState(from);
  useEffect(() => {
    const roll = setTimeout(() => setVersion(to), 500);
    return () => clearTimeout(roll);
  }, [to]);
  return (
    <section className="chero">
      <Css css={CSS} />
      <SiteNav tone="ink" />
      <div className="words">
        <h1>{title}</h1>
        <p>{lead}</p>
      </div>
      <div aria-hidden="true" className="number">
        <Digits version={version} />
      </div>
    </section>
  );
}
