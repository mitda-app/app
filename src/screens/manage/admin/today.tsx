// /manage/admin "Heute" (docs/tech/ADMIN.md "Rework v5", mock-up docs/design/mockups/admin-rework-4.html): the day in one
// look. Loud on top: what broke. Then what waits, with its pictures; the coming days and what is due; what runs fine is
// one quiet line at the end.
import { useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { startOf } from '@convex/lib/terms';
import { CITY_TZ, DAY, HOUR, localDate, MIN } from '@convex/lib/time';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { cardSurface } from '@/components/card';
import { ListRow, Section, ThumbIcon } from '@/components/form';
import { Icon } from '@/components/icon';
import { Media } from '@/components/media';
import { Appear, Swap } from '@/components/motion';
import { Rail } from '@/components/rail';
import { RollingNumber } from '@/components/rolling-number';
import { BlobPicture } from '@/components/story-card';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { Thumb } from '@/components/thumb';
import { Touchable } from '@/components/touchable';
import { brandSurface, categoryColors, colors, control, iconSize, lightColors, manageLayout, radius, railCard, space, touchTarget, useBrand, type icons } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { countText, formatDateTime, formatDay, formatDayLong, formatTime } from '@/utils/format';

import { Block, Columns, PageSkeleton } from '../page';
import { dollars } from './ai/kit';
import { useInbox, type Entry } from './inbox/decide';
import { isFound, waited } from './inbox/logic';
import { EntryThumb } from './inbox/row';
import { AdminScreen, dots, useDesk } from './panes';
import { useSignals, type Problem } from './signals';

const h = (key: string, options?: Record<string, unknown>) => t(`manage.today.${key}`, options);
const tabular = { fontVariant: ['tabular-nums'] } as const;
const PROBLEMS = 4; // rows on the card; the sidebar and Mehr name the pages of the rest
const PICTURES = 3;
const SHELF = 12;
const COMING = 5;

/** What is broken, on ink with the cheeky friend; or that nothing is, on flamingo with the cheering one. */
function Problems({ problems, waits }: { problems: Problem[]; waits: boolean }) {
  const router = useRouter();
  const bad = problems.length > 0;
  const more = problems.length - PROBLEMS;
  const blob = iconSize.illustration;
  return (
    <OnSoft.Provider value={bad ? 'ink' : true}>
      <View
        style={{ marginTop: space.lg, padding: space.xl, paddingBottom: bad ? space.md : space.xl, gap: space.sm, borderRadius: radius.xxl, borderCurve: 'continuous', backgroundColor: bad ? brandSurface.ink : brandSurface.flamingo }}>
        <View pointerEvents="none" style={{ position: 'absolute', top: -space.xl, right: space.lg }}>
          <BlobPicture name={bad ? 'cheeky' : 'cheering'} size={blob} />
        </View>
        <View style={{ paddingRight: blob, paddingBottom: space.sm, gap: space.xs }}>
          <Swap id={problems.length}>
            <ThemedText variant="displaySmall" accessibilityRole="header" aria-level={2} style={{ color: bad ? brandSurface.onInk : brandSurface.ink }}>
              {h('problems', { count: problems.length })}
            </ThemedText>
          </Swap>
          {bad ? null : <ThemedText style={{ color: brandSurface.ink }}>{h(waits ? 'calm' : 'calmDone')}</ThemedText>}
        </View>
        {problems.slice(0, PROBLEMS).map((p) => (
          <Appear key={p.key}>
            <Touchable
              row
              accessibilityRole="link"
              onPress={() => router.push(p.path as Href)}
              style={{ minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: brandSurface.recapEdge }}>
              {p.image ? <Thumb image={p.image} kind="place" seed={p.key} /> : <ThumbIcon icon={p.icon} light="act" />}
              <View style={{ flex: 1, gap: space.xxs }}>
                <ThemedText variant="headline" style={{ color: brandSurface.onInk }}>
                  {p.title}
                </ThemedText>
                <ThemedText variant="subhead" numberOfLines={2} style={{ color: brandSurface.onInkMuted }}>
                  {p.line}
                </ThemedText>
              </View>
              <Badge label={p.badge} light="act" />
              <Icon name="chevron" size="inline" color={brandSurface.onInk} />
            </Touchable>
          </Appear>
        ))}
        {more > 0 ? (
          <ThemedText variant="subhead" style={{ color: brandSurface.onInkMuted, paddingBottom: space.sm }}>
            {h('more', { count: more })}
          </ThemedText>
        ) : null}
      </View>
    </OnSoft.Provider>
  );
}

type Lane = { key: 'request' | 'review' | 'message' | 'find' | 'report' | 'mail'; count: number; since: number | null; path: string; pictures: ReactNode[] };

/** A few of the waiting things themselves, laid over each other. */
function Pile({ pictures }: { pictures: ReactNode[] }) {
  return (
    <View aria-hidden style={{ flexDirection: 'row' }}>
      {pictures.map((p, i) => (
        <View key={i} style={{ marginLeft: i ? -space.lg : 0, borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: space.xxs, borderColor: colors.surface, backgroundColor: colors.surface }}>
          {p}
        </View>
      ))}
    </View>
  );
}

function sinceOf(at: number | null, now: number) {
  const w = at === null ? null : waited(at, now);
  return !w || w.key === 'now' ? null : { text: h('oldest', { since: h(`since.${w.key}`, { count: w.count }) }), old: w.key === 'days' };
}

/** One surface, a part per lane: its pictures, how many, and since when the oldest waits (yellow from a day on). */
function Waiting({ lanes, now }: { lanes: Lane[]; now: number }) {
  const router = useRouter();
  const wide = useDesk();
  return (
    <View style={[cardSurface, { flexDirection: 'row', flexWrap: 'wrap' }]}>
      {lanes.map((lane) => {
        const since = sinceOf(lane.since, now);
        const name = h(`lane.${lane.key}`);
        return (
          <Touchable
            key={lane.key}
            row
            accessibilityRole="link"
            accessibilityLabel={[`${lane.count} ${name}`, since?.text].filter(Boolean).join(', ')}
            onPress={() => router.push(lane.path as Href)}
            style={{ flexGrow: 1, flexBasis: wide ? manageLayout.end : '45%', gap: space.sm, padding: space.lg }}>
            <Pile pictures={lane.pictures} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm }}>
              <RollingNumber value={lane.count} variant="displayMedium">
                {countText(lane.count)}
              </RollingNumber>
              {since?.old ? <Badge label={since.text} light="wait" /> : null}
            </View>
            <View>
              <ThemedText variant="label">{name}</ThemedText>
              {since && !since.old ? (
                <ThemedText variant="caption" tone="secondaryLabel">
                  {since.text}
                </ThemedText>
              ) : null}
            </View>
          </Touchable>
        );
      })}
    </View>
  );
}

type Day = { date: string; from: number; count: number; thin: boolean };

/** The next seven days as bars, a thin one yellow with its outline. A bar opens its day in Programm. */
function Week({ days }: { days: readonly Day[] }) {
  const router = useRouter();
  const brand = useBrand();
  const max = Math.max(1, ...days.map((d) => d.count));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.xs }}>
      {days.map((d, i) => (
        <Touchable
          key={d.date}
          accessibilityRole="link"
          accessibilityLabel={[formatDayLong(d.from), t('manage.program.live', { count: d.count }), d.thin && t('manage.program.thin')].filter(Boolean).join(', ')}
          onPress={() => router.push(`/manage/admin/program?day=${d.date}` as Href)}
          style={{ flex: 1, alignItems: 'center', gap: space.xs, paddingVertical: space.xs }}>
          <ThemedText variant="label" style={tabular}>
            {d.count}
          </ThemedText>
          <View
            style={{
              width: '72%',
              height: Math.max(space.sm, (d.count / max) * manageLayout.bar.height),
              borderRadius: radius.sm,
              borderCurve: 'continuous',
              borderWidth: d.thin ? space.xxs : 0,
              borderColor: categoryColors.yellow.strong,
              backgroundColor: d.thin ? lightColors.wait : i === 0 ? brand.selected : colors.tertiaryLabel,
            }}
          />
          <ThemedText variant="caption" tone={i === 0 ? 'label' : 'secondaryLabel'} numberOfLines={1}>
            {i === 0 ? h('today') : formatDay(d.from)}
          </ThemedText>
        </Touchable>
      ))}
    </View>
  );
}

type Coming = { key: string; at: number; icon: keyof typeof icons; title: string; path: string };

/** What happens by itself in the next 30 days: drops, announcements, switches, legal texts. */
function useComing(now: number): Coming[] | undefined {
  const { slug } = useCity();
  const drops = useQuery(api.drop.adminList, { citySlug: slug });
  const announcements = useQuery(api.announcements.adminList, {});
  const flags = useQuery(api.flags.list, {});
  // The legal page asks with the same rounded clock.
  const legal = useKept(useQuery(api.legal.adminList, { now: queryClock(now, MIN) }));
  if (!drops || !announcements || !flags || !legal) return undefined;
  const all: Coming[] = [
    ...drops.filter((d) => d.status === 'scheduled').map((d) => ({ key: d._id, at: d.publishAt, icon: 'drop' as const, title: h('drop', { title: d.title }), path: `/manage/admin/drop/${d._id}` })),
    ...announcements
      .filter((a) => a.status !== 'draft')
      .map((a) => {
        const ahead = a.startsAt > now;
        return { key: a._id, at: ahead ? a.startsAt : a.endsAt, icon: 'bell' as const, title: h(ahead ? 'announceStart' : 'announceEnd', { title: a.title }), path: `/manage/admin/announcements/${a._id}` };
      }),
    ...flags.flags.flatMap(({ key, spec, schedules }) => [
      ...schedules.map((s) => ({ key: s.id, at: s.at, icon: 'power' as const, title: h('flagSwitch', { key }), path: '/manage/admin/flags' })),
      ...(spec.expires === 'never' ? [] : [{ key, at: Date.parse(`${spec.expires}T00:00:00Z`), icon: 'power' as const, title: h('flagExpires', { key }), path: '/manage/admin/flags' }]),
    ]),
    ...legal.map((l) => ({ key: l.doc, at: startOf(l.version), icon: 'terms' as const, title: h('legal', { doc: t(`manage.legal.docs.${l.doc}`) }), path: `/manage/admin/legal/${l.doc}` })),
  ];
  return all
    .filter((c) => c.at > now && c.at < now + 30 * DAY)
    .sort((a, b) => a.at - b.at)
    .slice(0, COMING);
}

type Talk = { _id: string; image: string | null; name: string; lastAt: number; organizerId?: string | null };
const oldest = (times: (number | null)[]) => times.reduce((min, x) => (x !== null && (min === null || x < min) ? x : min), null);

/** The lanes with something in them, a person who waits before what we found ourselves. */
function lanesOf(all: Entry[], counts: Record<string, number>, talks: Talk[]): Lane[] {
  const lane = (key: Exclude<Lane['key'], 'message'>, entries: Entry[], count: number): Lane => ({
    key,
    count,
    since: oldest(entries.map((e) => e.waitingSince)),
    path: `/manage/admin/inbox?lane=${key}`,
    pictures: entries.slice(0, PICTURES).map((e) => <EntryThumb key={e.key} entry={e} />),
  });
  const of = (key: string) => all.filter((e) => e.lane === key && !isFound(e));
  const foundEvents = all.filter(isFound);
  // A found place is live already: it is in the Eingang to look at, nobody waits for it.
  const found = [...foundEvents, ...of('find').filter((e) => e.kind !== 'foundPlace')];
  return [
    lane('report', of('report'), counts.report ?? 0),
    lane('request', of('request'), counts.request ?? 0),
    lane('review', of('review'), (counts.review ?? 0) - foundEvents.length),
    {
      key: 'message' as const,
      count: talks.length,
      since: oldest(talks.map((x) => x.lastAt)),
      path: '/manage/admin/talk',
      pictures: talks.slice(0, PICTURES).map((x) => (x.organizerId ? <Thumb key={x._id} image={x.image} kind="place" seed={x.organizerId} /> : <ThumbIcon key={x._id} icon="mail" />)),
    },
    lane('mail', of('mail'), counts.mail ?? 0),
    lane('find', found, found.length),
  ].filter((l) => l.count > 0);
}

export function AdminToday() {
  const router = useRouter();
  const { slug } = useCity();
  const now = useNow();
  const { ready, problems, sources, jobs, ai } = useSignals();
  const { ready: read, inbox, all } = useInbox();
  const talks = useQuery(api.threads.adminList, { filter: 'open' });
  // Noon of today: the argument only changes with the day, and the answer starts at its midnight.
  const [y, m, d] = localDate(now, CITY_TZ).split('-').map(Number);
  const week = useKept(useQuery(api.program.week, { citySlug: slug, from: Date.UTC(y, m - 1, d, 11) }), slug);
  const pulse = useKept(useQuery(api.pulse.adminStats, { now: queryClock(now) }));
  const coming = useComing(now);
  // What began in the last hours still runs; counted from when the page opened, so no card leaves under a finger.
  const [since] = useState(() => Date.now() - 3 * HOUR);

  // The page waits for all of it, so nothing pushes in above what is already read.
  if (!ready || !read || !inbox || !talks || !week || !coming || !pulse || !sources || !jobs || !ai) {
    return (
      <AdminScreen title={h('title')} section="today">
        <PageSkeleton />
      </AdminScreen>
    );
  }
  const lanes = lanesOf(all, inbox.counts, talks);
  const thin = week.days.filter((x) => x.thin).map((x) => formatDay(x.from));
  const tonight = week.days[0].events.filter((e) => e.status === 'published' && !e.suggestion && e.startsAt > since);
  const [today, yesterday] = [pulse.days.at(-1)?.active ?? 0, pulse.days.at(-2)?.active ?? 0];
  const reading = sources.filter((s) => s.active).length - problems.filter((p) => p.page === 'sources').length;
  const running = jobs.filter((j) => !j.broken).length;
  const runs = [
    { path: 'sources', n: String(reading), text: h('runs.sources', { count: reading }) },
    { path: 'jobs', n: String(running), text: h('runs.jobs', { count: running }) },
    ...(ai.on ? [{ path: 'ai', n: dollars(ai.today), text: h('runs.ai', { cap: dollars(ai.cap, true) }) }] : []),
    { path: 'numbers', n: String(today), text: h('runs.people', { count: today, before: yesterday }) },
  ];

  return (
    <AdminScreen title={h('title')} section="today" line={formatDayLong(now)} add={{ label: t('manage.admin.finds.addEvent'), onPress: () => router.push('/manage/admin/event/new' as Href) }}>
      <Problems problems={problems} waits={lanes.length > 0} />

      {lanes.length > 0 ? (
        <Block title={h('waiting')} accessory={<Button label={h('start')} variant="tonal" onPress={() => router.push(lanes[0].path as Href)} />}>
          <Waiting lanes={lanes} now={now} />
        </Block>
      ) : null}

      <Columns
        left={
          <Block title={h('week')} hint={thin.length ? t('manage.more.numbers.thinDays', { count: thin.length, days: thin.join(', ') }) : t('manage.more.numbers.full')}>
            <Week days={week.days} />
          </Block>
        }
        right={
          <Block title={h('next')} hint={coming.length ? undefined : h('nextNone')}>
            {coming.length ? (
              <Section>
                {coming.map((c) => (
                  <ListRow key={c.key} leading={<ThumbIcon icon={c.icon} />} title={c.title} subtitle={formatDateTime(c.at)} href={c.path as Href} />
                ))}
              </Section>
            ) : null}
          </Block>
        }
      />

      {tonight.length > 0 ? (
        <Block title={h('tonight')}>
          <Rail>
            {tonight.slice(0, SHELF).map((e) => (
              <Touchable
                key={e._id}
                accessibilityRole="link"
                accessibilityLabel={`${formatTime(e.startsAt)}, ${e.title}`}
                onPress={() => router.push(`/manage/admin/event/${e._id}` as Href)}
                style={[cardSurface, { width: railCard, overflow: 'hidden' }]}>
                <Media image={e.image} kind="event" seed={e._id} categories={e.categories} />
                <View style={{ padding: space.md, gap: space.xxs }}>
                  <ThemedText variant="caption" tone="secondaryLabel" numberOfLines={1} style={tabular}>
                    {dots(formatTime(e.startsAt), e.placeName)}
                  </ThemedText>
                  <ThemedText variant="label" numberOfLines={2}>
                    {e.title}
                  </ThemedText>
                </View>
              </Touchable>
            ))}
          </Rail>
        </Block>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator }}>
        {runs.map((r) => (
          <Touchable key={r.path} accessibilityRole="link" onPress={() => router.push(`/manage/admin/${r.path}` as Href)} style={{ minHeight: control.sm, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Icon name="checked" size="inline" color={categoryColors.green.strong} />
            <ThemedText variant="subhead" tone="secondaryLabel" style={tabular}>
              <ThemedText variant="label" style={tabular}>
                {r.n}
              </ThemedText>
              {` ${r.text}`}
            </ThemedText>
          </Touchable>
        ))}
      </View>
    </AdminScreen>
  );
}
