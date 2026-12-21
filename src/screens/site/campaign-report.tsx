// The brand's report of its campaign (docs/tech/CAMPAIGNS.md), opened by a private link, no sign-in: what was given
// out, to how many people, on which nights and where. Only rounds activated in front of staff count; no guest is named.
import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { CampaignLogo } from '@/components/campaign';
import { Block, Card } from '@/components/card';
import { Appear } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { colors, radius, recap, site, space, useBrand } from '@/constants/theme';
import { i18n, t } from '@/i18n';
import { formatDate, weekdayName } from '@/utils/format';

import { Lost } from './lost';
import { Band, SiteNav, SitePage } from './shell';

type Report = NonNullable<FunctionReturnType<typeof api.campaigns.report>>;

const r = (key: string, o?: Record<string, unknown>) => t(`campaign.report.${key}`, o);
const num = new Intl.NumberFormat(i18n.locale);
const tabular = { fontVariant: ['tabular-nums'] } as const;
/** Places listed by name; the rest is one line ("6 weitere"). */
const TOP = 8;

/** The page with its data. */
export function CampaignReport({ token }: { token: string }) {
  return <CampaignReportView report={useQuery(api.campaigns.report, { token })} />;
}

/** The page for given data. `report`: undefined while it loads (the page's frame alone: the answer is fast), null for a dead link. */
export function CampaignReportView({ report }: { report: Report | null | undefined }) {
  if (report === null) return <Lost kind="missing" />;
  return (
    <SitePage top="canvas">
      <Band grow style={{ paddingTop: space.lg, gap: space.xxl, minHeight: site.measure }}>
        <SiteNav />
        {report ? (
          <Appear style={{ gap: space.xxl }}>
            <Head report={report} />
            <View style={{ flexDirection: 'row', gap: space.md }}>
              <Kpi value={report.given} label={r('given')} />
              <Kpi value={report.people} label={r('people')} />
              <Kpi value={report.byPlace.length} label={r('places')} />
            </View>
            <Budget given={report.given} rounds={report.rounds} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xxl }}>
              <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: site.column }}>
                <Block title={r('byWeekday')}>
                  <Weekdays report={report} />
                </Block>
              </View>
              <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: site.column }}>
                <Block title={r('byPlace')}>
                  <Places rows={report.byPlace} />
                </Block>
              </View>
            </View>
            <ThemedText variant="caption" tone="secondaryLabel">
              {r('note')}
            </ThemedText>
          </Appear>
        ) : null}
      </Band>
    </SitePage>
  );
}

function Head({ report }: { report: Report }) {
  const { validFromDate: from, validToDate: to } = report;
  const range = from != null && to != null ? r('range', { from: formatDate(from), to: formatDate(to) }) : null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <CampaignLogo look={report.look} size="lg" />
      <View style={{ flex: 1, gap: space.xxs }}>
        <ThemedText variant="displayMedium" accessibilityRole="header" aria-level={1}>
          {r('title', { brand: report.look.name })}
        </ThemedText>
        <ThemedText variant="subhead" tone="secondaryLabel" style={tabular}>
          {[report.title, range, r('asOf')].filter(Boolean).join(' · ')}
        </ThemedText>
      </View>
    </View>
  );
}

function Kpi({ value, label }: { value: number; label: string }) {
  return (
    <Card style={{ flex: 1, gap: space.xxs }}>
      <ThemedText variant="displayMedium" style={tabular}>
        {num.format(value)}
      </ThemedText>
      <ThemedText variant="subhead" tone="secondaryLabel">
        {label}
      </ThemedText>
    </Card>
  );
}

/** "312 von 500 Runden", and what is left. */
function Budget({ given, rounds }: { given: number; rounds: number }) {
  const brand = useBrand();
  const share = rounds > 0 ? Math.min(1, given / rounds) : 0;
  return (
    <View style={{ gap: space.sm }} accessible accessibilityLabel={`${r('budget', { given: num.format(given), rounds: num.format(rounds) })}, ${r('left', { count: num.format(Math.max(0, rounds - given)) })}`}>
      <View style={{ height: space.md, borderRadius: radius.full, overflow: 'hidden', backgroundColor: colors.fill }}>
        <View style={{ height: '100%', width: `${share * 100}%`, borderRadius: radius.full, backgroundColor: brand.deal }} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: space.md }}>
        <ThemedText variant="label" style={tabular}>
          {r('budget', { given: num.format(given), rounds: num.format(rounds) })}
        </ThemedText>
        <ThemedText variant="subhead" tone="secondaryLabel" style={tabular}>
          {r('left', { count: num.format(Math.max(0, rounds - given)) })}
        </ThemedText>
      </View>
    </View>
  );
}

/** One bar per night of the campaign (every day when it names none), as high as its share of the best night. */
function Weekdays({ report }: { report: Report }) {
  const brand = useBrand();
  const days = report.validWeekdays.length ? [...report.validWeekdays].sort() : [1, 2, 3, 4, 5, 6, 7];
  const top = Math.max(1, ...days.map((d) => report.byWeekday[d - 1]));
  return (
    <Card style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
      {days.map((d) => {
        const n = report.byWeekday[d - 1];
        return (
          <View key={d} accessible accessibilityLabel={`${weekdayName(d, 'long')}: ${num.format(n)}`} style={{ flex: 1, alignItems: 'center', gap: space.xs }}>
            <ThemedText variant="captionStrong" style={tabular}>
              {num.format(n)}
            </ThemedText>
            <View style={{ height: recap.chart, alignSelf: 'stretch', justifyContent: 'flex-end' }}>
              {/* A night without a round keeps a sliver, so the day is still there. */}
              <View style={{ height: Math.max(space.xxs, (n / top) * recap.chart), borderRadius: radius.sm, backgroundColor: n ? brand.deal : colors.fill }} />
            </View>
            <ThemedText variant="caption" tone="secondaryLabel">
              {weekdayName(d)}
            </ThemedText>
          </View>
        );
      })}
    </Card>
  );
}

function Places({ rows }: { rows: Report['byPlace'] }) {
  if (!rows.length)
    return (
      <Card>
        <ThemedText tone="secondaryLabel">{r('noPlaces')}</ThemedText>
      </Card>
    );
  const rest = rows.slice(TOP);
  const shown = [
    ...rows.slice(0, TOP).map((p) => ({ name: p.name ?? r('unnamed'), given: p.given })),
    ...(rest.length ? [{ name: r('more', { count: rest.length }), given: rest.reduce((n, p) => n + p.given, 0) }] : []),
  ];
  return (
    <Card style={{ gap: space.sm }}>
      {shown.map((p, i) => (
        // By position: two Places can share a name.
        <View key={i} style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md }}>
          <ThemedText style={{ flexShrink: 1 }}>{p.name}</ThemedText>
          <ThemedText variant="headline" style={tabular}>
            {num.format(p.given)}
          </ThemedText>
        </View>
      ))}
    </Card>
  );
}
