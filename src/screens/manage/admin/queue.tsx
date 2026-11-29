import type { OptimisticLocalStore } from 'convex/browser';
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState, type ReactElement, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { openLink } from '@/components/link-card';
import { Appear, Pop, skeletonOut } from '@/components/motion';
import { pageContent } from '@/components/page';
import type { LatLng } from '@/components/pin-picker';
import { DealPreview, EventPreview, PlacePreview } from '@/components/preview';
import { Message } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { EventCardSkeleton } from '@/screens/feed/event-card';
import { confirm } from '@/utils/confirm';
import { formatDate, formatLong, formatWeekdays } from '@/utils/format';

import { Actions, ExpandRow } from '../page';
import { AdminReports } from '../reports';
import { ReasonSheet, useRowAction } from './actions';
import { AdminScreen, dots, useWide, type Line } from './panes';
import { PinField } from './pin';

type Queue = FunctionReturnType<typeof api.admin.queue>;
const category = (c: string) => t(`category.${c}`, { defaultValue: c });
const signal = (k: string) => t(`awareness.signal.${k}.label`);
/** "ab 16 · bis 20" for the review lines. */
const ages = (x: { ageMin?: number | null; ageMax?: number | null }) =>
  dots(x.ageMin != null && t('feed.age', { age: x.ageMin }), x.ageMax != null && t('manage.content.ageTo', { age: x.ageMax }));

const OWN_SOURCES = ['organizer', 'manual', 'sample'];
const REQUEST_REASONS =(['notReachable', 'notOwner', 'duplicate', 'notAllowed'] as const).map((k) => t(`manage.admin.reasons.${k}`));
const REJECT_REASONS = (['wrongInfo', 'unclear', 'badPicture', 'duplicate', 'notAllowed'] as const).map((k) => t(`manage.admin.reasons.${k}`));

/** The queue without the rows `gone` matches: what the list shows while the server still works on a decision. */
const without = (q: Queue, gone: (row: { _id: string; organizerId?: string | null }, group: keyof Queue) => boolean): Queue => ({
  requests: q.requests.filter((x) => !gone(x, 'requests')),
  events: q.events.filter((x) => !gone(x, 'events')),
  deals: q.deals.filter((x) => !gone(x, 'deals')),
  series: q.series.filter((x) => !gone(x, 'series')),
  placeChanges: q.placeChanges.filter((x) => !gone(x, 'placeChanges')),
  awareness: q.awareness.filter((x) => !gone(x, 'awareness')),
});

const dropRow = (id: string) => (store: OptimisticLocalStore) => {
  const q = store.getQuery(api.admin.queue, {});
  if (q) store.setQuery(api.admin.queue, {}, without(q, (x) => x._id === id));
};

/**
 * Facts under a preview and the decisions. Owns its reason sheet and its feedback. `approved`: the toast; `gate`: a
 * question before approving (it calls `go` to go ahead); `more`: buttons between "edit" and "reject"; `presets`: the
 * reasons offered.
 */
export function Decide({
  facts = [],
  approve,
  approved = t('manage.admin.approved'),
  gate,
  reject,
  presets = REJECT_REASONS,
  edit,
  more,
  children,
}: {
  facts?: Line[];
  approve: () => Promise<unknown>;
  approved?: string;
  gate?: (go: () => void) => void;
  reject: (reason: string | undefined) => Promise<unknown>;
  presets?: string[];
  edit?: string;
  more?: ReactNode;
  children?: ReactNode;
}) {
  const router = useRouter();
  const run = useRowAction();
  const [asking, setAsking] = useState(false);
  const shown = facts.filter(Boolean);
  const go = () => run(approve, approved);
  return (
    <View style={{ gap: space.md }}>
      {children}
      {shown.length > 0 ? (
        <ThemedText variant="subhead" tone="secondaryLabel" style={{ paddingHorizontal: space.xs }}>
          {shown.join('\n')}
        </ThemedText>
      ) : null}
      <Actions>
        <Button variant="tonal" icon="check" label={t('manage.admin.approve')} style={{ flexGrow: 1 }} onPress={() => (gate ? gate(go) : go())} />
        {edit ? <Button variant="tonal" icon="edit" label={t('manage.admin.edit')} style={{ flexGrow: 1 }} onPress={() => router.push(edit as Href)} /> : null}
        {more}
        <Button variant="plain" tone="destructive" label={t('manage.admin.reject')} style={{ flexGrow: 1 }} onPress={() => setAsking(true)} />
      </Actions>
      {asking ? (
        <ReasonSheet
          title={t('manage.admin.rejectTitle')}
          presets={presets}
          action={t('manage.admin.reject')}
          onClose={() => setAsking(false)}
          onSubmit={(reason) => {
            setAsking(false);
            run(() => reject(reason), t('manage.admin.rejected'));
          }}
        />
      ) : null}
    </View>
  );
}

function RequestCard({ r }: { r: Queue['requests'][number] }) {
  const approve = useMutation(api.admin.approveRequest).withOptimisticUpdate(dropRow(r._id));
  const reject = useMutation(api.admin.rejectRequest).withOptimisticUpdate(dropRow(r._id));
  const run = useRowAction();
  const [pin, setPin] = useState<LatLng | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  // A claim starts at the listing's pin; a join has none yet (the map opens at the city centre).
  const start = r.kind === 'claim' && r.lat != null && r.lng != null ? { lat: r.lat, lng: r.lng } : null;

  return (
    <Section>
      <ListRow
        title={r.venueName}
        subtitle={[
          r.address,
          dots(r.contactName, r.contact),
          r.userName && t('manage.admin.account', { name: r.userName }),
          r.placeName && t('manage.admin.listedAs', { name: r.placeName }),
          !r.userId && t('manage.admin.noAccount'),
          r.match && t('manage.admin.match', { name: r.match.name, address: r.match.address }),
          r.message && `„${r.message}“`,
          formatDate(r._creationTime),
        ]
          .filter(Boolean)
          .join('\n')}
        badge={{ label: t(`manage.requests.kind.${r.kind}`), tone: 'muted' }}
      />
      {mapOpen ? (
        <Appear>
          <PinField value={pin ?? start} onChange={setPin} />
        </Appear>
      ) : (
        <ExpandRow
          icon="place"
          title={t(r.kind === 'join' ? 'manage.admin.setPin' : 'manage.admin.fixPin')}
          subtitle={r.kind === 'join' ? t('manage.admin.setPinHint') : undefined}
          open={false}
          onToggle={() => setMapOpen(true)}
        />
      )}
      <View style={{ padding: space.lg }}>
        <Decide
          approve={() => approve({ requestId: r._id, ...(pin ?? {}) })}
          approved={t(`manage.admin.requestApproved.${r.kind}`)}
          gate={
            r.kind === 'join' && !pin
              ? (go) => confirm({ title: t('manage.admin.noPinConfirm'), body: t('manage.admin.noPinBody'), action: t('manage.admin.approve'), destructive: false, onConfirm: go })
              : undefined
          }
          reject={(reason) => reject({ requestId: r._id, reason })}
          presets={REQUEST_REASONS}
          more={
            r.match ? (
              <Button
                variant="tonal"
                icon="store"
                label={t('manage.admin.takeOver')}
                style={{ flexGrow: 1 }}
                onPress={() => run(() => approve({ requestId: r._id, placeId: r.match!.placeId, ...(pin ?? {}) }), t('manage.admin.requestApproved.claim'))}
              />
            ) : null
          }
        />
      </View>
    </Section>
  );
}

export function Group({ title, children }: { title: string; children: ReactElement[] }) {
  const wide = useWide();
  if (children.length === 0) return null;
  return (
    // The last card decided: the group fades out, the groups below glide up.
    <Appear style={{ gap: space.md }}>
      <SectionHeader title={`${title} (${children.length})`} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: pageContent.gap }}>
        {children.map((child) => (
          // Keyed by the item, so a decided card fades out and the rest slide up.
          <Appear key={child.key} style={{ flexGrow: 1, flexBasis: wide ? '45%' : '100%', maxWidth: wide ? '50%' : '100%' }}>
            {child}
          </Appear>
        ))}
      </View>
    </Appear>
  );
}

/** /manage/admin/queue: everything that waits for a decision, shown the way guests will see it. */
export function AdminQueue() {
  const queue = useQuery(api.admin.queue);
  const reports = useQuery(api.reports.open);
  const run = useRowAction();
  // The queue was seen with something in it: clearing it is the moment worth a pop, an already empty queue is not.
  const [hadWork, setHadWork] = useState(false);
  const reviewItem = useMutation(api.admin.reviewItem).withOptimisticUpdate((store, { id }) => dropRow(id)(store));
  const reviewAwareness = useMutation(api.awareness.review).withOptimisticUpdate((store, { id }) => dropRow(id)(store));
  const approveAll = useMutation(api.admin.approveAllFrom).withOptimisticUpdate((store, { organizerId }) => {
    const q = store.getQuery(api.admin.queue, {});
    // Place changes and requests stay: the server doesn't bulk-approve identity checks.
    if (q) store.setQuery(api.admin.queue, {}, without(q, (x, group) => x.organizerId === organizerId && (group === 'events' || group === 'deals' || group === 'series')));
  });
  const title = t('manage.admin.nav.queue');
  // The reports sit above the queue: both are waited for, so they don't push it down when they arrive.
  if (!queue || reports === undefined) {
    return (
      <AdminScreen title={title} section="queue">
        <Animated.View exiting={skeletonOut} style={{ gap: pageContent.gap }}>
          <EventCardSkeleton />
          <EventCardSkeleton />
        </Animated.View>
      </AdminScreen>
    );
  }

  const decide = (kind: 'event' | 'deal' | 'series' | 'placeChange', id: string) => ({
    approve: () => reviewItem({ kind, id, approve: true }),
    reject: (reason: string | undefined) => reviewItem({ kind, id, approve: false, reason }),
  });
  // Venues with several items waiting get one "approve all".
  const venues = new Map<string, { name: string; count: number }>();
  for (const item of [...queue.events, ...queue.deals, ...queue.series]) {
    if (!item.organizerId) continue;
    const venue = venues.get(item.organizerId) ?? { name: item.organizerName ?? '', count: 0 };
    venue.count++;
    venues.set(item.organizerId, venue);
  }
  const bulk = [...venues].filter(([, venue]) => venue.count > 1);
  const empty = Object.values(queue).every((group) => group.length === 0) && reports.length === 0;
  if (!empty && !hadWork) setHadWork(true);

  return (
    <AdminScreen title={title} section="queue">
      {empty ? (
        // The approval itself already fired the haptic and its toast.
        <Pop play={hadWork}>
          <Message icon="checked" title={t('manage.admin.emptyTitle')} body={t('manage.admin.empty')} />
        </Pop>
      ) : null}

      {bulk.length > 0 ? (
        <Appear>
          <Actions>
            {bulk.map(([organizerId, venue]) => (
              <Button
                key={organizerId}
                variant="tonal"
                icon="checked"
                label={t('manage.admin.approveAll', venue)}
                onPress={() =>
                  confirm({
                    title: t('manage.admin.approveAllConfirm', venue),
                    action: t('manage.admin.approve'),
                    destructive: false,
                    onConfirm: () =>
                      run(
                        () => approveAll({ organizerId: organizerId as Queue['series'][number]['organizerId'] }),
                        (done) => t('manage.admin.approvedCount', { count: done.events + done.deals + done.series }),
                      ),
                  })
                }
              />
            ))}
          </Actions>
        </Appear>
      ) : null}

      <AdminReports reports={reports} />

      <Group title={t('manage.admin.requests')}>
        {queue.requests.map((r) => (
          <RequestCard key={r._id} r={r} />
        ))}
      </Group>

      <Group title={t('manage.admin.events')}>
        {queue.events.map((e) => (
          <Decide
            key={e._id}
            {...decide('event', e._id)}
            edit={e.organizerId ? `/manage/${e.organizerId}/event/${e._id}` : undefined}
            facts={[
              formatLong(e.startsAt),
              e.organizerName && t('manage.admin.by', { name: e.organizerName }),
              dots(...e.categories.map(category), t(`setting.${e.setting}`)),
              e.ticketUrl,
              e.seriesId && t('manage.admin.fromSeries'),
              // Read from a source (docs/tech/FINDS.md), not entered by a venue or by us.
              !OWN_SOURCES.includes(e.source) && t('manage.admin.finds.foundAt', { source: e.source }),
            ]}
            more={
              !OWN_SOURCES.includes(e.source) && e.sourceUrl ? (
                <Button variant="tonal" icon="external" label={t('manage.admin.finds.openSource')} style={{ flexGrow: 1 }} onPress={() => openLink({ url: e.sourceUrl!, platform: 'web' })} />
              ) : null
            }>
            <EventPreview {...e} />
          </Decide>
        ))}
      </Group>

      <Group title={t('manage.admin.deals')}>
        {queue.deals.map((d) => (
          <Decide
            key={d._id}
            {...decide('deal', d._id)}
            edit={d.organizerId ? `/manage/${d.organizerId}/deal/${d._id}` : undefined}
            facts={[
              dots(d.placeName, d.organizerName && t('manage.admin.by', { name: d.organizerName })),
              dots(
                formatWeekdays(d.validWeekdays),
                d.validFromTime && d.validToTime && `${d.validFromTime}–${d.validToTime}`,
                d.validFromDate != null && t('manage.admin.from', { date: formatDate(d.validFromDate) }),
                d.validToDate != null && t('manage.admin.until', { date: formatDate(d.validToDate) }),
              ),
              dots(ages(d), d.cap && t(`manage.admin.cap.${d.cap.period}`, { count: d.cap.count })),
              ...d.tiers.map((tier) => tier.condition && `${t('deal.tier', { count: tier.minGroupSize })}: ${tier.condition}`),
              d.rules.length ? d.rules.map((r) => t(`manage.content.dealRule.${r}`)).join(' · ') : null,
              // Venue text, reviewed like the perks.
              d.finePrint,
              // The variant's text is reviewed too.
              d.titleAlcoholFree && `${t('manage.content.alcoholFree')}: ${d.titleAlcoholFree}`,
              ...d.tiers.map((tier) => d.titleAlcoholFree && tier.perkAlcoholFree && `${t('deal.tier', { count: tier.minGroupSize })}: ${tier.perkAlcoholFree}`),
            ]}>
            <DealPreview title={d.title} description={d.description} tiers={d.tiers} />
          </Decide>
        ))}
      </Group>

      <Group title={t('manage.admin.series')}>
        {queue.series.map((s) => (
          <Decide
            key={s._id}
            {...decide('series', s._id)}
            edit={`/manage/${s.organizerId}/series/${s._id}`}
            facts={[
              dots(
                t(`manage.admin.freq.${s.freq}`),
                s.nth != null && (s.nth === -1 ? t('manage.admin.nthLast') : t('manage.admin.nth', { nth: s.nth })),
                formatWeekdays([s.weekday]),
                s.startTime,
                s.durationMin != null && t('manage.admin.minutes', { count: s.durationMin }),
              ),
              // startsOn / endsOn are city-local 'YYYY-MM-DD' strings; shown as stored.
              dots(t('manage.admin.from', { date: s.startsOn }), s.endsOn && t('manage.admin.until', { date: s.endsOn })),
              s.organizerName && t('manage.admin.by', { name: s.organizerName }),
              dots(...s.categories.map(category), t(`setting.${s.setting}`)),
            ]}>
            {/* shortcut: the first date is read in device time (venue timezone = device timezone, as in DateTimeField); the series has no picture of its own. */}
            <EventPreview {...s} startsAt={new Date(`${s.startsOn}T${s.startTime}`).getTime()} image={null} noImage={false} />
          </Decide>
        ))}
      </Group>

      <Group title={t('manage.admin.placeChanges')}>
        {queue.placeChanges.map((p) => (
          <Decide
            key={p._id}
            {...decide('placeChange', p._id)}
            edit={`/manage/admin/place/${p._id}`}
            facts={[t('manage.admin.old', p), t('manage.admin.changeTo', p.pendingChange), p.organizerName && t('manage.admin.by', { name: p.organizerName })]}>
            <PlacePreview name={p.pendingChange.name} image={p.image} noImage={p.noImage} categories={[]} priceLevel={0} />
          </Decide>
        ))}
      </Group>

      {/* Awareness signals a venue newly claims (convex/awareness.ts): a wrong one does harm, so each is checked by hand. */}
      <Group title={t('manage.awareness.queue')}>
        {queue.awareness.map((a) => (
          <Decide
            key={a._id}
            approve={() => reviewAwareness({ kind: a.kind, id: a._id, approve: true })}
            reject={(reason) => reviewAwareness({ kind: a.kind, id: a._id, approve: false, reason })}
            edit={a.organizerId ? `/manage/${a.organizerId}/${a.kind}/${a._id}` : undefined}
            facts={[
              a.live.length > 0 && t('manage.awareness.live', { list: a.live.map(signal).join(', ') }),
              a.organizerName && t('manage.admin.by', { name: a.organizerName }),
            ]}>
            <Section>
              <ListRow
                meta={dots(a.startsAt != null && formatLong(a.startsAt), a.placeName)}
                title={a.title}
                subtitle={t('manage.awareness.claimed', { list: a.pending.map(signal).join(', ') })}
                badge={{ label: t(`manage.awareness.kind.${a.kind}`), tone: 'muted' }}
              />
            </Section>
          </Decide>
        ))}
      </Group>
    </AdminScreen>
  );
}
