import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Button } from '@/components/button';
import { ListRow, Section } from '@/components/form';
import { Appear } from '@/components/motion';
import { Icon } from '@/components/icon';
import { Message } from '@/components/screen-state';
import { colors, radius, space, type icons } from '@/constants/theme';
import { useRowAction } from '@/hooks/use-row-action';
import { t } from '@/i18n';
import { formatAgo } from '@/utils/format';

import { Actions, ListSkeleton, Page } from './page';
import { VenueReports } from './reports';
import { MoreRow, StaggerRow, useShown } from './rows';

type Notice = FunctionReturnType<typeof api.notify.mine>[number];

// Kinds: convex/lib/notify.ts. i18n keys can't hold a dot, so each kind names its own.
// `reason`: the detail is a reason ("Grund: …"); `detail`: the kind words its detail itself (`notice.<key>.detail`).
const KINDS: Record<string, { key: string; icon: keyof typeof icons; fallback: 'item' | 'venue'; reason?: boolean; detail?: boolean }> = {
  'item.approved': { key: 'itemApproved', icon: 'checked', fallback: 'item' },
  'item.rejected': { key: 'itemRejected', icon: 'warning', fallback: 'item', reason: true },
  'item.hidden': { key: 'itemHidden', icon: 'eyeOff', fallback: 'item', reason: true },
  'place.published': { key: 'placePublished', icon: 'eye', fallback: 'venue' },
  'place.changeApproved': { key: 'placeChangeApproved', icon: 'store', fallback: 'venue' },
  'place.changeRejected': { key: 'placeChangeRejected', icon: 'warning', fallback: 'venue', reason: true },
  'awareness.approved': { key: 'awarenessApproved', icon: 'checked', fallback: 'item' },
  'awareness.rejected': { key: 'awarenessRejected', icon: 'warning', fallback: 'item', reason: true },
  'request.approved': { key: 'requestApproved', icon: 'shield', fallback: 'venue' },
  'request.rejected': { key: 'requestRejected', icon: 'inbox', fallback: 'venue', reason: true },
  'terms.changed': { key: 'termsChanged', icon: 'partnerTerms', fallback: 'venue' },
  'terms.soon': { key: 'termsSoon', icon: 'partnerTerms', fallback: 'venue', detail: true },
  'campaign.low': { key: 'campaignLow', icon: 'deal', fallback: 'item' },
  'message.new': { key: 'messageNew', icon: 'mail', fallback: 'venue' },
  'item.scheduled': { key: 'itemScheduled', icon: 'checked', fallback: 'item' },
  'item.approvedEdited': { key: 'itemApprovedEdited', icon: 'checked', fallback: 'item', detail: true },
  'trust.changed': { key: 'trustChanged', icon: 'shield', fallback: 'venue' },
  'tip.first': { key: 'tipFirst', icon: 'group', fallback: 'venue' },
  'tip.morning': { key: 'tipMorning', icon: 'morning', fallback: 'venue', detail: true },
  'tip.near': { key: 'tipNear', icon: 'trophy', fallback: 'venue', detail: true },
  'tip.repeat': { key: 'tipRepeat', icon: 'calendar', fallback: 'item', detail: true },
  'tip.sign': { key: 'tipSign', icon: 'qr', fallback: 'venue' },
  'admin.message': { key: 'adminMessage', icon: 'mail', fallback: 'venue' },
  'admin.digest': { key: 'adminDigest', icon: 'inbox', fallback: 'item' },
};
// A kind this build doesn't know yet still gets a readable row.
const OTHER = { key: 'other', icon: 'bell', fallback: 'item' } as const;

function Row({ n, now, onPress }: { n: Notice; now: number; onPress: () => void }) {
  const kind = KINDS[n.kind] ?? OTHER;
  const title = t(`manage.shell.notice.${kind.key}.title`, { title: n.title?.trim() || t(`manage.shell.notice.fallback.${kind.fallback}`) });
  const detail = n.detail?.trim();
  const body = detail
    ? kind.reason
      ? t('manage.shell.notice.reason', { reason: detail })
      : kind.detail
        ? t(`manage.shell.notice.${kind.key}.detail`, { detail })
        : detail
    : t(`manage.shell.notice.${kind.key}.body`);
  const unread = !n.readAt;
  return (
    <ListRow
      accessibilityLabel={[unread ? t('manage.shell.notice.unread') : null, title, body, formatAgo(n._creationTime, now)].filter(Boolean).join(', ')}
      leading={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          {/* The dot keeps its place on a read row, so the titles line up. */}
          <View style={{ width: space.sm, height: space.sm, borderRadius: radius.full, backgroundColor: unread ? colors.label : 'transparent' }} />
          <Icon name={kind.icon} color={unread ? colors.label : colors.secondaryLabel} />
        </View>
      }
      meta={formatAgo(n._creationTime, now)}
      title={title}
      subtitle={body}
      onPress={onPress}
    />
  );
}

/**
 * /manage/[org]/activity: what we approved, gave back or took out, newest first. Tapping a row opens its item and marks it read.
 * shortcut: `org` = "all" lists every venue of the user (linked from /manage); a real /manage/activity route can replace it.
 */
export function ManageActivity({ org }: { org: string }) {
  const router = useRouter();
  const act = useRowAction();
  const all = org === 'all';
  const [now] = useState(() => Date.now());
  const rows = useQuery(api.notify.mine, all ? {} : { organizerId: org as Id<'organizers'> });
  const markRead = useMutation(api.notify.markRead);
  const title = t('manage.shell.activity');
  // Up to 50 notices come back: the first ones are mounted, the rest on demand.
  const { shown, rest, more } = useShown(rows ?? []);

  if (!rows) {
    return (
      <Page title={title}>
        <ListSkeleton rows={4} thumb={false} />
      </Page>
    );
  }

  const open = (n: Notice) => {
    const venue = n.organizerId ?? (all ? undefined : org);
    let path = venue ? `/manage/${venue}` : '/manage';
    if (n.kind.startsWith('admin.')) {
      // A venue's message carries the venue as `target` and opens its conversation; a requester's (the request as
      // `target`, `targetKind`) opens the desk of conversations.
      const of = n.organizerId ?? (n.targetKind === 'request' ? undefined : n.target);
      path = n.kind === 'admin.message' ? (of ? `/manage/admin/thread?organizerId=${of}` : '/manage/admin/talk') : '/manage/admin';
    } else if (n.kind === 'message.new') {
      // No venue yet: the conversation of the request, on the join page's card.
      path = venue ? `/manage/${venue}/messages` : '/manage/join';
    } else if (n.kind.startsWith('terms.') && venue) {
      path += '/terms';
    } else if (n.kind === 'tip.sign' && venue) {
      path += '/place';
    } else if (n.kind.startsWith('request.')) {
      if (n.kind !== 'request.approved' || !venue) path = '/manage/join';
    } else if (venue && n.target) {
      if (n.kind.startsWith('place.') || n.targetKind === 'place') path += `/place/${n.target}`;
      // The server names the form for every row (a deleted item's form shows "not found").
      else if (n.targetKind) path += `/${n.targetKind}/${n.target}`;
      // Otherwise the venue's "Heute", where rejected items are listed with their reason.
    }
    if (!n.readAt) markRead({ ids: [n._id] }).catch(() => {});
    // The item may be a page of another tab: it lands over that tab's root, so there is a way back.
    router.push(path as Href, { withAnchor: true });
  };
  const unread = rows.filter((n) => !n.readAt);
  const markAll = () => void act(() => markRead({ ids: unread.map((n) => n._id) }), t('manage.shell.notice.allRead'));

  return (
    <Page title={title}>
      {unread.length > 0 ? (
        <Appear>
          <Actions>
            <Button variant="tonal" icon="check" label={t('manage.shell.notice.markAll')} onPress={markAll} />
          </Actions>
        </Appear>
      ) : null}
      {all ? null : <VenueReports org={org} />}
      {/* The button above goes and the reports come with their own query: the list glides to its place. */}
      <Appear>
        {rows.length === 0 ? (
          <Message icon="bell" title={t('manage.shell.notice.emptyTitle')} body={t('manage.shell.notice.empty')} action={{ label: t('common.goBack'), onPress: () => router.back() }} />
        ) : (
          <Section>
            {shown.map((n, i) => (
              // Only the first rows arrive; the others carry no animation of their own.
              <StaggerRow key={n._id} index={i}>
                <Row n={n} now={now} onPress={() => open(n)} />
              </StaggerRow>
            ))}
            {/* Only while rows wait: an empty child would still get the section's hairline. */}
            {rest > 0 ? <MoreRow key="more" rest={rest} onPress={more} /> : null}
          </Section>
        )}
      </Appear>
    </Page>
  );
}
