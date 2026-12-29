// Tonight as the departures board of a station (docs/tech/SITE.md): the start page's proof that the city is alive,
// every row a real event and a link to it. The one move is the split-flap: rows flip in cell by cell, and when there
// are more events than rows the board turns to its next page the same way. CSS on transform and opacity, so it runs
// off the main thread; the layout is flex with one media query, so the server renders what the browser shows.
import { Link } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { CITY_TZ, feedWindow, MIN, NIGHT_CUT_H, wallClock } from '@convex/lib/time';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { brandBody, brandBodyBold, brandSurface, duration, radius, siteBoard as b, siteMotion as sm, siteType, space, touchTarget, type } from '@/constants/theme';
import { t } from '@/i18n';
import type { FeedItem } from '@/screens/feed/event-card';
import { formatDay, formatTime } from '@/utils/format';

import { boardList, countLine, pageCount, pageOf, PER_PAGE, statusOf, WEEK_CAP } from './board-rows';
import { Css, LiveDot, m } from './motion';
import { Band, onInk, Pitch } from './shell';

const web = process.env.EXPO_OS === 'web';
const NBSP = '\u00A0';

const flip = (deg: number) => `transform:perspective(${b.depth}px) rotateX(${deg}deg)`;
const on = '[data-m=board] ';
const row = `${on}[data-m=board-row]`;
// `board-in`: a cell falls into place (the first page waits until the board is on screen). `board-out` / `board-next`:
// the page before turns away and the next one falls in behind it, one rotation. Cells run `d` steps behind the first.
// A cell that has landed has no transform left and the page that turned away is hidden: neither stays a layer.
// A flap is an inline block with its own ellipsis, so a word wider than its column is cut the way the line is.
// The one-line layout is !important: React Native Web writes a node's own styles inline.
const CSS = `
@keyframes board-in{0%{opacity:0;${flip(90)}}1%{opacity:1}70%{${flip(-b.over)};animation-timing-function:${b.settle}}}
@keyframes board-out{99%{opacity:1}100%{opacity:0;${flip(-90)}}}
@keyframes board-fade{from{opacity:0}}
@keyframes board-gone{to{visibility:hidden}}
[data-m=board-old]{animation:board-gone 0s linear ${b.out + b.steps * b.cell}ms forwards}
[data-m=board-fade]{animation:board-fade ${sm.enter}ms ${sm.out} both}
${on}[data-m=board-foot]{transition:opacity ${sm.enter}ms ${sm.out}}
span[data-m=board-in],span[data-m=board-next],span[data-m=board-out]{display:inline-block;max-width:100%;overflow:hidden;text-overflow:ellipsis;vertical-align:top}
[data-m=board-in],[data-m=board-next]{animation:board-in ${b.in}ms ${sm.out} both}
[data-m=board-out]{animation:board-out ${b.out}ms linear both}
${Array.from({ length: b.steps }, (_, d) => `[data-m=board-in][data-d="${d}"],[data-m=board-out][data-d="${d}"]{animation-delay:${d * b.cell}ms}[data-m=board-next][data-d="${d}"]{animation-delay:${b.out + d * b.cell}ms}`).join('')}
[data-m=board][data-on="0"] [data-m=board-in]{animation-play-state:paused}
${row}::before{content:"";position:absolute;inset:0 -${space.md}px;border-radius:${radius.md}px;background:${b.lit};opacity:0;transition:opacity ${duration.small}ms ${sm.out};pointer-events:none}
${row}:focus-visible{outline:none}
${row}:active::before,${row}:focus-visible::before{opacity:1}
${row}:focus-visible::before{box-shadow:inset 0 0 0 ${space.xxs}px ${onInk.fg}}
@media (hover:hover) and (pointer:fine){${row}:hover::before{opacity:1}}
${on}[data-m=board-heads]{display:none!important}
@media (min-width:${b.columns}px){
${on}[data-m=board-heads]{display:flex!important}
${on}[data-m=board-top]{flex-direction:row!important;align-items:baseline!important;justify-content:space-between!important}
${on}[data-m=board-time]{flex-direction:row!important;align-items:baseline!important}
${on}[data-m=board-day]{min-width:${b.dayColumn}px!important}
${on}[data-m=board-main]{flex-direction:row!important;align-items:baseline!important;column-gap:${b.gap}px!important}
${on}[data-m=board-what]{flex:3 1 0%!important;min-width:0!important}
${on}[data-m=board-where]{flex:2 1 0%!important;min-width:0!important}
${on}[data-m=board-status]{width:${b.statusColumn}px!important;flex-shrink:0!important}
}
`;

/** Text as flaps: each part turns on its own, `at` cells into the board's wave. Native has no flap: plain text. */
function flaps(parts: readonly string[], name: string, at: number, between = '') {
  if (!web) return parts.join(between);
  return parts.flatMap((part, i) => [
    i ? between : '',
    // design-ok: one flap of a ThemedText line; it carries the web animation attributes
    <Text key={i} {...m(name, Math.min(at + i, b.steps - 1))}>
      {part}
    </Text>,
  ]);
}

const line = { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: b.line } as const;
const quiet = { color: b.quiet } as const;

/**
 * One row: the time, what, where and a status when one is true. `item` null keeps the row's room while the week loads.
 * `name` is the flap its cells play, `at` its first cell's place in the wave. `still`: the page turning away, no link.
 */
function Row({ item, name, at, now, days, still }: { item: FeedItem | null; name: string; at: number; now: number; days: boolean; still?: boolean }) {
  const time = item ? formatTime(item.startsAt) : NBSP;
  const day = item && days ? formatDay(item.startsAt) : null;
  const what = item ? item.title.split(' ') : [NBSP];
  const where = item?.place ? item.place.name.split(' ') : [NBSP];
  const status = item ? statusOf(item.startsAt, now, item.endsAt) : null;
  const state = status ? (status.running ? t('site.board.running') : t('site.board.soon', { min: status.min })) : null;
  // The time's characters lead, the words follow from left to right, the status lands last.
  const whatAt = at + time.length;
  const whereAt = whatAt + what.length;
  const statusFlap = m(name, Math.min(whereAt + where.length, b.steps - 1));

  const cells = (
    // The link carries the row as one sentence; the flapping pieces are not read one by one.
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={{ flexDirection: 'row', alignItems: 'baseline', paddingVertical: b.pad, minHeight: touchTarget }}>
      <View {...m('board-time')} style={{ width: b.timeColumn }}>
        {day ? (
          <ThemedText {...m('board-day')} variant="caption" style={[brandBodyBold, quiet]}>
            {flaps([day], name, at)}
          </ThemedText>
        ) : null}
        <ThemedText style={[b.time, { color: onInk.fg, fontVariant: ['tabular-nums'] }]}>{flaps([...time], name, at)}</ThemedText>
      </View>
      <View {...m('board-main')} style={{ flex: 1, minWidth: 0 }}>
        <ThemedText {...m('board-what')} numberOfLines={1} style={[brandBodyBold, b.title, { color: onInk.fg }]}>
          {flaps(what, name, whatAt, ' ')}
        </ThemedText>
        <ThemedText {...m('board-where')} numberOfLines={1} style={[brandBody, b.place, quiet]}>
          {flaps(where, name, whereAt, ' ')}
        </ThemedText>
      </View>
      <View {...m('board-status')} style={{ alignItems: 'flex-end' }}>
        {status?.running ? (
          <View {...statusFlap} style={{ marginLeft: space.md, paddingHorizontal: space.sm, paddingVertical: space.xxs, borderRadius: radius.xs, backgroundColor: onInk.fg }}>
            <ThemedText variant="captionStrong" style={[brandBodyBold, { color: brandSurface.ink }]}>
              {state}
            </ThemedText>
          </View>
        ) : state ? (
          // Keyed by its text: the minute that changes flips over, like the board's own.
          <ThemedText key={state} {...statusFlap} variant="label" style={[brandBodyBold, { marginLeft: space.md, color: onInk.fg, fontVariant: ['tabular-nums'] }]}>
            {state}
          </ThemedText>
        ) : null}
      </View>
    </View>
  );

  if (!item || still) return <View style={line}>{cells}</View>;
  return (
    <View role="listitem" style={line}>
      <Link href={{ pathname: '/e/[id]', params: { id: item._id } }} asChild>
        <Touchable row accessibilityRole="link" accessibilityLabel={[day, time, item.title, item.place?.name, state].filter(Boolean).join(', ')} {...m('board-row')}>
          {cells}
        </Touchable>
      </Link>
    </View>
  );
}

const head = [brandBodyBold, quiet, { textTransform: 'uppercase', letterSpacing: b.track }] as const;

/** Tonight as a departures board on ink, full width. Nothing at all when the loaded week is empty; its room is kept while loading. */
export function Board({ week, now }: { week: readonly FeedItem[] | undefined; now: number }) {
  const reduce = useReducedMotion();
  const ref = useRef<ComponentRef<typeof View>>(null);
  // The server cannot know the minute: the clock arrives after mount and then ticks on the minute.
  const [clock, setClock] = useState<number | null>(null);
  const [seen, setSeen] = useState(false);
  const [page, setPage] = useState({ at: 0, from: -1 });

  const list = week ? boardList(week, feedWindow('tonight', now, CITY_TZ)[1]) : null;
  const pages = list ? pageCount(list.items.length) : 0;
  const turns = web && !reduce && pages > 1;
  const empty = !!week && !week.length;

  useEffect(() => {
    let id: ReturnType<typeof setTimeout>;
    const tick = () => {
      const at = Date.now();
      setClock(at);
      id = setTimeout(tick, MIN - (at % MIN));
    };
    tick();
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    const el = ref.current as unknown as HTMLElement | null;
    if (!web || !el) return;
    // The board turns only while someone can follow it: on screen, the tab in front, no pointer or focus on it.
    let shown = false;
    let hover = false;
    let focus = false;
    // "On screen" is the middle half of the window, however tall the board is: a share of the board itself could
    // be more than a short window ever shows, and the rows would wait for ever.
    const io = new IntersectionObserver(
      ([entry]) => {
        shown = entry.isIntersecting;
        if (shown) setSeen(true);
      },
      { rootMargin: '-25% 0px' },
    );
    io.observe(el);
    // Pointer events: a finger leaves when it lifts, where a touch's mouseenter would hold the board until the next tap.
    const set = (e: Event) => {
      if (e.type.startsWith('pointer')) hover = e.type === 'pointerenter';
      else focus = e.type === 'focusin';
    };
    const events = ['pointerenter', 'pointerleave', 'focusin', 'focusout'];
    events.forEach((name) => el.addEventListener(name, set));
    const id = turns
      ? setInterval(() => {
          if (shown && !hover && !focus && !document.hidden) setPage((p) => ({ at: (p.at + 1) % pages, from: p.at }));
        }, b.page)
      : undefined;
    return () => {
      io.disconnect();
      events.forEach((name) => el.removeEventListener(name, set));
      clearInterval(id);
    };
  }, [turns, pages, empty]);

  // An empty board would be the "nix los" the page denies.
  if (empty) return null;

  const at = clock ?? now;
  const count = list && week ? countLine(list.today, week.length) : null;
  const rows = (items: readonly (FeedItem | null)[], name: string, still?: boolean) =>
    items.map((item, i) => <Row key={item?._id ?? i} item={item} name={name} at={i * b.rowCells} now={at} days={!list?.live} still={still} />);

  return (
    <View ref={ref} {...(web ? ({ dataSet: { m: 'board', on: seen ? 1 : 0 } } as object) : null)} style={[line, { backgroundColor: brandSurface.ink }]}>
      <Css css={CSS} />
      <Band tone="ink">
        <View style={{ gap: space.sm }}>
          {/* The clock sits above the headline on a phone and beside it on a desktop. By the window, not by what fits: a wrap would move it when the headline arrives. */}
          <View {...m('board-top')} style={{ flexDirection: 'column-reverse', gap: space.xs }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: siteType.pitch.lineHeight }}>
              {list ? (
                <View {...m('board-fade')} style={{ flexShrink: 1 }}>
                  <Pitch color={onInk.fg}>{list.live ? t(wallClock(now, CITY_TZ).h < NIGHT_CUT_H ? 'feed.hero.lateNight' : 'feed.hero.tonight') : t('site.tonight.week')}</Pitch>
                </View>
              ) : null}
              {list?.live ? <LiveDot color={onInk.fg} /> : null}
            </View>
            {/* No live region: a clock that is read out every minute helps nobody. */}
            <ThemedText variant="label" style={[brandBodyBold, quiet, { fontVariant: ['tabular-nums'] }]}>
              {t('site.board.city')}{' '}
              {clock == null ? <Text style={{ opacity: 0 }}>00:00</Text> : flaps([formatTime(clock)], 'board-in', 0)}
            </ThemedText>
          </View>
          {/* Events listed, never people; the line keeps its room so nothing jumps when it arrives. */}
          <View style={{ minHeight: type.body.lineHeight }}>
            {count && week && list ? (
              <ThemedText {...m('board-fade')} style={[brandBody, { color: onInk.muted }]}>
                {t(!list.live ? 'site.board.count' : count.both ? 'site.hero.countBoth' : 'site.hero.countWeek', { today: list.today, week: count.many ? t('site.hero.many', { count: WEEK_CAP }) : week.length })}
              </ThemedText>
            ) : null}
          </View>
        </View>

        <View>
          {web ? (
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden {...m('board-heads')} style={{ flexDirection: 'row', paddingBottom: space.sm }}>
              <ThemedText variant="caption" style={[head, { width: b.timeColumn }]}>
                {t('site.board.time')}
              </ThemedText>
              <View {...m('board-main')} style={{ flex: 1 }}>
                <ThemedText {...m('board-what')} variant="caption" style={head}>
                  {t('site.board.what')}
                </ThemedText>
                <ThemedText {...m('board-where')} variant="caption" style={head}>
                  {t('site.board.where')}
                </ThemedText>
              </View>
              <View {...m('board-status')} />
            </View>
          ) : null}
          <View style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: b.line }}>
            {list ? (
              <View key={page.at} role="list">
                {rows(pageOf(list.items, page.at), page.from < 0 ? 'board-in' : 'board-next')}
              </View>
            ) : (
              rows(Array.from({ length: PER_PAGE }, () => null), 'board-in')
            )}
            {list && page.from >= 0 ? (
              // The page before, turning away over the next one's room.
              <View key={`out${page.from}`} {...m('board-old')} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
                {rows(pageOf(list.items, page.from), 'board-out', true)}
              </View>
            ) : null}
          </View>
        </View>

        <View
          {...m('board-foot')}
          aria-hidden={!list}
          style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: space.xl, rowGap: space.xs, opacity: list ? 1 : 0, pointerEvents: list ? 'auto' : 'none' }}>
          <ThemedText style={[brandBody, { color: onInk.muted }]}>{t('site.board.real')}</ThemedText>
        </View>
      </Band>
    </View>
  );
}
