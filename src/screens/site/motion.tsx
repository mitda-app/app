// The public site's motion (docs/design/MOTION.md "The public site"): one stylesheet, hooked onto nodes by a data
// attribute. CSS, not Reanimated, so the server's HTML already plays it before the JS arrives, scroll-linked reveals run
// off the main thread, and Reduce Motion is one media query. Native ignores the attributes: the pages stand still there.
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { categoryIcons } from '@/components/media';
import { ThemedText } from '@/components/themed-text';
import { brandBodyBold, brandSurface, categoryColor, categoryColors, colors, radius, site, siteMotion as sm, sitePhase, sitePoster, siteShell as sh, space, stickerTilt } from '@/constants/theme';
import { t } from '@/i18n';
import type { Category } from '@/screens/feed/filters';
import type { FeedItem } from '@/screens/feed/event-card';
import { formatTime } from '@/utils/format';

const web = process.env.EXPO_OS === 'web';

/**
 * Hooks a node into a stylesheet by a `data-m` attribute (web only; native ignores it). A feature's own names carry its
 * prefix (`board-row`) and its own stylesheet (`Css`). The shared ones: `in` arrives on load (`d` = its place in the hero's order), `stamp` is the hero's
 * "Doch.", `reveal` rises in as it scrolls into view (`d` = its place in a row), `lift` rises under the pointer,
 * `float` bobs, `pulse` rings, `wave` waves as it scrolls into view. `day` / `night` wrap the two versions of a thing
 * that cannot take a CSS variable (a picture): only the one of the current phase is shown. The shell's own: `fade`
 * (like `reveal`, without the travel: quiet text), `land` (an answer coming down onto its line), `link` with `chev`
 * and `bar` (a link's chevron and underline under the pointer), `hand` (the closing hand leaning), `site` (the page).
 * Parallax: `para` drifts against its block while it crosses the window (`d` = depth, negative = behind), `sink` does the
 * same over the first `sinkOver` px of the page, for the hero (it is already in the window when the page opens).
 */
export const m = (name: string, d = 0) => (web ? ({ dataSet: { m: name, d } } as object) : null);

/** A feature's own stylesheet, next to its markup (web only). The same text on server and client, so hydration keeps it. */
export function Css({ css }: { css: string }) {
  return web ? <style dangerouslySetInnerHTML={{ __html: css }} /> : null;
}

// The poster's phase by the clock in Chemnitz (theme `sitePhase`), set on <html> before the first paint so nothing
// flashes and the server's HTML needs no clock. `?phase=day|dusk|night` pins it (screenshots). It is also
// shipped as text.
function setPhase(day: number, dusk: number, night: number) {
  try {
    const pinned = new URLSearchParams(location.search).get('phase');
    const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: 'numeric', hourCycle: 'h23' }).format(new Date()));
    document.documentElement.dataset.phase = pinned || (h >= night || h < day ? 'night' : h >= dusk ? 'dusk' : 'day');
  } catch {}
}
const phaseArgs = [sitePhase.day, sitePhase.dusk, sitePhase.night] as const;
const vars = (p: (typeof sitePoster)[keyof typeof sitePoster]) => `--site-bg:${p.bg};--site-glow:${p.glow};--site-fg:${p.fg};--site-muted:${p.muted};--site-fill:${p.fill};--site-card:${p.card}`;

const steps = [0, 1, 2, 3, 4, 5, 6, 7];
// Parallax depths (`para`, `sink`): `d` × `sm.depth` px, negative for what moves against the scroll.
const depths = [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6];
// Where on its way into the window a block's reveal runs: in px, so it is as short in a tall window as in a small one.
// The share of the way comes first, for a browser that takes no lengths there (it drops the second line).
const range = (from: number, to: number, fromPx: number, toPx: number) => `animation-range:cover ${from}% cover ${to}%;animation-range:cover ${fromPx}px cover ${toPx}px`;
// Twice the setup's tilt: on the big hero they need to look thrown, not placed.
const tiltOf = (i: number) => `${parseFloat(stickerTilt[i % stickerTilt.length]) * 2}deg`;
const CSS = `
:root{${vars(sitePoster.day)}}
:root[data-phase=dusk]{${vars(sitePoster.dusk)}}
:root[data-phase=night]{${vars(sitePoster.night)}}
[data-m=night]{display:none!important}
:root[data-phase=night] [data-m=day]{display:none!important}
:root[data-phase=night] [data-m=night]{display:flex!important}
@keyframes mitda-rise{from{opacity:0;transform:translateY(${sm.rise}px)}}
@keyframes mitda-stamp{0%{opacity:0;transform:translateY(.12em) rotate(-4deg) scale(.9)}55%{opacity:1;transform:rotate(.8deg) scale(1.012)}100%{transform:none}}
@keyframes mitda-pop{from{opacity:0;transform:scale(.4)}}
@keyframes mitda-float{from{transform:translateY(-${sm.bob}px) rotate(var(--tilt))}to{transform:translateY(${sm.bob}px) rotate(calc(var(--tilt) + 4deg))}}
@keyframes mitda-pulse{from{transform:scale(1);opacity:.7}to{transform:scale(3);opacity:0}}
@keyframes mitda-wave{0%{transform:rotate(0)}20%{transform:rotate(-16deg)}40%{transform:rotate(14deg)}60%{transform:rotate(-10deg)}80%{transform:rotate(6deg)}100%{transform:rotate(0)}}
[data-m=in]{animation:mitda-rise ${sm.enter}ms ${sm.out} both}
[data-m=stamp]{display:inline-block;transform-origin:20% 80%;animation:mitda-stamp ${sm.enter * 1.3}ms ${sm.out} ${sm.beat * 2}ms both}
${steps.map((d) => `[data-m=in][data-d="${d}"]{animation-delay:${sm.beat * d}ms}`).join('')}
[data-m=float]{animation:mitda-pop ${sm.enter}ms ${sm.pop} both}
[data-m=float]>*{animation:mitda-float ${sm.float}ms ease-in-out infinite alternate}
${steps.map((d) => `[data-m=float][data-d="${d}"]{animation-delay:${sm.beat * (d + 4)}ms}[data-m=float][data-d="${d}"]>*{--tilt:${tiltOf(d)};animation-duration:${sm.float + d * 230}ms;animation-delay:-${d * 410}ms}`).join('')}
[data-m=pulse]{animation:mitda-pulse 1.8s ${sm.out} infinite}
[data-m=wave]{transform-origin:50% 90%}
@keyframes mitda-reveal{from{opacity:0;transform:translateY(${sh.reveal.rise}px)}}
@keyframes mitda-fade{from{opacity:0}}
@keyframes mitda-para{from{transform:translateY(calc(var(--depth) * 1px))}to{transform:translateY(calc(var(--depth) * -1px))}}
@keyframes mitda-sink{to{transform:translateY(calc(var(--depth) * 1px))}}
${depths.map((d) => `[data-m=para][data-d="${d}"],[data-m=sink][data-d="${d}"]{--depth:${d * sm.depth}}`).join('')}
@keyframes mitda-land{from{opacity:0;transform:translateY(${sh.land.drop}em) rotate(${sh.land.tilt}deg) scale(${sh.land.from})}}
[data-t=balance]{text-wrap:balance}
[data-t=pretty]{text-wrap:pretty}
[data-m=land]{transform-origin:0 100%}
[data-m=hand]{transform-origin:50% 90%;transition:transform ${sh.hand.ms}ms ${sm.out}}
[data-m=chev]{transition:transform ${sh.link.ms}ms ${sm.out}}
[data-m=bar]{transition:opacity ${sh.link.ms}ms ease}
[data-m=site] :focus-visible{outline:${sh.ring.width}px solid ${String(colors.label)};outline-offset:${sh.ring.offset}px}
[data-m=site] [data-tone=poster] :focus-visible{outline-color:var(--site-fg)}
[data-m=site] [data-tone=ink] :focus-visible{outline-color:${brandSurface.onInk}}
@media (hover:hover) and (pointer:fine){[data-m=lift]{transition:transform 300ms ${sm.pop}}[data-m=lift]:hover{transform:translateY(-${sm.lift}px) rotate(-1deg)}[data-m=wave]:hover{animation:mitda-wave 900ms ease-in-out}[data-m=link]:hover [data-m=chev]{transform:translateX(${sh.link.nudge}px)}[data-m=link]:hover [data-m=bar]:not([data-d="1"]){opacity:${sh.link.hover}}}
@supports (animation-timeline:view()){
[data-m=reveal]{animation:mitda-reveal linear both;animation-timeline:view();${range(0, sh.reveal.to, 0, sh.reveal.span)}}
${steps.map((d) => `[data-m=reveal][data-d="${d}"]{${range(d * sh.reveal.step, sh.reveal.to + d * sh.reveal.step, d * sh.reveal.gap, sh.reveal.span + d * sh.reveal.gap)}}`).join('')}
[data-m=fade]{animation:mitda-fade linear both;animation-timeline:view();${range(0, sh.reveal.to, 0, sh.reveal.span)}}
[data-m=land]{animation:mitda-land ${sm.out} both;animation-timeline:view();${range(0, sh.land.to, 0, sh.land.span)}}
[data-m=wave]{animation:mitda-wave linear both;animation-timeline:view();animation-range:entry 40% cover 60%}
[data-m=para]{animation:mitda-para linear both;animation-timeline:view();animation-range:cover 0% cover 100%}
}
@supports (animation-timeline:scroll()){[data-m=sink]{animation:mitda-sink linear both;animation-timeline:scroll(nearest);animation-range:0px ${sm.sinkOver}px}}
@media (prefers-reduced-motion:reduce){[data-m],[data-m]>*{animation:none!important;transition:none!important}}
`;

/** The stylesheet, once per page (web only). The same text on server and client, so hydration keeps it. */
export function SiteMotion() {
  // The script runs from the server's HTML; arriving from inside the app (no document load) the effect sets it.
  useEffect(() => {
    if (web) setPhase(...phaseArgs);
  }, []);
  if (!web) return null;
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {/* It only ever runs from the server's HTML. In the browser React would warn about a script it will not run, so there it is plain text. */}
      <script suppressHydrationWarning type={typeof window === 'undefined' ? undefined : 'text/plain'} dangerouslySetInnerHTML={{ __html: `(${setPhase.toString()})(${phaseArgs.join(',')})` }} />
    </>
  );
}

// What goes on in this city, as the setup's interest stickers. No bars or clubs: the start page is public to every age (SITE.md).
const STICKERS: Category[] = ['music', 'quiz', 'party', 'culture', 'market', 'sport', 'games', 'cafe'];

/** The hero's stickers: they pop in one after another, then bob on their own beat. Decorative (the copy says it). */
export function Stickers() {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignContent: 'center',
        gap: space.md,
        flexGrow: 1,
        flexShrink: 1,
        flexBasis: site.column,
      }}>
      {STICKERS.map((c, i) => (
        <View key={c} {...m('float', i)}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.sm,
              paddingVertical: space.sm,
              paddingHorizontal: space.lg,
              borderRadius: radius.full,
              backgroundColor: categoryColor([c]).soft,
              // The ink edge keeps it a shape on flamingo (every `soft` is ~1:1 against it), as on the setup poster.
              borderWidth: 2,
              borderColor: categoryColors.on,
              transform: [{ rotate: tiltOf(i) }],
            }}>
            <Icon name={categoryIcons[c]} size="inline" color={categoryColors.on} />
            <ThemedText variant="headline" style={{ color: categoryColors.on }}>
              {t(`category.${c}`)}
            </ThemedText>
          </View>
        </View>
      ))}
    </View>
  );
}

/** A dot that rings outward: the list next to it is live. */
export function LiveDot({ color }: { color: string }) {
  const size = space.md;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{ width: size, height: size }}>
      <View
        {...m('pulse')}
        style={{
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: radius.full,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius.full,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

/**
 * Tonight's events running by as one line, like a departures board: proof that something is on, the moment the page
 * is there. Decorative: the same events are links in the rail below. Reduce Motion: it stands still (the line is clipped).
 */
export function Ticker({ items, color, muted }: { items: readonly FeedItem[]; color: string; muted: string }) {
  const reduce = useReducedMotion();
  if (!items.length) return null;
  const run = (copy: boolean) => (
    <View key={copy ? 'b' : 'a'} style={{ flexDirection: 'row' }}>
      {items.map((e) => (
        <View
          key={e._id}
          style={{
            flexDirection: 'row',
            alignItems: 'baseline',
            gap: space.sm,
            paddingRight: space.xxl,
          }}>
          <ThemedText variant="headline" style={[brandBodyBold, { color, fontVariant: ['tabular-nums'] }]}>
            {formatTime(e.startsAt)}
          </ThemedText>
          <ThemedText variant="headline" numberOfLines={1} style={[brandBodyBold, { color }]}>
            {e.title}
          </ThemedText>
          {e.place ? (
            <ThemedText variant="headline" numberOfLines={1} style={[brandBodyBold, { color: muted }]}>
              {e.place.name}
            </ThemedText>
          ) : null}
        </View>
      ))}
    </View>
  );
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{ overflow: 'hidden', paddingVertical: space.lg }}>
      <Animated.View
        style={[
          { flexDirection: 'row', alignSelf: 'flex-start' },
          !reduce && {
            animationName: {
              from: { transform: [{ translateX: '0%' }] },
              to: { transform: [{ translateX: '-50%' }] },
            },
            // shortcut: speed by count, not measured width; titles differ in length, so the pace varies a little.
            animationDuration: items.length * sm.ticker,
            animationIterationCount: 'infinite',
            animationTimingFunction: 'linear',
          },
        ]}>
        {run(false)}
        {reduce ? null : run(true)}
      </Animated.View>
    </View>
  );
}
