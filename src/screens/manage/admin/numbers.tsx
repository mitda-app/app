import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { DAY } from '@convex/lib/time';
import { ListRow, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { StatTile, StatTiles } from '@/components/stat-tile';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, manageLayout, radius, space, touchTarget } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { i18n, t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { formatDay, formatDayMonth } from '@/utils/format';

import { Block, Columns, ListSkeleton, PageSkeleton } from '../page';
import { AdminScreen } from './panes';

type Overview = FunctionReturnType<typeof api.adminContent.overview>;
type Pulse = FunctionReturnType<typeof api.pulse.adminStats>;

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
          <View style={{ width: `${(d.count / max) * 100}%`, height: '100%', borderRadius: radius.xs, backgroundColor: thin ? colors.destructive : colors.label }} />
        </View>
        <ThemedText variant="label" style={[tabular, { minWidth: space.xl, textAlign: 'right' }]}>
          {d.count}
        </ThemedText>
        {/* The slot keeps its width on full days, so the bars of all seven share one scale. */}
        <View style={{ flexBasis: '18%', flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
          {thin ? (
            <>
              <Icon name="warning" size="inline" color={colors.destructive} />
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
function Bars({ title, values, label, height = manageLayout.bar.height }: { title: string; values: number[]; label: (i: number) => string; height?: number }) {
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
              backgroundColor: v ? colors.secondaryLabel : colors.fill,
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
  return (
    <View style={{ padding: space.lg, gap: space.lg }}>
      <Bars
        title={t('manage.admin.pulse.active')}
        values={days.map((d) => d.active)}
        label={(i) => t('manage.admin.pulse.dayActive', { day: dayText(days[i].day), count: days[i].active })}
      />
      <View style={{ gap: space.xs }}>
        <Bars
          title={t('manage.admin.pulse.fresh')}
          values={days.map((d) => d.fresh)}
          height={manageLayout.bar.height / 2}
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

/** A headline number's label with what it is compared to: "Heute aktiv · gestern 12". */
const versus = (label: string, key: 'yesterday' | 'lastWeek' | 'lastMonth', before: number | undefined) =>
  before === undefined ? label : `${label} · ${t(`manage.more.numbers.${key}`, { n: count(before) })}`;

/**
 * /manage/admin/numbers ("Zahlen"): how it is going (four numbers, each beside the span before it), where the programme
 * is thin (the next 7 days, each leading to its day in Programm), how use moves over time, then the long tail in groups.
 */
export function AdminNumbers() {
  const router = useRouter();
  // The people numbers move with the clock ("online" is the last 15 minutes of it), so theirs ticks; the last answer
  // stays up while the next one loads.
  const [clock, setClock] = useState(() => queryClock());
  useEffect(() => {
    const id = setInterval(() => setClock(queryClock()), 60_000);
    return () => clearInterval(id);
  }, []);
  const fresh = useQuery(api.pulse.adminStats, { now: clock });
  // The same rounded clock: they move on with it, and the last answer stays up while the next one loads.
  const overview = useKept(useQuery(api.adminContent.overview, { now: clock }));
  const stats = useKept(useQuery(api.redemptions.adminStats, { now: clock }));
  const [pulse, setPulse] = useState(fresh);
  if (fresh && fresh !== pulse) setPulse(fresh);
  // Before the first install is counted every people number is 0: one line says so, and the charts of nothing stay away.
  const empty = pulse?.installs === 0 || !pulse?.days.length;
  const today = pulse?.days.at(-1);
  const go = (path: string) => () => router.push(path as Href);

  return (
    <AdminScreen title={t('manage.admin.nav.numbers')} section="numbers" broad>
      {!overview || !pulse ? (
        <PageSkeleton />
      ) : (
        <>
          <Block title={t('manage.more.numbers.people')} hint={empty ? t('manage.admin.pulse.empty') : pulse.truncated ? t('manage.admin.pulse.truncated') : undefined}>
            <StatTiles>
              <StatTile value={pulse.online} label={t('manage.admin.pulse.tile.online')} />
              <StatTile value={today?.active ?? 0} label={versus(t('manage.admin.pulse.tile.today'), 'yesterday', pulse.days.at(-2)?.active)} />
              <StatTile value={pulse.weeks.at(-1)?.active ?? 0} label={versus(t('manage.admin.pulse.tile.week'), 'lastWeek', pulse.weeks.at(-2)?.active)} />
              <StatTile value={pulse.months.at(-1)?.active ?? 0} label={versus(t('manage.admin.pulse.tile.month'), 'lastMonth', pulse.months.at(-2)?.active)} />
            </StatTiles>
          </Block>

          {overview.coverage.map((city) => (
            <Block key={city.cityId} title={overview.coverage.length > 1 ? `${t('manage.more.numbers.programme')}: ${city.cityName}` : t('manage.more.numbers.programme')} hint={thinLine(city.days)}>
              <Section footer={t('manage.more.numbers.programmeHint', { count: THIN })}>
                <Coverage days={city.days} onOpen={(date) => router.push(`/manage/admin/program?day=${date}` as Href)} />
              </Section>
            </Block>
          ))}

          <Columns
            left={
              <>
                {empty ? null : (
                  <Block title={t('manage.admin.pulse.daily')}>
                    <Section footer={t('manage.admin.pulse.dailyHint')}>
                      <Daily days={pulse.days} />
                    </Section>
                  </Block>
                )}

                {empty ? null : (
                  <Block title={t('manage.admin.pulse.back')}>
                    <Section footer={t('manage.admin.pulse.backHint')}>
                      {/* Newest week first: that is the one being watched. */}
                      {pulse.weeks.toReversed().map((week) => (
                        <Week key={week.from} week={week} now={clock} />
                      ))}
                    </Section>
                  </Block>
                )}

                {/* Counted on their own, so they show before the first install is: which way plans go out, and what the page does with them. */}
                <Block title={t('manage.admin.pulse.voting')}>
                  <Section title={t('manage.admin.pulse.shared')}>
                    {pulse.shares.map((s) => (
                      <ListRow key={s.step} title={t(`manage.admin.pulse.share.${s.step}`)} trailing={<Spans week={s.week} month={s.month} />} />
                    ))}
                  </Section>
                  <Section title={t('manage.admin.pulse.funnel')} footer={t('manage.admin.pulse.funnelHint')}>
                    {pulse.funnel.map((step, i) => (
                      <Step key={step.step} step={step} before={pulse.funnel[i - 1]} />
                    ))}
                  </Section>
                </Block>

                <Block title={t('manage.admin.pulse.doing')}>
                  <Section title={t('manage.admin.pulse.made')}>
                    {pulse.actions.map((a) => (
                      <ListRow key={a.key} title={t(`manage.admin.pulse.action.${a.key}`)} trailing={<Spans week={a.week} month={a.month} />} />
                    ))}
                  </Section>
                  <Section title={t('manage.admin.pulse.used')} footer={t('manage.admin.pulse.usedHint')}>
                    {pulse.uses.map((u) => (
                      <ListRow key={u.step} title={t(`manage.admin.pulse.use.${u.step}`)} trailing={<Spans week={u.week} month={u.month} />} />
                    ))}
                  </Section>
                  {/* The sign-in sheet per reason: shown, a way in tapped, an account out of it. Then the first start's poster. */}
                  <Section title={t('manage.admin.pulse.asks')} footer={t('manage.admin.pulse.asksHint')}>
                    {pulse.asks.map((a) => (
                      <ListRow
                        key={a.trigger}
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
              <>
                {empty ? null : (
                  <Block title={t('manage.admin.pulse.where')} hint={t('manage.admin.pulse.whereHint')}>
                    <Section title={t('manage.more.numbers.devices')}>
                      <ListRow title={t('manage.admin.pulse.tile.installs')} trailing={<Count value={pulse.installs} />} />
                      <ListRow title={t('manage.admin.pulse.tile.account')} trailing={<Count value={today?.account ?? 0} />} />
                      <ListRow title={t('manage.admin.pulse.tile.guest')} trailing={<Count value={today ? Math.max(0, today.active - today.account) : 0} />} />
                    </Section>
                    <Section title={t('manage.admin.pulse.platforms')}>
                      {(['ios', 'android', 'web'] as const).map((key) => (
                        <ListRow key={key} title={t(`manage.admin.pulse.platform.${key}`)} trailing={<Count value={pulse.platforms[key]} />} />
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
                          <ListRow key={c.slug} title={c.name} trailing={<Count value={c.count} />} />
                        ))}
                      </Section>
                    ) : null}
                  </Block>
                )}

                <Block title={t('manage.admin.numbers')}>
                  <Section>
                    {(['users', 'organizers', 'places', 'publishedEvents', 'activeDeals', 'plans7d'] as const).map((key) => (
                      <ListRow key={key} title={t(`manage.admin.number.${key}`)} trailing={<Count value={overview.numbers[key]} />} />
                    ))}
                  </Section>
                </Block>

                <Block title={t('manage.admin.redemptions')} hint={stats?.truncated ? t('manage.admin.truncated') : undefined}>
                  {stats ? (
                    <Section>
                      <ListRow title={t('manage.admin.red.week')} trailing={<Count value={stats.total.week} />} />
                      <ListRow title={t('manage.admin.red.month')} trailing={<Count value={stats.total.month} />} />
                      <ListRow title={t('manage.admin.red.guestsMonth')} trailing={<Count value={stats.total.guestsMonth} />} />
                    </Section>
                  ) : (
                    <ListSkeleton rows={3} thumb={false} />
                  )}
                  {stats && stats.organizers.length > 0 ? (
                    <Section title={t('manage.more.numbers.topVenues')}>
                      {stats.organizers.slice(0, 5).map((o) => (
                        <ListRow
                          key={o.organizerId ?? 'none'}
                          title={o.name ?? t('manage.admin.noVenue')}
                          trailing={<Spans week={o.week} month={o.month} />}
                          onPress={o.organizerId ? go(`/manage/admin/organizer/${o.organizerId}`) : undefined}
                        />
                      ))}
                    </Section>
                  ) : null}
                </Block>
              </>
            }
          />
        </>
      )}
    </AdminScreen>
  );
}
