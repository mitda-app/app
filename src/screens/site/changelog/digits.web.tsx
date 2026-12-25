// A version number whose digits roll like a counter: beside the list (frame.web.tsx) and across the hero (hero.web.tsx).
// Decoration: whoever shows it hides it from screen readers and says the version in text.
import { useLayoutEffect, useRef, useState } from 'react';

import { siteMotion as sm } from '@/constants/theme';

import { Css } from '../motion';

const CSS = `
.digits{display:flex;height:1.2em;overflow:hidden;font-family:Unbounded_800ExtraBold,sans-serif;font-weight:400;line-height:1.2}
.digits>span{display:flex}
.digits .reel{display:block;height:1.2em;overflow:hidden;transition:width .6s ${sm.out},opacity .3s}
.digits .reel.off{opacity:0}
.digits .reel>span{display:block;width:max-content;transition:transform var(--roll,.8s) ${sm.out}}
.digits .reel i{display:block;width:0;height:1.2em;font-style:normal}
.digits .reel i.now{width:max-content}
@media (prefers-reduced-motion:reduce){.digits *{transition:none!important}}
`;

/** One digit's place. `d` null: this version has no digit here, the place closes. */
function Reel({ d, place }: { d: number | null; place: number }) {
  const strip = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState<number>();
  useLayoutEffect(() => {
    if (d === null) return;
    const digit = strip.current!.children[d];
    const fit = () => setWidth(digit.getBoundingClientRect().width || undefined);
    fit();
    const watch = new ResizeObserver(fit); // the font arrives late, and the type grows with the window
    watch.observe(digit);
    return () => watch.disconnect();
  }, [d]);
  return (
    <span className={d === null ? 'reel off' : 'reel'} data-place={place} style={{ width: d === null ? 0 : width }}>
      <span ref={strip} style={{ transform: `translateY(${(d ?? 0) * -10}%)` }}>
        {Array.from({ length: 10 }, (_, n) => (
          // Only the digit shown takes room, so the place is as wide as it before anything is measured.
          <i key={n} className={n === d ? 'now' : undefined}>
            {n}
          </i>
        ))}
      </span>
    </span>
  );
}

export function Digits({ version }: { version: string }) {
  return (
    <div className="digits">
      <Css css={CSS} />
      {version.split('.').map((part, p) => (
        // Three places for each number, filled from the right: 1.99 → 1.100 opens one.
        <span key={p}>
          {p ? '.' : null}
          {[0, 1, 2].map((n) => {
            const digit = part.padStart(3)[n];
            return <Reel key={n} place={p * 3 + n} d={digit === ' ' ? null : Number(digit)} />;
          })}
        </span>
      ))}
    </div>
  );
}
