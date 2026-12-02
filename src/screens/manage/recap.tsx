import type { FunctionReturnType } from 'convex/server';
import { View, type ViewStyle } from 'react-native';

import { api } from '@convex/_generated/api';
import { Card } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { Swap } from '@/components/motion';
import { Illustration } from '@/components/screen-state';
import { StatTile, StatTiles } from '@/components/stat-tile';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/button';
import { brandSurface, colors, radius, recap as size, space } from '@/constants/theme';
import { i18n, t } from '@/i18n';
import { DEFAULT_CITY_NAME } from '@/utils/entry';
import { formatCents, monthNames, weekdayName } from '@/utils/format';

import { Block } from './page';

export type RecapData = NonNullable<FunctionReturnType<typeof api.recap.forOrganizer>>;

// shortcut: dots for the first groups only, so a busy month mounts a bounded number of views; the numbers above stay exact.
const MAX_DOT_GROUPS = 120;
const n = (v: number) => v.toLocaleString(i18n.locale);
/** "Mo." → "Mo": a bar's label. */
const dayLabel = (i: number) => weekdayName(i + 1).replace(/\.$/, '');

/**
 * "Dein Monat" on Mein Place "Heute" (docs/design/mockups/free-to-paid.html, section 1; docs/tech/MANAGE.md "Free now,
 * paid later"): the month's groups as a plum card, or, before the first one, the set table with the city's demand.
 * Then the way to "Was kostet mitda?". Asked with the page (home.tsx), so it never arrives late.
 */
export function Recap({ data, noDeal, go }: { data: RecapData; noDeal: boolean; go: (path: string) => () => void }) {
  const month = data.groups > 0;
  return (
    <Block title={t('manage.costs.recap.title')}>
      {/* The first group of the month turns the set table into the plum card. */}
      <Swap id={month ? 'month' : 'first'}>{month ? <MonthCard data={data} /> : <FirstMonth data={data} noDeal={noDeal} onDeal={go('deal/new')} />}</Swap>
      <Section>
        <ListRow icon="costs" title={t('manage.costs.recap.row')} subtitle={t(month ? 'manage.costs.recap.rowHint' : 'manage.costs.recap.rowHintEmpty')} onPress={go('costs')} />
      </Section>
    </Block>
  );
}

/** The plum card: the groups, the people as dots, the weekdays as bars, and what it cost (nothing). */
function MonthCard({ data }: { data: RecapData }) {
  const m = Number(data.month.slice(5)) - 1;
  const max = Math.max(...data.byWeekday, 1);
  const on = { color: brandSurface.onRecap };
  const card = {
    borderRadius: radius.xxl,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: brandSurface.recap,
    // RN draws CSS gradients natively since 0.80; the type still lacks them.
    backgroundImage: brandSurface.recapGradient,
  } as ViewStyle;
  return (
    <View style={card}>
      <View style={{ padding: space.lg, gap: space.md }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
          <ThemedText variant="label" style={on}>
            {t('manage.costs.recap.eyebrow', { month: monthNames[m] })}
          </ThemedText>
          {data.founding ? (
            // The founding seal: a numbered status the venue owns, every month.
            <View
              accessible
              accessibilityLabel={t('manage.costs.recap.foundingLabel', { n: data.founding.number })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingVertical: space.xxs, paddingLeft: space.xxs, paddingRight: space.sm, borderRadius: radius.full, borderWidth: 1, borderColor: brandSurface.recapEdge }}>
              <View style={{ width: size.seal, height: size.seal, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: brandSurface.flamingo }}>
                <ThemedText variant="captionStrong" maxFontSizeMultiplier={1.2} style={{ color: brandSurface.ink, fontVariant: ['tabular-nums'] }}>
                  {String(data.founding.number).padStart(2, '0')}
                </ThemedText>
              </View>
              <ThemedText variant="captionStrong" style={on}>
                {t('manage.costs.recap.founding')}
              </ThemedText>
            </View>
          ) : null}
        </View>
        <View style={{ gap: space.xs }}>
          <ThemedText variant="poster" style={[on, { fontVariant: ['tabular-nums'] }]}>
            {n(data.groups)}{' '}
            <ThemedText variant="displaySmall" style={on}>
              {t('manage.costs.recap.groups', { count: data.groups })}
            </ThemedText>
          </ThemedText>
          <ThemedText variant="body" style={on}>
            {t('manage.costs.recap.people', { count: data.people, n: n(data.people) })}
          </ThemedText>
        </View>
        {/* Momentum only when it went up: a dip shows nothing, never a red number. */}
        {data.groups > data.prev ? (
          <View style={{ alignSelf: 'flex-start', paddingVertical: space.xs, paddingHorizontal: space.md, borderRadius: radius.full, borderWidth: 1, borderColor: brandSurface.recapEdge }}>
            <ThemedText variant="captionStrong" style={on}>
              {t('manage.costs.recap.up', { count: data.groups - data.prev, month: monthNames[(m + 11) % 12] })}
            </ThemedText>
          </View>
        ) : null}
        {/* One dot per guest, side by side per group: tables you can see. The line above says it in words.
            All one colour: the data has no weekday per group (the bars below carry the split). */}
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {data.sizes.slice(0, MAX_DOT_GROUPS).map((people, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: size.dotGap }}>
              {Array.from({ length: people }, (_, j) => (
                <View key={j} style={{ width: size.dot, height: size.dot, borderRadius: radius.full, backgroundColor: brandSurface.flamingo }} />
              ))}
            </View>
          ))}
        </View>
        {/* Mon–Thu bright: the nights deals are for. Fri–Sun dim. */}
        <View
          accessible
          accessibilityLabel={t('manage.costs.recap.week', { days: data.byWeekday.map((v, i) => `${weekdayName(i + 1, 'long')} ${v}`).join(', ') })}
          style={{ gap: space.xs }}>
          <View style={{ height: size.chart, flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
            {data.byWeekday.map((v, i) => (
              <View
                key={i}
                style={{
                  flex: 1,
                  height: `${(v / max) * 100}%`,
                  borderTopLeftRadius: radius.sm,
                  borderTopRightRadius: radius.sm,
                  borderBottomLeftRadius: radius.xs,
                  borderBottomRightRadius: radius.xs,
                  backgroundColor: i < 4 ? brandSurface.flamingo : brandSurface.recapDim,
                }}
              />
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {data.byWeekday.map((_, i) => (
              <ThemedText key={i} variant="captionStrong" style={[on, { flex: 1, textAlign: 'center' }]}>
                {dayLabel(i)}
              </ThemedText>
            ))}
          </View>
        </View>
        <ThemedText variant="subhead" style={{ color: brandSurface.onRecapMuted }}>
          {t('manage.costs.recap.note', { count: data.weeknights, n: n(data.weeknights) })}
        </ThemedText>
      </View>
      {/* What it cost, right under what it brought. */}
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm, padding: space.lg, backgroundColor: brandSurface.recapFoot, borderTopWidth: 1, borderTopColor: brandSurface.recapEdge }}>
        <ThemedText variant="displaySmall" style={[on, { fontVariant: ['tabular-nums'] }]}>
          {formatCents(0)}
        </ThemedText>
        <ThemedText variant="caption" style={on}>
          {t('manage.costs.recap.cost')}
        </ThemedText>
      </View>
    </View>
  );
}

/** Before the first group: no sad zero. The set table, the city's planning when it is big enough, and the one next step. */
function FirstMonth({ data, noDeal, onDeal }: { data: RecapData; noDeal: boolean; onDeal: () => void }) {
  return (
    <Card style={{ backgroundColor: colors.groupedBackground }}>
      <View style={{ alignItems: 'center' }}>
        <Illustration name="round-table" />
      </View>
      <View style={{ gap: space.xs }}>
        <ThemedText variant="displaySmall">{t('manage.costs.recap.emptyTitle')}</ThemedText>
        <ThemedText variant="subhead" tone="secondaryLabel">
          {t('manage.costs.recap.emptyBody')}
        </ThemedText>
      </View>
      {data.demand ? (
        <StatTiles>
          <StatTile value={data.demand.plans} label={t('manage.costs.recap.plans', { city: DEFAULT_CITY_NAME })} />
          <StatTile value={data.demand.voters} label={t('manage.costs.recap.voters')} />
        </StatTiles>
      ) : null}
      {/* Tonal: "Heute" already has its one filled button (tonight's deal). */}
      {noDeal ? <Button variant="tonal" icon="add" label={t('manage.costs.recap.firstDeal')} onPress={onDeal} /> : null}
    </Card>
  );
}
