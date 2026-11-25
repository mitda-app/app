import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Field, ListRow, Section } from '@/components/form';
import { Message } from '@/components/screen-state';
import { t } from '@/i18n';
import { formatDate, formatLong, formatPrice, formatWeekdays } from '@/utils/format';
import { formatEuro } from '@/utils/money';

import { Page, PageSkeleton } from '../page';
import { Actions } from './actions';

type Queue = FunctionReturnType<typeof api.admin.queue>;
type Line = string | false | null | undefined;

const lines = (...parts: Line[]) => parts.filter(Boolean).join('\n');
const dots = (...parts: Line[]) => parts.filter(Boolean).join(' · ');
const category = (c: string) => t(`category.${c}`, { defaultValue: c });
/** "" → undefined (not sent); anything that isn't a number becomes NaN, which the server rejects as 'bad coordinates'. */
const coord = (text: string) => (text.trim() ? Number(text.trim().replace(',', '.')) : undefined);

function Group({ title, children }: { title: string; children: ReactNode[] }) {
  return children.length > 0 ? <Section title={title}>{children}</Section> : null;
}

function RequestItem({ r }: { r: Queue['requests'][number] }) {
  const approve = useMutation(api.admin.approveRequest);
  const reject = useMutation(api.admin.rejectRequest);
  const [reason, setReason] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  return (
    <View>
      <ListRow
        title={r.venueName}
        subtitle={lines(
          r.address,
          dots(r.contactName, r.contact),
          r.userName && t('manage.admin.account', { name: r.userName }),
          r.placeName && t('manage.admin.listedAs', { name: r.placeName }),
          r.message,
          formatDate(r._creationTime),
        )}
        badge={{ label: t(`manage.requests.kind.${r.kind}`), tone: 'muted' }}
      />
      {r.kind === 'join' ? <Field label={t('manage.admin.lat')} value={lat} onChangeText={setLat} keyboardType="numbers-and-punctuation" maxLength={12} /> : null}
      {r.kind === 'join' ? (
        <Field
          label={t('manage.admin.lng')}
          value={lng}
          onChangeText={setLng}
          keyboardType="numbers-and-punctuation"
          maxLength={12}
          hint={t('manage.admin.coordsHint')}
        />
      ) : null}
      <Field label={t('manage.admin.reason')} value={reason} onChangeText={setReason} maxLength={300} />
      <Actions
        actions={[
          { label: t('manage.admin.approve'), run: () => approve({ requestId: r._id, lat: coord(lat), lng: coord(lng) }) },
          { label: t('manage.admin.reject'), confirm: t('manage.admin.rejectConfirm'), run: () => reject({ requestId: r._id, reason }) },
        ]}
      />
    </View>
  );
}

/** /manage/admin: everything that waits for a decision, plus the ways into the other admin screens. */
export function AdminQueue() {
  const router = useRouter();
  const queue = useQuery(api.admin.queue);
  const reviewItem = useMutation(api.admin.reviewItem);
  const title = t('manage.admin.title');
  if (!queue) {
    return (
      <Page title={title}>
        <PageSkeleton />
      </Page>
    );
  }

  const review = (kind: 'event' | 'deal' | 'series' | 'placeChange', id: string, heading: string, subtitle: string) => (
    <View key={id}>
      <ListRow title={heading} subtitle={subtitle} />
      <Actions
        actions={[
          { label: t('manage.admin.approve'), run: () => reviewItem({ kind, id, approve: true }) },
          { label: t('manage.admin.reject'), confirm: t('manage.admin.rejectConfirm'), run: () => reviewItem({ kind, id, approve: false }) },
        ]}
      />
    </View>
  );
  const go = (path: string) => () => router.push(`/manage/admin/${path}` as Href);

  return (
    <Page title={title}>
      {Object.values(queue).every((group) => group.length === 0) ? (
        <Message icon="checked" title={t('manage.admin.emptyTitle')} body={t('manage.admin.empty')} />
      ) : null}

      <Group title={t('manage.admin.requests')}>
        {queue.requests.map((r) => (
          <RequestItem key={r._id} r={r} />
        ))}
      </Group>
      <Group title={t('manage.admin.events')}>
        {queue.events.map((e) =>
          review(
            'event',
            e._id,
            e.title,
            lines(
              dots(formatLong(e.startsAt), e.placeName),
              e.organizerName,
              dots(formatPrice(e), ...e.categories.map(category), e.ageMin != null && t('feed.age', { age: e.ageMin })),
              e.ticketUrl,
              e.seriesId && t('manage.admin.fromSeries'),
            ),
          ),
        )}
      </Group>
      <Group title={t('manage.admin.deals')}>
        {queue.deals.map((d) =>
          review(
            'deal',
            d._id,
            d.title,
            lines(
              dots(d.placeName, d.organizerName),
              d.description,
              dots(
                formatWeekdays(d.validWeekdays),
                d.validFromTime && d.validToTime && `${d.validFromTime}–${d.validToTime}`,
                d.validFromDate != null && t('manage.admin.from', { date: formatDate(d.validFromDate) }),
                d.validToDate != null && t('manage.admin.until', { date: formatDate(d.validToDate) }),
              ),
              ...d.tiers.map((tier) =>
                dots(
                  `${t('deal.tier', { count: tier.minGroupSize })}: ${tier.perk}`,
                  tier.price != null && `${formatEuro(tier.price)} €`,
                  tier.regularPrice != null && `(${formatEuro(tier.regularPrice)} €)`,
                ),
              ),
              d.requiresAge18 && t('deal.age18'),
            ),
          ),
        )}
      </Group>
      <Group title={t('manage.admin.series')}>
        {queue.series.map((s) =>
          review(
            'series',
            s._id,
            s.title,
            lines(
              dots(s.placeName, s.organizerName),
              dots(
                t(`manage.admin.freq.${s.freq}`),
                s.nth != null && (s.nth === -1 ? t('manage.admin.nthLast') : t('manage.admin.nth', { nth: s.nth })),
                formatWeekdays([s.weekday]),
                s.startTime,
                s.durationMin != null && t('manage.admin.minutes', { count: s.durationMin }),
              ),
              // startsOn / endsOn are city-local 'YYYY-MM-DD' strings; shown as stored.
              dots(t('manage.admin.from', { date: s.startsOn }), s.endsOn && t('manage.admin.until', { date: s.endsOn })),
              dots(formatPrice(s), ...s.categories.map(category)),
            ),
          ),
        )}
      </Group>
      <Group title={t('manage.admin.placeChanges')}>
        {queue.placeChanges.map((p) =>
          review('placeChange', p._id, p.name, lines(t('manage.admin.old', p), t('manage.admin.new', p.pendingChange), p.organizerName)),
        )}
      </Group>

      <Section title={t('manage.admin.more')}>
        <ListRow icon="store" title={t('manage.admin.organizers')} onPress={go('organizers')} />
        <ListRow icon="time" title={t('manage.admin.stale')} onPress={go('stale')} />
        <ListRow icon="inbox" title={t('manage.admin.log')} onPress={go('log')} />
      </Section>
    </Page>
  );
}
