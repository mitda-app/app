import { useConvex, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useState } from 'react';
import { View, type ViewStyle } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { exportTable, toCsv, toHtml, type ExportLabels } from '@convex/lib/recapCsv';
import { Card } from '@/components/card';
import { ChoiceChips, ListRow, Section } from '@/components/form';
import { Appear, Swap } from '@/components/motion';
import { Illustration } from '@/components/screen-state';
import { StatTile, StatTiles } from '@/components/stat-tile';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { Button } from '@/components/button';
import { brandSurface, colors, radius, recap as size, space } from '@/constants/theme';
import { i18n, t } from '@/i18n';
import { DEFAULT_CITY_NAME } from '@/utils/entry';
import { formatCents, monthNames, weekdayName } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { printHtml } from '@/utils/print';
import { saveFile } from '@/utils/save-file';

import { Block } from './page';

export type RecapData = NonNullable<FunctionReturnType<typeof api.recap.forOrganizer>>;

// shortcut: dots for the first groups only, so a busy month mounts a bounded number of views; the numbers above stay exact.
const MAX_DOT_GROUPS = 120;
const n = (v: number) => v.toLocaleString(i18n.locale);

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
        {/* The way to the file (`MonthFile` on the redemptions page), once this month or the last has groups to report. */}
        {month || data.prev > 0 ? <ListRow icon="file" title={t('manage.sign.export.row')} subtitle={t('manage.sign.export.rowHint')} onPress={go('redemptions')} /> : null}
      </Section>
    </Block>
  );
}

// shortcut: the last twelve months with groups; older ones need a month picker of their own once a venue asks.
const MAX_MONTHS = 12;
const monthLabel = (month: string) => `${monthNames[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;
/** The file's words in the reader's language: German column names for German accounts, English for English. */
const fileLabels = (): ExportLabels => ({
  ...(['title', 'place', 'month', 'groups', 'people', 'weeknights', 'trials', 'struck', 'yes'] as const).reduce((all, key) => ({ ...all, [key]: t(`manage.sign.export.file.${key}`) }), {} as Pick<ExportLabels, 'title' | 'place' | 'month' | 'groups' | 'people' | 'weeknights' | 'trials' | 'struck' | 'yes'>),
  columns: (['date', 'time', 'night', 'site', 'deal', 'tier', 'groupSize', 'perk', 'trial', 'struck'] as const).reduce((all, key) => ({ ...all, [key]: t(`manage.sign.export.file.columns.${key}`) }), {} as ExportLabels['columns']),
  deletedDeal: t('manage.shell.redemptions.deletedDeal'),
  monthName: monthLabel,
  weekday: (isoDay) => weekdayName(isoDay),
  german: i18n.locale.startsWith('de'),
});

/**
 * "Monat als Datei" on the redemptions page (docs/tech/MANAGE.md "The month as a file"): a month with groups as a CSV
 * (the share sheet on a phone, a download on the web) and, on the web, as a page for the print dialog, which saves a PDF.
 * One row per activated group, nothing about a guest. Nothing shows until a month has groups.
 */
export function MonthFile({ org }: { org: string }) {
  const convex = useConvex();
  const toast = useToast();
  const months = useQuery(api.recap.months, { organizerId: org as Id<'organizers'> })?.slice(0, MAX_MONTHS);
  const [picked, setPicked] = useState<string>();
  if (!months || months.length === 0) return null;
  const month = months.find((m) => m.month === picked) ?? months[0];
  // Asked when the file is wanted, so the page holds no second copy of a month it only lists.
  const failed = () => {
    haptic.error();
    toast.show(t('manage.sign.export.failed'));
  };
  const make = (hand: (table: ReturnType<typeof exportTable>) => Promise<void>) => async () => {
    try {
      const data = await convex.query(api.recap.exportMonth, { organizerId: org as Id<'organizers'>, month: month.month });
      if (!data) return failed();
      await hand(exportTable(data, fileLabels()));
    } catch {
      failed();
    }
  };
  const subtitle = t('manage.sign.export.month', { month: monthLabel(month.month), groups: t('manage.sign.export.groups', { count: month.groups }) }) + ` · ${t(`manage.sign.export.${month.final ? 'final' : 'running'}`)}`;
  return (
    // Arrives with its own query, at the foot of the page: it fades in and pushes nothing.
    <Appear>
      <Block title={t('manage.sign.export.title')} hint={t('manage.sign.export.hint')}>
        {months.length > 1 ? (
          <Section>
            <ChoiceChips single options={months.map((m) => ({ value: m.month, label: monthLabel(m.month) }))} value={[month.month]} onChange={([next]) => (next ? setPicked(next) : undefined)} />
          </Section>
        ) : null}
        <Section>
          <ListRow icon="file" title={t('manage.sign.export.csv')} subtitle={`${subtitle} · ${t('manage.sign.export.csvHint')}`} onPress={make((table) => saveFile(t('manage.sign.export.fileName', { month: month.month }), toCsv(table), 'csv'))} />
          {/* The browser's print dialog saves a PDF; a phone's share sheet has no such page. */}
          {process.env.EXPO_OS === 'web' ? <ListRow icon="print" title={t('manage.sign.export.print')} subtitle={subtitle} onPress={make((table) => printHtml(toHtml(table)))} /> : null}
        </Section>
      </Block>
    </Appear>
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
                {weekdayName(i + 1)}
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
