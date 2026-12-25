// The help centre's hero (docs/tech/SITE.md "Help"): "Wo hängt's?", and the last word really hangs, from a pin in its
// first letter. Whoever goes into the search puts it straight; leaving it empty lets it drop again.
import type { ReactNode } from 'react';

import { brandSurface as b, siteMotion as sm, siteStory } from '@/constants/theme';

import { Css } from '../motion';
import { SiteNav } from '../shell';
import { HELP_GROUND } from './ground';

const HANG = 8; // degrees
const CSS = `
.hhero{display:flex;flex-direction:column;min-height:clamp(540px,78svh,800px);background:${HELP_GROUND};color:${b.ink};text-align:center;overflow:hidden;transition:min-height .6s ${sm.out}}
.hhero .words{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:12px 16px 56px}
.hhero h1{margin:0;font:400 clamp(52px,10vw,168px)/1.1 Unbounded_800ExtraBold,sans-serif;letter-spacing:-.045em;padding-bottom:.72em;transition:font-size .6s ${sm.out},padding .6s ${sm.out}}
.hhero .hang{position:relative;display:inline-block;margin-left:.07em;white-space:nowrap;transform-origin:.13em .27em;rotate:${HANG}deg;transition:rotate .7s ${sm.spring};animation:hhero-drop 2s 1s backwards}
.hhero .hang::before{content:"";position:absolute;left:.095em;top:.235em;width:.07em;height:.07em;border-radius:99px;background:${HELP_GROUND}}
@keyframes hhero-drop{0%{rotate:0deg;animation-timing-function:cubic-bezier(.5,0,.8,.6)}24%{rotate:${HANG * 1.9}deg;animation-timing-function:ease-in-out}44%{rotate:${HANG * 0.4}deg;animation-timing-function:ease-in-out}63%{rotate:${HANG * 1.35}deg;animation-timing-function:ease-in-out}81%{rotate:${HANG * 0.82}deg;animation-timing-function:ease-in-out}100%{rotate:${HANG}deg}}
.hhero:focus-within .hang,.hhero.asked .hang{rotate:0deg;animation:none}
.hhero:focus-within h1{padding-bottom:.3em}
.hhero p{margin:0 0 26px;max-width:30em;font:clamp(18px,1.7vw,22px)/1.45 DMSans_400Regular,sans-serif;color:color-mix(in srgb,${b.ink} 76%,transparent);text-wrap:balance;transition:opacity .3s}
.hhero .field{width:100%;display:flex;justify-content:center}
.hhero.asked{min-height:0px}
.hhero.asked h1{font-size:clamp(34px,4.6vw,64px);padding-bottom:.3em}
@media (max-width:${siteStory.narrow}px){.hhero{min-height:min(500px,78svh)}.hhero .words{padding-bottom:40px}.hhero h1{font-size:16.5vw}.hhero .hang{display:block;margin-left:0}}
@media (prefers-reduced-motion:reduce){.hhero *,.hhero{transition:none!important;animation:none!important}}
`;

/** `asked`: something is typed. The hero makes room for the answers. `children`: the search field. */
export function HelpHero({ title, lead, asked, children }: { title: string; lead: string; asked: boolean; children: ReactNode }) {
  const at = title.lastIndexOf(' ') + 1;
  return (
    <section className={asked ? 'hhero asked' : 'hhero'}>
      <Css css={CSS} />
      <SiteNav tone="paper" />
      <div className="words">
        <h1>
          {title.slice(0, at)}
          <span className="hang">{title.slice(at)}</span>
        </h1>
        <p>{lead}</p>
        <div className="field">{children}</div>
      </div>
    </section>
  );
}
