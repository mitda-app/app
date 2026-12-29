// The counter beside the versions (docs/tech/SITE.md "Changelog"): it stays in the window and its digits roll to the
// version that is being read. On a phone it is a bar on top. The versions name themselves too, so it is hidden from
// screen readers and the page is whole without it.
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { colors, siteStory } from '@/constants/theme';
import { t } from '@/i18n';

import { Css } from '../motion';
import { scrollerOf } from '../story/scroll';
import { Digits } from './digits';

const CSS = `
.clog{display:grid;grid-template-columns:minmax(300px,5fr) 7fr;gap:0 48px}
.clog>.count{position:sticky;top:56px;align-self:start;color:${String(colors.label)}}
.clog small{display:block;font:17px/1.4 DMSans_400Regular,sans-serif;color:${String(colors.secondaryLabel)}}
.clog .digits{font-size:clamp(44px,5.6vw,76px)}
@media (max-width:${siteStory.narrow}px){
.clog{display:block}
.clog>.count{top:0;z-index:2;display:flex;align-items:baseline;gap:10px;margin:0 -16px 24px;padding:10px 16px;background:${String(colors.background)}}
.clog .digits{font-size:26px}
}
`;

/** `list`: which list is shown (the filter); its versions carry it as `data-list`, so one that is fading out does not count. */
export function Frame({ list, versions, children }: { list: string; versions: readonly string[]; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(versions[0]);
  useEffect(() => {
    const box = scrollerOf(root.current!);
    let nodes: HTMLElement[] = [];
    let at = -1;
    let frame = 0;
    const look = () => {
      frame = 0;
      if (!nodes[0]?.isConnected) [nodes, at] = [[...root.current!.querySelectorAll<HTMLElement>(`[data-list=${list}]`)], -1];
      // The last version that has reached the counter is the one being read: up or down from the last one found.
      const line = count.current!.getBoundingClientRect().bottom;
      const reached = (i: number) => nodes[i].getBoundingClientRect().top < line;
      while (at + 1 < nodes.length && reached(at + 1)) at++;
      while (at >= 0 && !reached(at)) at--;
      setNow(nodes[at]?.dataset.version ?? versions[0]);
    };
    const queue = () => {
      frame ||= requestAnimationFrame(look);
    };
    look();
    box.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    return () => {
      cancelAnimationFrame(frame);
      box.removeEventListener('scroll', queue);
      window.removeEventListener('resize', queue);
    };
  }, [list, versions]);
  return (
    <div ref={root} className="clog">
      <Css css={CSS} />
      <div ref={count} className="count" aria-hidden="true">
        <small>{t('site.changelog.version')}</small>
        <Digits version={now} />
      </div>
      <div>{children}</div>
    </div>
  );
}
