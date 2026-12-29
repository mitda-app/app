// "Demnächst" of the "Pläne" tab: everything dated that is not the hero, as one list by day.
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import type { api } from '@convex/_generated/api';
import { Block } from '@/components/card';
import { FoldRow, ListRow, Section, type BadgeSpec } from '@/components/form';
import { Appear, slide } from '@/components/motion';
import { StubTile } from '@/components/stub-tile';
import { categoryColor, space, timelineRow } from '@/constants/theme';
import { useGate } from '@/hooks/use-nudge';
import { t } from '@/i18n';
import { whereLine } from '@/screens/gather/page';
import { roundHref } from '@/utils/entry';
import { formatDay, formatDayOfMonth, formatTime, nightKey } from '@/utils/format';
import { people } from '@/utils/people';

import { fixedPath, type Fixed } from './cards';

// It folds after this many days.
const DAYS_SHOWN = 3;

// In the week the date tile says the day: the row says the time.
export const at = (startsAt: number, placeName: string | null) => [formatTime(startsAt), placeName].filter(Boolean).join(' · ');
/** The one look of a date on the tab: the day's tile in the colour of what happens, as on a place page. */
export const dateTile = (startsAt: number, categories: readonly string[]) => <StubTile caption={formatDay(startsAt)} big={formatDayOfMonth(startsAt)} color={categoryColor(categories).soft} />;

type MyRound = FunctionReturnType<typeof api.rounds.mine>[number];
type Around = NonNullable<FunctionReturnType<typeof api.rounds.around>>;
type OpenRound = Extract<Around, { rounds: unknown }>['rounds'][number];
type CrewPlan = FunctionReturnType<typeof api.crew.upcoming>[number];
type Gathering = FunctionReturnType<typeof api.gatherings.mine>[number];
/** A row: when, its categories (the date tile's colour), what it says and where it goes. */
type Dated = { key: string; startsAt: number; categories: readonly string[]; meta: string; title: string; subtitle?: string; badge?: BadgeSpec; href: Href };

/**
 * The rows, by time: my plans and rounds but the hero (`next`), the rounds that wait for the host, the crew's plans, the
 * Einladungen and the rounds in town with a seat left.
 */
export function weekRows({ fixed, next, waiting, crew, gatherings, rounds }: { fixed: Fixed[]; next: Fixed | null | undefined; waiting: MyRound[]; crew: CrewPlan[]; gatherings: Gathering[]; rounds: OpenRound[] }): Dated[] {
  const mineIds = new Set(fixed.map((x) => x._id));
  return [
    ...fixed
      .filter((x) => x !== next)
      .map((x) => ({
        key: x.key,
        startsAt: x.startsAt,
        categories: x.categories,
        meta: at(x.startsAt, x.placeName),
        title: x.title,
        badge: x.cancelled
          ? { label: t(x.kind === 'place' ? 'planPlace.gone' : 'event.cancelled'), tone: 'muted' as const }
          : x.my
            ? { label: t(x.my === 'host' ? 'social.rounds.yours' : 'social.rounds.inBadge'), tone: 'muted' as const }
            : undefined,
        href: fixedPath(x) as Href,
      })),
    ...waiting.map((r) => ({
      key: r._id,
      startsAt: r.startsAt,
      categories: r.categories,
      meta: at(r.startsAt, r.placeName),
      title: r.title,
      badge: { label: t(r.cancelled ? 'event.cancelled' : 'social.rounds.pending'), tone: 'muted' as const },
      href: roundHref(r._id),
    })),
    // The crew's plans that are not mine already: there my own row says it.
    ...crew
      .filter((p) => !mineIds.has(p.eventId))
      .map((p) => ({
        key: p.eventId,
        startsAt: p.startsAt,
        // Older backends send no categories: the tile takes the brand's pink then.
        categories: p.categories ?? [],
        meta: at(p.startsAt, p.placeName),
        title: p.title,
        subtitle: t('social.crew.going', { who: people(p.names), count: p.names.length }),
        href: `/e/${p.eventId}` as Href,
      })),
    // Einladungen: my own with who is in, a received one with who asks; unanswered, it says so.
    ...gatherings.map((g) => ({
      key: g.token,
      startsAt: g.startsAt,
      categories: [g.category],
      meta: at(g.startsAt, whereLine(g)),
      title: g.title,
      subtitle: g.mine ? (g.people?.yes.length ? t('gather.row.going', { who: people(g.people.yes), count: g.people.yes.length }) : t('gather.row.byYou')) : g.hostName ? t('gather.row.by', { name: g.hostName }) : undefined,
      badge: g.status === 'cancelled' ? { label: t('gather.row.cancelled'), tone: 'muted' as const } : !g.mine && !g.my ? { label: t('gather.row.answer'), tone: 'default' as const } : undefined,
      href: `/g/${g.token}` as Href,
    })),
    ...rounds.map((r) => ({
      key: r._id,
      startsAt: r.startsAt,
      categories: r.categories ?? [],
      meta: at(r.startsAt, r.placeName),
      title: r.title,
      subtitle: [r.people > 1 ? t('social.rounds.title', { name: r.host, count: r.people - 1 }) : r.host, t('social.rounds.spots', { count: r.spotsLeft })].join(' · '),
      badge: r.crew ? { label: t('social.rounds.crewBadge'), tone: 'muted' as const } : undefined,
      href: roundHref(r._id),
    })),
  ].sort((a, b) => a.startsAt - b.startsAt);
}

/** One group per night (a club night after midnight is still that evening). */
function nights(rows: Dated[]) {
  const days: { key: string; items: Dated[] }[] = [];
  for (const d of rows) {
    const k = nightKey(d.startsAt);
    const last = days[days.length - 1];
    if (last?.key === k) last.items.push(d);
    else days.push({ key: k, items: [d] });
  }
  return days;
}

/**
 * The block. `ask`: a guest, or nobody's age yet, only learns that there are rounds: one row that asks first. `crew`: who
 * is out tonight, at its head. `all`: a long week is unfolded.
 */
export function Week({ rows, ask, crew, all, setAll }: { rows: Dated[]; ask: 'guest' | 'noAge' | null; crew: ReactNode; all: boolean; setAll: (all: boolean) => void }) {
  const router = useRouter();
  const gate = useGate();
  const days = nights(rows);
  // Long weeks fold, with the same row that opens them again as a place page's events.
  const long = days.length > DAYS_SHOWN + 1;
  const folded = long && !all;
  const shown = folded ? days.slice(0, DAYS_SHOWN) : days;
  const askLabel = `${t('social.rounds.aroundHas')} ${t('social.rounds.join')}`;
  return (
    <Block title={t('plans.week')}>
      <View style={{ gap: space.sm }}>
        {crew ? <Appear>{crew}</Appear> : null}
        {rows.length > 0 || ask ? (
          <Animated.View layout={slide}>
            <Section tiles>
              {shown.flatMap((d) =>
                d.items.map((x, i) => (
                  <ListRow
                    key={x.key}
                    accessibilityRole="link"
                    // One date tile per night, in the colour of its first event; the others keep its room.
                    leading={i === 0 ? dateTile(x.startsAt, x.categories) : <View style={{ width: timelineRow.thumb }} />}
                    meta={x.meta}
                    title={x.title}
                    subtitle={x.subtitle}
                    badge={x.badge}
                    onPress={() => router.push(x.href)}
                  />
                )),
              )}
              {long ? <FoldRow key="all" icon="calendar" title={folded ? t('plans.weekAll', { count: rows.length }) : t('plans.weekFewer')} open={!folded} onPress={() => setAll(folded)} /> : null}
              {ask === 'guest' ? (
                <ListRow key="openAsk" icon="group" title={t('social.rounds.aroundHas')} accessory="chevron" accessibilityLabel={askLabel} onPress={() => gate('round')} />
              ) : ask ? (
                <ListRow key="openAsk" icon="group" title={t('social.rounds.aroundHas')} subtitle={t('social.rounds.ageHint')} accessory="chevron" accessibilityLabel={askLabel} href={'/age?from=round' as Href} />
              ) : null}
            </Section>
          </Animated.View>
        ) : null}
      </View>
    </Block>
  );
}
