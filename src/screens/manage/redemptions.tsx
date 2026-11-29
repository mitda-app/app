import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { TICK_MS, tickSlot } from '@convex/lib/sign';
import { Card } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { Appear, Pop, Swap } from '@/components/motion';
import { RollingNumber } from '@/components/rolling-number';
import { Message } from '@/components/screen-state';
import { StatTile, StatTiles } from '@/components/stat-tile';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { colors, control, radius, signColors, space, stagger } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { i18n, t } from '@/i18n';
import { haptic } from '@/utils/haptics';

import { Block, InfoCard, Page, PageSkeleton, StubRow } from './page';

type Data = FunctionReturnType<typeof api.redemptions.forOrganizer>;
type Live = NonNullable<FunctionReturnType<typeof api.redemptions.staffLive>>;

const LIVE_TICK = 15_000;

/**
 * Today's redemptions and the counts, live. Staff may read this. `clock` moves while a redemption is on a guest's
 * screen, so its "live" mark ends on time without the server sending anything.
 */
export function useRedemptions(org: string) {
  // Fixed per mount so the subscription isn't recreated every render.
  // shortcut: "today" and the 30-day window are those of the moment the screen opened; reopen after midnight.
  const [now] = useState(() => Date.now());
  const data = useQuery(api.redemptions.forOrganizer, { organizerId: org as Id<'organizers'>, now });
  // The live codes change every slot (30 s) and the server refuses a stale slot, so the slot always moves on.
  const [slot, setSlot] = useState(() => tickSlot(Date.now()));
  useEffect(() => {
    const id = setTimeout(() => setSlot(tickSlot(Date.now())), TICK_MS - (Date.now() % TICK_MS));
    return () => clearTimeout(id);
  }, [slot]);
  const live = useKept(useQuery(api.redemptions.staffLive, { organizerId: org as Id<'organizers'>, slot }));
  const [clock, setClock] = useState(now);
  const anyLive = data?.today.some((r) => r.showUntil > clock) ?? false;
  useEffect(() => {
    if (!anyLive) return;
    const id = setInterval(() => setClock(Date.now()), LIVE_TICK);
    return () => clearInterval(id);
  }, [anyLive]);
  // The signs come with their own query: the page waits for both, so they don't push the list down when they arrive.
  return { data: live === undefined ? undefined : data, clock, live: live ?? undefined };
}

/** Tonight's sign per place: what every activated deal shows on top. Staff compare it at a glance. */
export function Signs({ signs }: { signs: Live['signs'] }) {
  return (
    <View style={{ gap: space.md }}>
      {signs.map((s) => (
        <Card key={s.placeId} style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          {/* The hairline keeps a white sign visible on a light card. */}
          <View
            style={{
              width: control.lg,
              height: control.lg,
              borderRadius: radius.md,
              borderCurve: 'continuous',
              backgroundColor: signColors[s.color],
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: colors.separator,
            }}
          />
          <View style={{ flex: 1, gap: space.xxs }}>
            <ThemedText variant="subhead" tone="secondaryLabel">
              {signs.length > 1 ? t('manage.shell.redemptions.signOf', { place: s.placeName }) : t('manage.shell.redemptions.sign')}
            </ThemedText>
            <ThemedText variant="display">{s.word}</ThemedText>
            <ThemedText variant="headline">{t(`sign.${s.color}`)}</ThemedText>
            <ThemedText variant="subhead" tone="secondaryLabel">
              {t('manage.shell.redemptions.signHint')}
            </ThemedText>
          </View>
        </Card>
      ))}
    </View>
  );
}

/** How redemption works, for whoever stands behind the bar. */
export function HowItWorks() {
  return (
    // The list above it comes and grows live: the card glides, and fades where it only shows until the first guest.
    <Appear>
      <InfoCard icon="eye" title={t('manage.shell.redemptions.howTitle')} hint={t('manage.shell.redemptions.how')} />
    </Appear>
  );
}

/**
 * Today's redemptions, newest first; the ones a guest is showing right now are marked. `limit` cuts the list on "Heute".
 * A redemption that comes in while the list is open pops (with a haptic): a guest is at the bar right now.
 */
export function RedemptionList({ rows, clock, live, limit }: { rows: Data['today']; clock: number; live?: Live['live']; limit?: number }) {
  // What was there when the list opened arrives as a list; only what comes after is news.
  const [initial] = useState(() => new Set<string>(rows.map((r) => r._id)));
  const newest = rows[0]?._id;
  const arrived = newest !== undefined && !initial.has(newest);
  useEffect(() => {
    if (arrived) haptic.success();
  }, [arrived, newest]);
  return (
    // The first redemption of the day brings the list: it fades in, what is below glides.
    <Appear>
      <Section>
        {rows.slice(0, limit).map((r, i) => {
          const code = r.showUntil > clock ? live?.find((x) => x._id === r._id) : undefined;
          return (
            <StaggerIn key={r._id} index={initial.has(r._id) ? i : stagger.max}>
              <Pop play={i === 0 && arrived}>
                <StubRow
                  time={r.time}
                  marked={r.showUntil > clock}
                  title={r.perk}
                  subtitle={[
                    code?.unsure ? t('manage.shell.redemptions.unsure') : null,
                    r.dealTitle ?? t('manage.shell.redemptions.deletedDeal'),
                    r.condition,
                    t('manage.shell.redemptions.group', { count: r.groupSize }),
                    r.alcoholFree ? t('manage.shell.redemptions.alcoholFree') : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  badge={r.showUntil > clock ? { label: t('manage.shell.redemptions.live'), tone: 'default' } : undefined}
                  trailing={code?.code ? <LiveCode code={code.code} nameHint={code.nameHint} /> : undefined}
                />
              </Pop>
            </StaggerIn>
          );
        })}
      </Section>
    </Appear>
  );
}

/** The guest's live code (the two digits on their screen right now) and the first letters of their name. */
function LiveCode({ code, nameHint }: { code: string; nameHint: string | null }) {
  return (
    <View accessible accessibilityLabel={t('manage.shell.redemptions.codeLabel', { code: code.split('').join(' ') })} style={{ alignItems: 'flex-end' }}>
      {/* A new code every slot: it crossfades in place. */}
      <Swap id={code}>
        <ThemedText variant="displaySmall" style={{ fontVariant: ['tabular-nums'] }}>
          {code}
        </ThemedText>
      </Swap>
      {nameHint ? (
        <ThemedText variant="subhead" tone="secondaryLabel">
          {`${nameHint}…`}
        </ThemedText>
      ) : null}
    </View>
  );
}

/** Today / 7 days / 30 days / average group. A number that is still zero is left out; with nothing at all, one friendly line. */
export function Counts({ counts }: { counts: Data['counts'] }) {
  const tiles = [
    { key: 'today', value: counts.today },
    { key: 'week', value: counts.week },
    { key: 'month', value: counts.month },
    { key: 'avg', value: counts.avgGroupSize ?? 0 },
  ].filter((tile) => tile.value > 0) as { key: 'today' | 'week' | 'month' | 'avg'; value: number }[];
  if (tiles.length === 0) return <Message icon="chart" title={t('manage.shell.redemptions.noNumbers')} />;
  return (
    <StatTiles>
      {tiles.map((tile) => (
        <StatTile key={tile.key} value={tile.value} label={t(`manage.shell.redemptions.counts.${tile.key}`)} />
      ))}
    </StatTiles>
  );
}

/** /manage/[org]/redemptions: the numbers, everything redeemed today, and each deal's last 30 days. */
export function ManageRedemptions({ org }: { org: string }) {
  const { data, clock, live } = useRedemptions(org);
  const title = t('manage.shell.redemptions.title');
  if (!data) {
    return (
      <Page title={title}>
        <PageSkeleton />
        <PageSkeleton />
      </Page>
    );
  }
  return (
    <Page title={title}>
      <Block title={t('manage.shell.redemptions.numbers')} hint={data.truncated ? t('manage.shell.redemptions.truncated') : undefined}>
        <Counts counts={data.counts} />
      </Block>
      <Block title={t('manage.shell.redemptions.today')}>
        {live ? <Signs signs={live.signs} /> : null}
        {data.today.length > 0 ? (
          <RedemptionList rows={data.today} clock={clock} live={live?.live} />
        ) : (
          <Appear>
            <Message icon="deal" title={t('manage.shell.redemptions.emptyTitle')} />
          </Appear>
        )}
        <HowItWorks />
      </Block>
      {data.deals.length > 0 ? (
        <Block title={t('manage.shell.redemptions.perDeal')}>
          <Section>
            {data.deals.map((d) => (
              <ListRow
                key={d.dealId}
                icon="deal"
                title={d.title ?? t('manage.shell.redemptions.deletedDeal')}
                subtitle={[d.placeName, t('manage.shell.redemptions.guests', { count: d.guestsMonth })].filter(Boolean).join(' · ')}
                trailing={
                  <RollingNumber value={d.month} variant="displayStub">
                    {d.month.toLocaleString(i18n.locale)}
                  </RollingNumber>
                }
              />
            ))}
          </Section>
        </Block>
      ) : null}
    </Page>
  );
}
