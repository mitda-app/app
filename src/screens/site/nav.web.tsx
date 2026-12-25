// The menu of every site page (docs/tech/SITE.md "The header"): on a wide window the pages in two groups that open under
// their word, with Hilfe between them; on a phone one button and all pages over the whole window. The panels are the
// browser's own popovers: they lie over everything whatever the page clips, close on Escape and on a press beside them.
import { usePathname, useRouter, type Href } from 'expo-router';
import { useEffect, useId, useRef, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import type { ColorValue } from 'react-native';

import { Icon } from '@/components/icon';
import { brandSurface, categoryColors, colors, shadow, siteMotion as sm, type CategoryFamily, type icons } from '@/constants/theme';
import { t } from '@/i18n';
import { launched } from '@/utils/app-links';

import { Css } from './motion';

type Page = { key: string; href: string; icon: keyof typeof icons; family: CategoryFamily };
const PARTNERS: Page[] = [
  { key: 'hub', href: '/partners', icon: 'group', family: 'violet' },
  { key: 'places', href: '/for-places', icon: 'store', family: 'pink' },
  { key: 'org', href: '/for-organizers', icon: 'calendar', family: 'yellow' },
  { key: 'brands', href: '/for-brands', icon: 'deal', family: 'orange' },
];
const HELP: Page = { key: 'help', href: '/help', icon: 'help', family: 'green' };
const ABOUT: Page[] = [
  { key: 'about', href: '/about', icon: 'person', family: 'blue' },
  { key: 'press', href: '/press', icon: 'terms', family: 'green' },
  { key: 'changelog', href: '/changelog', icon: 'history', family: 'yellow' },
];
const HOME: Page = { key: 'home', href: '/hello', icon: 'home', family: 'violet' };
const GET: Page = { key: 'get', href: '/get', icon: 'phone', family: 'blue' };
const WIDTH = 348;
const NARROW = 720; // px of window: below it the one button

const k = (key: string) => t(`site.menu.${key}`);
/** /help/deals belongs to /help; /for-places/start to /for-places. */
const under = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

const CSS = `
.snav{display:flex;align-items:center;gap:32px;color:var(--fg);font:16px/1.3 DMSans_700Bold,sans-serif}
.snav *{box-sizing:border-box}
.snav :is(button,a){font:inherit;color:inherit;text-decoration:none;cursor:pointer}
.snav button{border:0;background:none;padding:0}
.snav .word{position:relative;display:inline-flex;align-items:center;gap:6px;min-height:48px}
.snav .word::after{content:"";position:absolute;left:0;right:0;bottom:8px;height:2px;border-radius:2px;background:currentColor;opacity:0;transition:opacity .2s}
.snav .word.here::after{opacity:1}
.snav .word svg,.snav .word>:last-child:not(:first-child){transition:transform .3s ${sm.out}}
.snav .word:has(+:popover-open)>:last-child{transform:rotate(180deg)}
.snav .more{display:none;align-items:center;gap:8px;min-height:48px;padding:0 0 0 12px}
.snav [popover]{border:0;margin:0;padding:0;font:inherit;text-align:left;opacity:0;transition:opacity .18s,transform .35s ${sm.out},display .35s allow-discrete,overlay .35s allow-discrete}
.snav [popover]:popover-open{opacity:1;transform:none}
.snav .drop{position:fixed;inset:auto;width:${WIDTH}px;padding:10px;border-radius:30px;background:${String(colors.surfaceRaised)};color:${String(colors.label)};box-shadow:${String(shadow.floating)};transform:translateY(-10px)}
.snav .drop a{display:grid;grid-template-columns:48px 1fr;align-items:center;gap:0 14px;padding:10px;border-radius:22px}
.snav .drop i{grid-row:span 2;display:grid;place-items:center;width:48px;height:48px;border-radius:16px}
.snav .drop b,.snav .all b{font:inherit}
.snav .drop small{font:14px/1.35 DMSans_400Regular,sans-serif;color:${String(colors.secondaryLabel)}}
.snav .drop a[aria-current]{background:${String(colors.fill)}}
.snav .all{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;padding:8px 20px 28px;overflow-y:auto;overscroll-behavior:contain;background:${brandSurface.flamingo};color:${brandSurface.ink};transform:translateY(-24px)}
.snav .all:popover-open{display:flex;flex-direction:column}
.snav .shut{align-self:flex-end;display:inline-flex;align-items:center;gap:8px;min-height:48px}
.snav .all section{padding:14px 0}
.snav .all section+section{border-top:1px solid color-mix(in srgb,${brandSurface.ink} 18%,transparent)}
.snav .all small{display:block;font:15px/1.4 DMSans_400Regular,sans-serif;padding-bottom:4px;color:color-mix(in srgb,${brandSurface.ink} 74%,transparent)}
.snav .all a{display:flex;align-items:center;min-height:46px;font:400 clamp(21px,6.4vw,30px)/1.2 Unbounded_800ExtraBold,sans-serif;letter-spacing:-.035em}
.snav .all a[aria-current] b{background:${brandSurface.ink};color:${brandSurface.flamingo};border-radius:.3em;padding:.06em .3em .14em;margin-left:-.3em}
@starting-style{.snav .drop:popover-open{opacity:0;transform:translateY(-10px)}.snav .all:popover-open{opacity:0;transform:translateY(-24px)}}
@media (hover:hover){.snav .word:hover::after{opacity:.4}.snav .word.here:hover::after{opacity:1}.snav .drop a:hover{background:${String(colors.fill)}}}
@media (max-width:${NARROW}px){.snav>.wide{display:none}.snav .more{display:inline-flex}}
@media (min-width:${NARROW + 1}px){.snav .all{display:none!important}}
.snav>.wide{position:relative}
@media (prefers-reduced-motion:reduce){.snav *{transition:none!important}}
`;

/** A page of the site as a real anchor, without a page load. The popover it stands in closes behind it. */
function To({ page, className, children }: { page: Page; className?: string; children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  // The hub is above the three partner pages; in the menu each of them is marked by itself.
  const here = under(path, page.href);
  const go = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    e.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover();
    if (path !== page.href) router.push(page.href as Href);
  };
  return (
    <a href={page.href} className={className && here ? `${className} here` : className} aria-current={here ? 'page' : undefined} onClick={go}>
      {children}
    </a>
  );
}

/** A word of the header that opens its pages under itself. */
function Group({ label, pages, fg }: { label: string; pages: Page[]; fg: ColorValue }) {
  const id = useId();
  const word = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const path = usePathname();
  // It hangs under its word: the page scrolls away from it, so it closes.
  useEffect(() => {
    const shut = (e: Event) => {
      if (panel.current?.matches(':popover-open') && !panel.current.contains(e.target as Node)) panel.current.hidePopover();
    };
    window.addEventListener('scroll', shut, { capture: true, passive: true });
    window.addEventListener('resize', shut);
    return () => {
      window.removeEventListener('scroll', shut, { capture: true });
      window.removeEventListener('resize', shut);
    };
  }, []);
  const place = () => {
    const r = word.current!.getBoundingClientRect();
    panel.current!.style.top = `${r.bottom + 4}px`;
    panel.current!.style.left = `${Math.max(12, Math.min(r.left - 20, document.documentElement.clientWidth - WIDTH - 12))}px`;
  };
  return (
    <div className="wide">
      <button ref={word} type="button" className={pages.some((p) => under(path, p.href)) ? 'word here' : 'word'} popoverTarget={id}>
        {label}
        <span aria-hidden="true">
          <Icon name="chevronDown" size="inline" color={fg} />
        </span>
      </button>
      <div ref={panel} id={id} popover="auto" className="drop" onBeforeToggle={(e) => (e.newState === 'open' ? place() : undefined)}>
        {pages.map((p) => (
          <To key={p.key} page={p}>
            <i style={{ background: categoryColors[p.family].soft }}>
              <Icon name={p.icon} size="button" color={brandSurface.ink} />
            </i>
            <b>{k(`${p.key}.name`)}</b>
            <small>{k(`${p.key}.hint`)}</small>
          </To>
        ))}
      </div>
    </div>
  );
}

/** `fg`: the text colour of the band the header stands on. */
export function NavMenus({ fg }: { fg: ColorValue }) {
  const id = useId();
  const groups = [
    { key: 'guests', pages: [HOME, HELP, ...(launched ? [GET] : [])] },
    { key: 'partners', pages: PARTNERS },
    { key: 'us', pages: ABOUT },
  ];
  return (
    <div className="snav" style={{ '--fg': String(fg) } as CSSProperties}>
      <Css css={CSS} />
      <Group label={k('partners')} pages={PARTNERS} fg={fg} />
      <div className="wide">
        <To page={HELP} className="word">
          {k('help.name')}
        </To>
      </div>
      <Group label={k('us')} pages={ABOUT} fg={fg} />
      {launched ? (
        <div className="wide">
          <To page={GET} className="word">
            {k('get.name')}
          </To>
        </div>
      ) : null}
      <button type="button" className="more" popoverTarget={id}>
        {k('open')}
        <Icon name="list" size="button" color={fg} />
      </button>
      <div id={id} popover="auto" className="all">
        <button type="button" className="shut" popoverTarget={id} popoverTargetAction="hide">
          {k('close')}
          <Icon name="close" size="button" color={brandSurface.ink} />
        </button>
        {groups.map((g) => (
          <section key={g.key}>
            <small>{k(g.key)}</small>
            {g.pages.map((p) => (
              <To key={p.key} page={p}>
                <b>{k(`${p.key}.name`)}</b>
              </To>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
