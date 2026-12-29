// What the three partner pages share (docs/tech/SITE.md "The partner pages"): the frame that follows the scroll, a line
// whose words light up, the film whose picture changes at the colour's edge, the questions and the phone. Plain HTML: these
// pages are web pages, the app shows plain.tsx instead.
import { Asset } from 'expo-asset';
import { useRouter, type Href } from 'expo-router';
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';

import { siteStory } from '@/constants/theme';
import { t } from '@/i18n';

import { calm, Css } from '../motion';
import { Band, Faq, Pitch, SiteNav } from '../shell';
import { Product, vars } from './art';
import { STORY_CSS } from './css';
import { follow, scrollerOf } from './scroll';

export const uri = (file: number) => Asset.fromModule(file).uri;
const FRIENDS = [
  require('@/assets/images/avatars/bush-yellow500.png'),
  require('@/assets/images/avatars/bush-orange600.png'),
  require('@/assets/images/avatars/bush-green600.png'),
  require('@/assets/images/illustrations/bush-violet.png'),
];
const [W, H] = siteStory.faces;
/** One of the four friends, always the same four, so no colour is there twice. */
export const Friend = ({ n, className, i }: { n: 0 | 1 | 2 | 3; className?: string; i?: number }) => (
  <img src={uri(FRIENDS[n])} width={W} height={H} alt="" className={className} style={i === undefined ? undefined : vars({ '--i': i })} />
);
/** An app screenshot as a CSS background. */
export const shot = (file: number, rest: string) => ({ background: `url(${uri(file)}) ${rest}` });
export const MAP = require('@/assets/images/site-hero-map.jpg');
export const FEED = require('@/assets/images/site-hero-feed.jpg');
/** What stands on a card in the feed: an event's speaker, a Place's shop. */
export const art = {
  speaker: uri(require('@/assets/images/illustrations/audio-speaker.png')),
  shop: uri(require('@/assets/images/illustrations/brick-shop.png')),
};

/** A marked word that turns into another: the old one leaves as the new one comes, and the marker grows or shrinks to it. */
export function Turn({ words, now }: { words: readonly string[]; now: number }) {
  const box = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState<number>();
  useLayoutEffect(() => {
    const word = box.current!.children[now] as HTMLElement;
    const fit = () => setWidth(word.getBoundingClientRect().width || undefined);
    fit();
    const watch = new ResizeObserver(fit); // the type grows with the window
    watch.observe(word);
    return () => watch.disconnect();
  }, [now]);
  return (
    <span ref={box} className="kind turn" style={{ width }}>
      {words.map((w, i) => (
        <span key={w} aria-hidden={i !== now} className={i === now ? 'now' : undefined}>
          {w}
        </span>
      ))}
    </span>
  );
}

/** What the brand gives away, all kinds in one place: switching fades one out as the next grows in. */
export const Goods = ({ kind, mark, i, className = '', style }: { kind: number; mark?: string; i?: number; className?: string; style?: CSSProperties }) => (
  <span className={`ob three ${className}`} style={{ ...(i === undefined ? null : vars({ '--i': i })), ...style }}>
    {siteStory.kinds.map((_, n) => (
      <span key={n} className={n === kind ? 'now' : undefined}>
        <Product kind={n} mark={mark} />
      </span>
    ))}
  </span>
);

/** The page between the nav and the foot. `again`: a second one on the page, which the first one's stylesheet already dresses. */
export function Story({ style, again, children }: { style?: CSSProperties; again?: boolean; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => follow(root.current!), []);
  return (
    <div ref={root} className="st" style={style}>
      {again ? null : <Css css={STORY_CSS} />}
      {children}
    </div>
  );
}

/** `own`: the hero brings its own fixed ground (`nav`: ink text on it, or the ink ground's); without it it is the canvas, light or dark. `pic`: the height of the picture on its fold; the text stands in the middle of what is left. */
export function Hero({ own, nav = 'paper', pic = '0px', className = '', children }: { own?: string; nav?: 'paper' | 'ink'; pic?: string; className?: string; children: ReactNode }) {
  return (
    <section className={`hero go${own ? ` ${nav}` : ' canvas'} ${className}`} style={{ background: own, ...vars({ '--pic': pic }) }}>
      <div className="top">
        <SiteNav tone={own ? nav : 'canvas'} />
      </div>
      {children}
    </section>
  );
}

/** A headline whose words arrive one by one. */
export function Words({ text }: { text: string }) {
  let i = 0;
  return text.split('\n').map((line, l) => (
    <Fragment key={l}>
      {l ? <br /> : null}
      {line.split(' ').map((w, k, all) => (
        <span key={k} className="w" style={vars({ '--i': i++ })}>
          {k < all.length - 1 ? `${w} ` : w}
        </span>
      ))}
    </Fragment>
  ));
}

/** Text with line breaks and one `[[marked]]` word, drawn by `mark`. */
export function Marked({ text, mark, word = (w) => w }: { text: string; mark: (word: string) => ReactNode; word?: (w: string) => ReactNode }) {
  return text.split('\n').map((line, l) => (
    <Fragment key={l}>
      {l ? <br /> : null}
      {line
        .split(/(\[\[.*?\]\])/)
        .filter(Boolean)
        .map((part, k) => (
          <Fragment key={k}>
            {part.startsWith('[[') ? mark(part.slice(2, -2)) : part.split(/(\s+)/).map((w, n) => <Fragment key={n}>{w.trim() ? word(w) : w}</Fragment>)}
          </Fragment>
        ))}
    </Fragment>
  ));
}

const lit = (w: string) => <b className="word1">{w}</b>;
/** One line of a scene. `leave`: swept off the page, or lifted away. `tint` / `on`: the marker and its text. `room`: svh for what stands under it. */
export function Line({ text, leave = '', tint, on, room }: { text: string; leave?: '' | 'wipe' | 'lift'; tint?: string; on?: string; room?: number }) {
  return (
    <div className={`ln ${leave}`} style={{ ...(tint ? vars({ '--mk': tint }) : null), ...(room ? { paddingBottom: `${room}svh` } : null) }}>
      <p>
        <Marked text={text} word={lit} mark={(w) => <mark style={{ color: on }}>{lit(w)}</mark>} />
      </p>
    </div>
  );
}

/**
 * Four steps, each on its colour. The colours and texts really scroll; the picture stays, and turns into the next one
 * exactly where the colour's edge crosses it (scroll.ts). `light`: the text on a dark colour.
 */
export function Film({ steps }: { steps: readonly { title: string; body: string; ground: string; light?: string; picture: ReactNode }[] }) {
  return (
    <section className="film">
      {steps.map((s, i) => (
        <div key={i} className="sec sheet" data-ink={s.light} style={{ background: s.ground, color: s.light }}>
          <div className="tx">
            <span className="n">{t('partners.step', { n: i + 1 })}</span>
            <h2>{s.title}</h2>
            <p className="p">{s.body}</p>
          </div>
        </div>
      ))}
      <div className="over" aria-hidden="true">
        <div>
          <div className="rail">
            <i />
            <Friend n={0} />
          </div>
          <div className="pic">
            {steps.map((s, i) => (
              <div key={i} className="lay">
                {s.picture}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export const Phone = ({ className = '', style, children }: { className?: string; style?: CSSProperties; children?: ReactNode }) => (
  <div className="dev">
    <div className={`scr ${className}`} style={style}>
      {children}
    </div>
  </div>
);

/** The site's own questions (shell.tsx `Faq`) on a sheet. */
export function Questions({ base, keys, links }: { base: string; keys: readonly string[]; links?: Record<string, { href: string; label: string }> }) {
  return (
    <section className="qs sheet canvas">
      <Band>
        <Pitch>{t('partners.faq')}</Pitch>
        <Faq rows={keys.map((k) => ({ q: t(`${base}.${k}.q`), a: t(`${base}.${k}.a`), d: t(`${base}.${k}.d`), link: links?.[k] }))} />
      </Band>
    </section>
  );
}

/** A link inside the site that looks like the page's button: a real anchor, without a page load. */
export function Go({ href, className = 'btn', label, current, style, children }: { href: string; /** It leads to the page you are on. */ current?: boolean; className?: string; /** What a screen reader hears when the content is a drawing. */ label?: string; style?: CSSProperties; children: ReactNode }) {
  const router = useRouter();
  const open = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    if (!current) router.push(href as Href);
  };
  return (
    <a href={href} className={className || undefined} aria-label={label} aria-current={current ? 'page' : undefined} style={style} onClick={open}>
      {children}
    </a>
  );
}

/** What stands before the film: once it is gone, the sticky button is there (join-bar.tsx, `top`). */
export const Opening = ({ children }: { children: ReactNode }) => <div id="st-opening">{children}</div>;

/** On to a part of the page: the first `to`, `screens` further down. */
export function glide(root: Element | null, to: string, screens = 0) {
  const el = root?.closest('.st')?.querySelector<HTMLElement>(to);
  if (!el) return;
  const box = scrollerOf(el);
  // Not `scrollTo`: the page's ScrollView puts its own on the node, which knows no `top`.
  box.scroll({ top: box.scrollTop + el.getBoundingClientRect().top - box.getBoundingClientRect().top + screens * box.clientHeight, behavior: calm() ? 'auto' : 'smooth' });
}
