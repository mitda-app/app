import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { DISPUTE_MS, DISPUTE_REASONS, type DisputeReason } from '@convex/lib/redeem';
import { TICK_MS, tickSlot } from '@convex/lib/sign';
import { MIN } from '@convex/lib/time';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ChoiceChips, ListRow, Section } from '@/components/form';
import { Appear, Pop, Swap } from '@/components/motion';
import { RollingNumber } from '@/components/rolling-number';
import { RouteSheet } from '@/components/route-sheet';
import { Message } from '@/components/screen-state';
import { Sheet } from '@/components/sheet';
import { StatTile, StatTiles } from '@/components/stat-tile';
import { ThemedText } from '@/components/themed-text';
import { colors, control, radius, signColors, space } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { useRun } from '@/hooks/use-run';
import { i18n, t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { haptic } from '@/utils/haptics';

import { MoreRow, StaggerRow, useShown } from './admin/panes';
import { Block, InfoCard, Page, PageSkeleton, StubRow } from './page';
import { MonthFile } from './recap';

type Data = FunctionReturnType<typeof api.redemptions.forOrganizer>;
type Live = NonNullable<FunctionReturnType<typeof api.redemptions.staffLive>>;

/**
 * Today's redemptions and the counts, live. Staff may read this. `clock` moves when a redemption leaves a guest's
 * screen, so its "live" mark ends on time without the server sending anything. It does not tick: this hook sits in
 * whole pages ("Heute"), and nothing on them shows time between two such moments.
 */
export function useRedemptions(org: string) {
  // "Today" and the 30-day window move on with the open page in quarter hours; the last answer stays meanwhile.
  const now = queryClock(useNow(MIN), 15 * MIN);
  const data = useKept(useQuery(api.redemptions.forOrganizer, { organizerId: org as Id<'organizers'>, now }), org);
  // The live codes change every slot (30 s) and the server refuses a stale slot, so the slot always moves on.
  const [slot, setSlot] = useState(() => tickSlot(Date.now()));
  useEffect(() => {
    const id = setTimeout(() => setSlot(tickSlot(Date.now())), TICK_MS - (Date.now() % TICK_MS));
    return () => clearTimeout(id);
  }, [slot]);
  const fresh = useKept(useQuery(api.redemptions.staffLive, { organizerId: org as Id<'organizers'>, slot }));
  // Every slot asks again and, while no guest shows a deal, gets the same answer: the object we already have stays, so the page below is not rendered again for it.
  const [live, setLive] = useState(fresh);
  if (fresh !== live && JSON.stringify(fresh) !== JSON.stringify(live)) setLive(fresh);
  const [clock, setClock] = useState(Date.now);
  // The next moment a "live" mark ends.
  const next = data?.today.reduce((min, r) => (r.showUntil > clock && r.showUntil < min ? r.showUntil : min), Infinity) ?? Infinity;
  useEffect(() => {
    if (next === Infinity) return;
    const id = setTimeout(() => setClock(Date.now()), Math.max(0, next - Date.now()) + 50);
    return () => clearTimeout(id);
  }, [next]);
  // The signs come with their own query: the page waits for both, so they don't push the list down when they arrive.
  return { data: live === undefined ? undefined : data, clock, live: live ?? undefined };
}

/** Tonight's sign per place: what every activated deal shows on top. Staff compare it at a glance. A block of the page, titled like "Dein Start". */
export function Signs({ signs }: { signs: Live['signs'] }) {
  if (signs.length === 0) return null;
  return (
    <Block title={t('manage.shell.redemptions.sign')} hint={t('manage.shell.redemptions.signHint')}>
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
            {/* Several places: each card says whose sign it is. */}
            {signs.length > 1 ? (
              <ThemedText variant="subhead" tone="secondaryLabel">
                {s.placeName}
              </ThemedText>
            ) : null}
            <ThemedText variant="display">{s.word}</ThemedText>
            <ThemedText variant="headline">{t(`sign.${s.color}`)}</ThemedText>
          </View>
        </Card>
      ))}
    </Block>
  );
}

type Row = Data['earlier'][number];

/**
 * "Stimmt nicht" (docs/tech/MANAGE.md "Objections"): the group was not there, was smaller or is in the list twice. It
 * stops counting at once; while we have not answered, the same sheet takes it back.
 */
function DisputeSheet({ row, onClose }: { row: Row; onClose: () => void }) {
  const send = useMutation(api.redemptions.dispute);
  const { busy, error, run } = useRun();
  const [reason, setReason] = useState<DisputeReason | undefined>(row.dispute?.reason);
  const x = (key: string) => t(`manage.shell.redemptions.dispute.${key}`);
  const submit = (next: DisputeReason | null) => async () => {
    if (await run(() => send({ redemptionId: row._id, reason: next }), x(next ? 'sent' : 'undone'))) onClose();
  };
  return (
    <RouteSheet onClose={onClose}>
      <Sheet
        title={x('title')}
        body={x('body')}
        status={{ text: error, error: true }}
        actions={
          <>
            <Button label={x('send')} busy={busy} disabled={!reason || reason === row.dispute?.reason} onPress={submit(reason ?? null)} />
            {row.dispute ? <Button variant="plain" label={x('undo')} disabled={busy} onPress={submit(null)} /> : null}
          </>
        }>
        <Section footer={`${row.perk} · ${t('manage.shell.redemptions.group', { count: row.groupSize })}`}>
          <ChoiceChips single options={DISPUTE_REASONS.map((r) => ({ value: r, label: x(`reason.${r}`) }))} value={reason ? [reason] : []} onChange={([next]) => setReason(next)} />
        </Section>
      </Sheet>
    </RouteSheet>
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
 * A tap on one is "Stimmt nicht", for a week. `day`: nights before today, each row says its weekday.
 */
export function RedemptionList({ rows, clock, live, limit, day }: { rows: Row[]; clock: number; live?: Live['live']; limit?: number; day?: boolean }) {
  const [asking, setAsking] = useState<Row | null>(null);
  // What was there when the list opened arrives as a list (its place then decides the stagger); only what comes after is news.
  const [initial] = useState(() => new Map<string, number>(rows.map((r, i) => [r._id, i])));
  // A busy night is a long list: the first rows are mounted, the rest on demand.
  const { shown, rest, more } = useShown(limit ? rows.slice(0, limit) : rows);
  const newest = rows[0]?._id;
  const arrived = newest !== undefined && !initial.has(newest);
  useEffect(() => {
    if (arrived) haptic.success();
  }, [arrived, newest]);
  return (
    // The first redemption of the day brings the list: it fades in, what is below glides.
    <Appear>
      {asking ? <DisputeSheet row={asking} onClose={() => setAsking(null)} /> : null}
      <Section>
        {shown.map((r, i) => {
          const code = r.showUntil > clock ? live?.find((x) => x._id === r._id) : undefined;
          const first = initial.get(r._id);
          const row = (
            <StubRow
              time={r.time}
              day={day}
              onPress={!r.trial && (!r.dispute || r.dispute.open) && clock - r.time < DISPUTE_MS ? () => setAsking(r) : undefined}
              marked={r.showUntil > clock}
              title={r.perk}
              subtitle={[
                r.trial ? t('manage.shell.redemptions.trial') : null,
                r.dispute ? t(`manage.shell.redemptions.dispute.${r.dispute.open ? 'open' : r.dispute.counts ? 'counts' : 'struck'}`) : null,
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
          );
          // A wrapper per row for its whole life (a row never changes it, so it never remounts): only what came in live can pop, only the first rows arrive.
          return first === undefined ? (
            <Pop key={r._id} play={i === 0 && arrived}>
              {row}
            </Pop>
          ) : (
            <StaggerRow key={r._id} index={first}>
              {row}
            </StaggerRow>
          );
        })}
        {/* Only while rows wait: an empty child would still get the section's hairline. */}
        {rest > 0 ? <MoreRow key="more" rest={rest} onPress={more} /> : null}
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

/**
 * Today / 7 days / 30 days / average group, and on "Heute" the scans of the printed signs (`scans`, door-sign.tsx).
 * A number that is still zero is left out; with nothing at all, one friendly line.
 */
export function Counts({ counts, scans = 0 }: { counts: Data['counts']; scans?: number }) {
  const tiles = [
    ...(['today', 'week', 'month'] as const).map((key) => ({ key, value: counts[key], label: t(`manage.shell.redemptions.counts.${key}`) })),
    { key: 'avg', value: counts.avgGroupSize ?? 0, label: t('manage.shell.redemptions.counts.avg') },
    { key: 'scans', value: scans, label: t('manage.sign.tile') },
  ].filter((tile) => tile.value > 0);
  if (tiles.length === 0) return <Message icon="chart" title={t('manage.shell.redemptions.noNumbers')} />;
  return (
    <StatTiles>
      {tiles.map((tile) => (
        <StatTile key={tile.key} value={tile.value} label={tile.label} />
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
      {data.earlier.length > 0 ? (
        <Block title={t('manage.shell.redemptions.earlier')} hint={t('manage.shell.redemptions.dispute.hint')}>
          <RedemptionList rows={data.earlier} clock={clock} day />
        </Block>
      ) : null}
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
      <MonthFile org={org} />
    </Page>
  );
}
