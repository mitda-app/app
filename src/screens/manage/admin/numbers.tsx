import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { addHistory, type History } from '@convex/lib/pulse';
import { DAY, HOUR } from '@convex/lib/time';
import { cardSurface } from '@/components/card';
import { Chip } from '@/components/chip';
import { ListRow, Section, ThumbIcon } from '@/components/form';
import { Icon } from '@/components/icon';
import { Swap } from '@/components/motion';
import { pageContent } from '@/components/page';
import { RollingNumber } from '@/components/rolling-number';
import { ThemedText } from '@/components/themed-text';
import { Thumb } from '@/components/thumb';
import { Touchable } from '@/components/touchable';
import { categoryColors, colors, manageLayout, radius, space, touchTarget, useBrand, type icons } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { i18n, t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { formatDay, formatDayMonth } from '@/utils/format';

import { Block, Columns, ListSkeleton, PageSkeleton } from '../page';
import { MailNumbers } from './mail-numbers';
import { AdminScreen, useDesk } from './panes';

type Overview = FunctionReturnType<typeof api.adminContent.overview>;
type Pulse = FunctionReturnType<typeof api.pulse.adminStats> & History;

const tabular = { fontVariant: ['tabular-nums'] } as const;
// The people numbers are counted in UTC days ("2026-11-12" → "12.11.").
const dayText = (iso: string) => formatDayMonth(Date.parse(iso));
const percent = new Intl.NumberFormat(i18n.locale, { style: 'percent', maximumFractionDigits: 0 });
const count = (n: number) => n.toLocaleString(i18n.locale);

// A day with fewer published events than this reads as an empty feed.
const THIN = 3;

/**
 * The next 7 days as rows: the day, a bar on one shared scale, the count, and "dünn" with a warning mark on a thin day
 * (never colour alone). A row opens that day in Programm, where the gap is filled.
 */
function Coverage({ days, onOpen }: { days: Overview['coverage'][number]['days']; onOpen: (date: string) => void }) {
  const max = Math.max(THIN, ...days.map((d) => d.count));
  return days.map((d) => {
    const thin = d.count < THIN;
    return (
      <Touchable
        key={d.date}
        row
        accessibilityRole="link"
        accessibilityLabel={[formatDay(d.from), t('manage.admin.eventCount', { count: d.count }), thin && t('manage.more.numbers.thin')].filter(Boolean).join(', ')}
        onPress={() => onOpen(d.date)}
        style={{ minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg }}>
        <ThemedText variant="label" numberOfLines={1} style={{ flexBasis: '24%' }}>
          {formatDay(d.from)}
        </ThemedText>
        <View style={{ flex: 1, height: space.sm, borderRadius: radius.xs, backgroundColor: colors.fill, overflow: 'hidden' }}>
          <View style={{ width: `${(d.count / max) * 100}%`, height: '100%', borderRadius: radius.xs, backgroundColor: thin ? categoryColors.yellow.strong : colors.label }} />
        </View>
        <ThemedText variant="label" style={[tabular, { minWidth: space.xl, textAlign: 'right' }]}>
          {d.count}
        </ThemedText>
        {/* The slot keeps its width on full days, so the bars of all seven share one scale. */}
        <View style={{ flexBasis: '18%', flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
          {thin ? (
            <>
              <Icon name="warning" size="inline" color={categoryColors.yellow.strong} />
              <ThemedText variant="caption">{t('manage.more.numbers.thin')}</ThemedText>
            </>
          ) : null}
        </View>
        <Icon name="chevron" size="inline" color={colors.tertiaryLabel} />
      </Touchable>
    );
  });
}

/** What the next 7 days need, in a sentence: the thin days by name, or that none is. */
function thinLine(days: Overview['coverage'][number]['days']) {
  const thin = days.filter((d) => d.count < THIN).map((d) => formatDay(d.from));
  return thin.length === 0 ? t('manage.more.numbers.full') : t('manage.more.numbers.thinDays', { count: thin.length, days: thin.join(', ') });
}

/**
 * A dense bar row (one bar per day, 30 of them): too narrow for a number each, so the peak gives the scale and every
 * bar says its value to screen readers. A day with nothing keeps a stub (lower and paler, never colour alone).
 */
function Bars({ title, values, label, marked, height = manageLayout.bar.height }: { title: string; values: number[]; label: (i: number) => string; /** Bars to set off in ink: Friday and Saturday, when people go out. */ marked?: (i: number) => boolean; height?: number }) {
  const brand = useBrand();
  const max = Math.max(1, ...values);
  return (
    <View style={{ gap: space.xs }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
        <ThemedText variant="caption" tone="secondaryLabel">
          {title}
        </ThemedText>
        <ThemedText variant="caption" tone="secondaryLabel" style={tabular}>
          {t('manage.admin.pulse.peak', { max: count(Math.max(0, ...values)) })}
        </ThemedText>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.xxs, height }}>
        {values.map((v, i) => (
          <View
            key={i}
            accessible
            role="img"
            accessibilityLabel={label(i)}
            style={{
              flex: 1,
              height: v ? Math.max(space.xs, (v / max) * height) : space.xxs,
              borderTopLeftRadius: radius.xs,
              borderTopRightRadius: radius.xs,
              backgroundColor: !v ? colors.fill : marked?.(i) ? brand.selected : colors.tertiaryLabel,
            }}
          />
        ))}
      </View>
    </View>
  );
}

/** Active and new installs per day, one row each over the same days, with a few dates under them. */
function Daily({ days }: { days: Pulse['days'] }) {
  const last = days.length - 1;
  const weekend = (i: number) => [5, 6].includes(new Date(days[i].day).getUTCDay());
  return (
    <View style={[cardSurface, { padding: space.lg, gap: space.lg }]}>
      <Bars
        height={manageLayout.bar.height * 1.5}
        marked={weekend}
        title={t('manage.admin.pulse.active')}
        values={days.map((d) => d.active)}
        label={(i) => t('manage.admin.pulse.dayActive', { day: dayText(days[i].day), count: days[i].active })}
      />
      <View style={{ gap: space.xs }}>
        <Bars
          title={t('manage.admin.pulse.fresh')}
          values={days.map((d) => d.fresh)}
          height={manageLayout.bar.height / 2}
          marked={weekend}
          label={(i) => t('manage.admin.pulse.dayFresh', { day: dayText(days[i].day), count: days[i].fresh })}
        />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {[0, 1, 2, 3].map((k) => (
            <ThemedText key={k} variant="caption" tone="secondaryLabel" style={tabular}>
              {dayText(days[Math.round((last * k) / 3)].day)}
            </ThemedText>
          ))}
        </View>
      </View>
    </View>
  );
}

/** The figures at the end of a row, each over what it is, so the columns line up down the list. One stop for screen readers. */
function Figures({ label, items }: { label: string; items: { value: string; caption: string }[] }) {
  return (
    <View accessible accessibilityLabel={label} style={{ flexDirection: 'row', gap: space.md }}>
      {items.map((item) => (
        <View key={item.caption} style={{ minWidth: touchTarget, alignItems: 'flex-end' }}>
          <ThemedText style={tabular}>{item.value}</ThemedText>
          <ThemedText variant="caption" tone="secondaryLabel">
            {item.caption}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}

/** A row's count over 7 and 30 days. */
function Spans({ week, month }: { week: number; month: number }) {
  return (
    <Figures
      label={t('manage.admin.pulse.figures', { week, month })}
      items={[
        { value: count(week), caption: t('manage.admin.pulse.d7') },
        { value: count(month), caption: t('manage.admin.pulse.d30') },
      ]}
    />
  );
}

/** One step of the vote page's funnel: its count over 7 and 30 days, and how much of the step before it is (30 days). */
function Step({ step, before }: { step: Pulse['funnel'][number]; before: Pulse['funnel'][number] | undefined }) {
  // The first step has nothing before it, and a share of nothing says nothing.
  const share = before?.month ? percent.format(step.month / before.month) : '–';
  return (
    <ListRow
      title={t(`manage.admin.pulse.funnelStep.${step.step}`)}
      trailing={
        <Figures
          label={t('manage.admin.pulse.funnelFigures', { week: step.week, month: step.month, share })}
          items={[
            { value: count(step.week), caption: t('manage.admin.pulse.d7') },
            { value: count(step.month), caption: t('manage.admin.pulse.d30') },
            { value: share, caption: t('manage.admin.pulse.ofBefore') },
          ]}
        />
      }
    />
  );
}

/** A plain count at the end of a row. */
function Count({ value }: { value: number }) {
  return (
    <ThemedText tone="secondaryLabel" style={tabular}>
      {count(value)}
    </ThemedText>
  );
}

/** One week of new installs: how many of them were back after 1, 7 and 28 days. A dash while the week is too young for that. */
function Week({ week, now }: { week: Pulse['weeks'][number]; now: number }) {
  const from = Date.parse(week.from);
  const items = ([1, 7, 28] as const).map((n) => {
    // Until the week's last new install has had its n days: before that the share would only look low.
    const early = from + (7 + n) * DAY > now;
    const share = early || week.fresh === 0 ? null : percent.format(week[`back${n}`] / week.fresh);
    return {
      value: share ?? '–',
      caption: t(`manage.admin.pulse.after.d${n}`),
      said: t(`manage.admin.pulse.afterLabel.d${n}`, { share: share ?? t(early ? 'manage.admin.pulse.tooEarly' : 'manage.admin.pulse.noFresh') }),
    };
  });
  return (
    <ListRow
      title={t('manage.admin.pulse.weekFrom', { day: dayText(week.from) })}
      subtitle={t('manage.admin.pulse.weekLine', { fresh: week.fresh, active: week.active, planners: week.planners })}
      trailing={<Figures label={items.map((item) => item.said).join(', ')} items={items} />}
    />
  );
}

type Tile = { icon: keyof typeof icons; value: number; label: string; before?: number; than?: 'yesterday' | 'lastWeek' | 'lastMonth' };

/** The four numbers that matter on one surface, each with its mark and what it was the span before. */
function Headline({ tiles }: { tiles: readonly Tile[] }) {
  const wide = useDesk();
  return (
    <View style={[cardSurface, { flexDirection: 'row', flexWrap: 'wrap' }]}>
      {tiles.map((x) => (
        <View key={x.label} accessible style={{ flexGrow: 1, flexBasis: wide ? manageLayout.end : '45%', gap: space.xs, padding: space.lg }}>
          <Icon name={x.icon} color={colors.secondaryLabel} />
          <RollingNumber value={x.value} variant="displayMedium">
            {count(x.value)}
          </RollingNumber>
          <ThemedText variant="label">{x.label}</ThemedText>
          {x.than && x.before !== undefined ? (
            <ThemedText variant="caption" tone="secondaryLabel" style={tabular}>
              {t(`manage.more.numbers.${x.than}`, { n: count(x.before) })}
            </ThemedText>
          ) : null}
        </View>
      ))}
    </View>
  );
}

// One question per view, so no number is a screen of scrolling away.
const VIEWS = ['people', 'plans', 'programme', 'deals', 'mails', 'app'] as const;
const TOP = 10;
const NUMBER_ICON = { users: 'person', organizers: 'store', places: 'place', publishedEvents: 'calendar', activeDeals: 'deal', plans7d: 'plans' } as const;
const ACTION_ICON: Partial<Record<string, keyof typeof icons>> = { accounts: 'account', plans: 'plans', votes: 'vote', rounds: 'group', follows: 'following', redemptions: 'deal', visits: 'rate', evenings: 'shuffle', reports: 'flag', push: 'bell', opens: 'eye' };
const USE_ICON: Partial<Record<string, keyof typeof icons>> = { tabFeed: 'explore', tabMap: 'map', tabSearch: 'search', tabPlans: 'plans', tabAccount: 'account', search: 'search', filter: 'filter', mapPin: 'place', shareItem: 'share', calendar: 'calendar', route: 'directions', surprise: 'shuffle', dealOpen: 'deal', shareStory: 'story', storyOpen: 'story', reviewAsk: 'rate', rateRow: 'rate', feedback: 'feedback' };
const ASK_ICON: Partial<Record<string, keyof typeof icons>> = { vote: 'vote', deal: 'deal', plan: 'plans', round: 'group', save: 'saved', follow: 'following', less: 'thumbDown', visit: 'rate', push: 'bell', gather: 'mail' };

/**
 * /manage/admin/numbers ("Zahlen"), one view per question: how many people and do they come back, what they do with
 * plans, how full the programme is, what the deals bring, and how the app itself is used.
 */
export function AdminNumbers() {
  const router = useRouter();
  // The people numbers move with the clock ("online" is the last 15 minutes of it), so theirs ticks; the last answer
  // stays up while the next one loads.
  const clock = queryClock(useNow());
  const [view, setView] = useState<(typeof VIEWS)[number]>('people');
  const live = useKept(useQuery(api.pulse.adminStats, { now: clock }));
  const past = useKept(useQuery(api.pulse.adminPast, { day: Math.floor(clock / DAY) }));
  // Around midnight one of the two is a day ahead for a moment: the last whole answer stays until they are on the same day.
  const pulse = useKept(useMemo((): Pulse | undefined => (live && past && live.days.at(-1)?.day === past.days.at(-1)?.day ? { ...live, ...addHistory(past, live) } : undefined), [live, past]));
  // One view's own numbers each: asked while it is open, and what it had stays for the way back.
  const overview = useKept(useQuery(api.adminContent.overview, view === 'programme' ? { now: queryClock(clock, HOUR) } : 'skip'));
  const stats = useKept(useQuery(api.redemptions.adminStats, view === 'deals' ? { now: clock } : 'skip'));
  const waits = view === 'programme' ? !overview : view !== 'deals' && view !== 'mails' && !pulse;
  // Before the first install is counted every people number is 0: one line says so, and the charts of nothing stay away.
  const empty = pulse?.installs === 0 || !pulse?.days.length;
  const today = pulse?.days.at(-1);
  const go = (path: string) => () => router.push(path as Href);

  const icon = (name: keyof typeof icons) => <ThumbIcon icon={name} />;
  const tiles = pulse
    ? ([
        { icon: 'live', value: pulse.online, label: t('manage.admin.pulse.tile.online') },
        { icon: 'person', value: today?.active ?? 0, label: t('manage.admin.pulse.tile.today'), before: pulse.days.at(-2)?.active, than: 'yesterday' },
        { icon: 'group', value: pulse.weeks.at(-1)?.active ?? 0, label: t('manage.admin.pulse.tile.week'), before: pulse.weeks.at(-2)?.active, than: 'lastWeek' },
        { icon: 'calendar', value: pulse.months.at(-1)?.active ?? 0, label: t('manage.admin.pulse.tile.month'), before: pulse.months.at(-2)?.active, than: 'lastMonth' },
      ] as const)
    : [];

  return (
    <AdminScreen title={t('manage.admin.nav.numbers')} section="numbers">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {VIEWS.map((v) => (
          <Chip key={v} label={t(`manage.more.numbers.view.${v}`)} selected={v === view} onPress={() => setView(v)} />
        ))}
      </View>
      {waits ? (
        <PageSkeleton />
      ) : (
        <Swap id={view} style={{ gap: pageContent.gap }}>
          {view === 'people' && pulse ? (
            <>
              <Block title={t('manage.more.numbers.people')} hint={empty ? t('manage.admin.pulse.empty') : pulse.truncated ? t('manage.admin.pulse.truncated') : undefined}>
                <Headline tiles={tiles} />
              </Block>
              {empty ? null : (
                <>
                  <Block title={t('manage.admin.pulse.daily')} hint={t('manage.admin.pulse.dailyHint')}>
                    <Daily days={pulse.days} />
                  </Block>
                  <Block title={t('manage.admin.pulse.back')} hint={t('manage.admin.pulse.backHint')}>
                    <Section>
                      {/* Newest week first: that is the one being watched. */}
                      {pulse.weeks.toReversed().map((week) => (
                        <Week key={week.from} week={week} now={clock} />
                      ))}
                    </Section>
                  </Block>
                </>
              )}
            </>
          ) : view === 'mails' ? (
            <MailNumbers now={clock} />
          ) : view === 'plans' && pulse ? (
            // Counted on their own, so they show before the first install is: which way plans go out, and what the page does with them.
            <Columns
              left={
                <>
                  <Block title={t('manage.admin.pulse.funnel')} hint={t('manage.admin.pulse.funnelHint')}>
                    <Section>
                      {pulse.funnel.map((step, i) => (
                        <Step key={step.step} step={step} before={pulse.funnel[i - 1]} />
                      ))}
                    </Section>
                  </Block>
                  <Block title={t('manage.admin.pulse.made')}>
                    <Section>
                      {pulse.actions.map((a) => (
                        <ListRow key={a.key} leading={icon(ACTION_ICON[a.key] ?? 'checked')} title={t(`manage.admin.pulse.action.${a.key}`)} trailing={<Spans week={a.week} month={a.month} />} />
                      ))}
                    </Section>
                  </Block>
                </>
              }
              right={
                <Block title={t('manage.admin.pulse.shared')}>
                  <Section>
                    {pulse.shares.map((s) => (
                      <ListRow key={s.step} leading={icon(s.step === 'planImage' ? 'image' : 'link')} title={t(`manage.admin.pulse.share.${s.step}`)} trailing={<Spans week={s.week} month={s.month} />} />
                    ))}
                  </Section>
                </Block>
              }
            />
          ) : view === 'programme' && overview ? (
            <>
              {overview.coverage.map((city) => (
                <Block key={city.cityId} title={overview.coverage.length > 1 ? `${t('manage.more.numbers.programme')}: ${city.cityName}` : t('manage.more.numbers.programme')} hint={thinLine(city.days)}>
                  <Section footer={t('manage.more.numbers.programmeHint', { count: THIN })}>
                    <Coverage days={city.days} onOpen={(date) => router.push(`/manage/admin/program?day=${date}` as Href)} />
                  </Section>
                </Block>
              ))}
              <Block title={t('manage.admin.numbers')}>
                <Section>
                  {(Object.keys(NUMBER_ICON) as (keyof typeof NUMBER_ICON)[]).map((key) => (
                    <ListRow key={key} leading={icon(NUMBER_ICON[key])} title={t(`manage.admin.number.${key}`)} trailing={<Count value={overview.numbers[key]} />} />
                  ))}
                </Section>
              </Block>
            </>
          ) : view === 'deals' ? (
            <Block title={t('manage.admin.redemptions')} hint={stats?.truncated ? t('manage.admin.truncated') : undefined}>
              {stats ? (
                <Section>
                  <ListRow leading={icon('deal')} title={t('manage.admin.red.week')} trailing={<Count value={stats.total.week} />} />
                  <ListRow leading={icon('calendar')} title={t('manage.admin.red.month')} trailing={<Count value={stats.total.month} />} />
                  <ListRow leading={icon('group')} title={t('manage.admin.red.guestsMonth')} trailing={<Count value={stats.total.guestsMonth} />} />
                </Section>
              ) : (
                <ListSkeleton rows={3} />
              )}
              {stats && stats.organizers.length > 0 ? (
                <Section title={t('manage.more.numbers.topVenues')}>
                  {stats.organizers.slice(0, TOP).map((o) => (
                    <ListRow
                      key={o.organizerId ?? 'none'}
                      leading={<Thumb image={null} kind="place" seed={o.organizerId ?? ''} />}
                      title={o.name ?? t('manage.admin.noVenue')}
                      trailing={<Spans week={o.week} month={o.month} />}
                      onPress={o.organizerId ? go(`/manage/admin/organizer/${o.organizerId}`) : undefined}
                    />
                  ))}
                </Section>
              ) : null}
            </Block>
          ) : pulse ? (
            <Columns
              left={
                <>
                  <Block title={t('manage.admin.pulse.used')} hint={t('manage.admin.pulse.usedHint')}>
                    <Section>
                      {pulse.uses.map((u) => (
                        <ListRow key={u.step} leading={icon(USE_ICON[u.step] ?? 'phone')} title={t(`manage.admin.pulse.use.${u.step}`)} trailing={<Spans week={u.week} month={u.month} />} />
                      ))}
                    </Section>
                  </Block>
                  {/* The sign-in sheet per reason: shown, a way in tapped, an account out of it. Then the first start's poster. */}
                  <Block title={t('manage.admin.pulse.asks')} hint={t('manage.admin.pulse.asksHint')}>
                    <Section>
                      {pulse.asks.map((a) => (
                        <ListRow
                          key={a.trigger}
                          leading={icon(ASK_ICON[a.trigger] ?? 'account')}
                          title={t(`manage.admin.pulse.ask.${a.trigger}`)}
                          trailing={
                            <Figures
                              label={t('manage.admin.pulse.askFigures', { shown: a.shown, go: a.go, account: a.account })}
                              items={[
                                { value: count(a.shown), caption: t('manage.admin.pulse.askShown') },
                                { value: count(a.go), caption: t('manage.admin.pulse.askGo') },
                                { value: count(a.account), caption: t('manage.admin.pulse.askAccount') },
                              ]}
                            />
                          }
                        />
                      ))}
                      <ListRow
                        leading={icon('thanks')}
                        title={t('manage.admin.pulse.first')}
                        trailing={
                          <Figures
                            label={t('manage.admin.pulse.firstFigures', { shown: pulse.first.shown, picked: pulse.first.picked })}
                            items={[
                              { value: count(pulse.first.shown), caption: t('manage.admin.pulse.askShown') },
                              { value: count(pulse.first.picked), caption: t('manage.admin.pulse.firstPicked') },
                            ]}
                          />
                        }
                      />
                    </Section>
                  </Block>
                </>
              }
              right={
                empty ? null : (
                  <Block title={t('manage.admin.pulse.where')} hint={t('manage.admin.pulse.whereHint')}>
                    <Section title={t('manage.more.numbers.devices')}>
                      <ListRow leading={icon('phone')} title={t('manage.admin.pulse.tile.installs')} trailing={<Count value={pulse.installs} />} />
                      <ListRow leading={icon('account')} title={t('manage.admin.pulse.tile.account')} trailing={<Count value={today?.account ?? 0} />} />
                      <ListRow leading={icon('person')} title={t('manage.admin.pulse.tile.guest')} trailing={<Count value={today ? Math.max(0, today.active - today.account) : 0} />} />
                    </Section>
                    <Section title={t('manage.admin.pulse.platforms')}>
                      {(['ios', 'android', 'web'] as const).map((key) => (
                        <ListRow key={key} leading={icon(key === 'web' ? 'language' : 'phone')} title={t(`manage.admin.pulse.platform.${key}`)} trailing={<Count value={pulse.platforms[key]} />} />
                      ))}
                    </Section>
                    {pulse.versions.length > 0 ? (
                      <Section title={t('manage.admin.pulse.versions')} footer={t('manage.admin.pulse.versionsHint')}>
                        {pulse.versions.map((v) => (
                          <ListRow key={v.version} title={v.version} trailing={<Count value={v.count} />} />
                        ))}
                      </Section>
                    ) : null}
                    {pulse.cities.length > 1 ? (
                      <Section title={t('manage.admin.pulse.cities')}>
                        {pulse.cities.map((c) => (
                          <ListRow key={c.slug} leading={icon('place')} title={c.name} trailing={<Count value={c.count} />} />
                        ))}
                      </Section>
                    ) : null}
                  </Block>
                )
              }
            />
          ) : null}
        </Swap>
      )}
    </AdminScreen>
  );
}
