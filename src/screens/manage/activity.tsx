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
import { StaggerIn } from '@/components/stagger-in';
import { useToast } from '@/components/toast';
import { colors, radius, space, type icons } from '@/constants/theme';
import { t } from '@/i18n';
import { formatDate } from '@/utils/format';
import { haptic } from '@/utils/haptics';

import { ago } from './ago';
import { Actions, ListSkeleton, Page } from './page';
import { VenueReports } from './reports';

type Notice = FunctionReturnType<typeof api.notify.mine>[number];

// Kinds: convex/lib/notify.ts. i18n keys can't hold a dot, so each kind names its own.
const KINDS: Record<string, { key: string; icon: keyof typeof icons; fallback: 'item' | 'venue'; reason?: boolean }> = {
  'item.approved': { key: 'itemApproved', icon: 'checked', fallback: 'item' },
  'item.rejected': { key: 'itemRejected', icon: 'warning', fallback: 'item', reason: true },
  'item.hidden': { key: 'itemHidden', icon: 'eyeOff', fallback: 'item', reason: true },
  'place.changeApproved': { key: 'placeChangeApproved', icon: 'store', fallback: 'venue' },
  'place.changeRejected': { key: 'placeChangeRejected', icon: 'warning', fallback: 'venue', reason: true },
  'awareness.approved': { key: 'awarenessApproved', icon: 'checked', fallback: 'item' },
  'awareness.rejected': { key: 'awarenessRejected', icon: 'warning', fallback: 'item', reason: true },
  'request.approved': { key: 'requestApproved', icon: 'shield', fallback: 'venue' },
  'request.rejected': { key: 'requestRejected', icon: 'inbox', fallback: 'venue', reason: true },
};
// A kind this build doesn't know yet still gets a readable row.
const OTHER = { key: 'other', icon: 'bell', fallback: 'item' } as const;

function when(then: number, now: number) {
  const a = ago(then, now);
  return a ? t(`manage.shell.ago.${a.key}`, { count: a.count }) : formatDate(then);
}

function Row({ n, now, onPress }: { n: Notice; now: number; onPress: () => void }) {
  const kind = KINDS[n.kind] ?? OTHER;
  const title = t(`manage.shell.notice.${kind.key}.title`, { title: n.title?.trim() || t(`manage.shell.notice.fallback.${kind.fallback}`) });
  const detail = n.detail?.trim();
  const body = detail ? (kind.reason ? t('manage.shell.notice.reason', { reason: detail }) : detail) : t(`manage.shell.notice.${kind.key}.body`);
  const unread = !n.readAt;
  return (
    <ListRow
      accessibilityLabel={[unread ? t('manage.shell.notice.unread') : null, title, body, when(n._creationTime, now)].filter(Boolean).join(', ')}
      leading={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          {/* The dot keeps its place on a read row, so the titles line up. */}
          <View style={{ width: space.sm, height: space.sm, borderRadius: radius.full, backgroundColor: unread ? colors.label : 'transparent' }} />
          <Icon name={kind.icon} color={unread ? colors.label : colors.secondaryLabel} />
        </View>
      }
      meta={when(n._creationTime, now)}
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
  const toast = useToast();
  const all = org === 'all';
  const [now] = useState(() => Date.now());
  const rows = useQuery(api.notify.mine, all ? {} : { organizerId: org as Id<'organizers'> });
  const mine = useQuery(api.manage.myOrganizers);
  // A notice only carries the item's id, not its kind: the venue's deals and series tell which form opens it.
  const lookup = !all && !!mine && mine.organizers.find((o) => o._id === org)?.role !== 'staff';
  const home = useQuery(api.manage.home, lookup ? { organizerId: org, now } : 'skip');
  const series = useQuery(api.series.list, lookup ? { organizerId: org } : 'skip');
  const markRead = useMutation(api.notify.markRead);
  const title = t('manage.shell.activity');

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
    if (n.kind.startsWith('request.')) {
      if (n.kind !== 'request.approved' || !venue) path = '/manage/join';
    } else if (venue && n.target) {
      if (n.kind.startsWith('place.') || n.targetKind === 'place') path += `/place/${n.target}`;
      else if (n.targetKind) path += `/${n.targetKind}/${n.target}`;
      else if (venue === org && home?.deals.some((d) => d._id === n.target)) path += `/deal/${n.target}`;
      else if (venue === org && series?.some((s) => s._id === n.target)) path += `/series/${n.target}`;
      // Neither a deal nor a series of this venue: an event (its form shows "not found" for a deleted one).
      else if (venue === org && home && series) path += `/event/${n.target}`;
      // Otherwise the venue's "Heute", where rejected items are listed with their reason.
    }
    if (!n.readAt) markRead({ ids: [n._id] }).catch(() => {});
    router.push(path as Href);
  };
  const unread = rows.filter((n) => !n.readAt);
  const markAll = () => {
    markRead({ ids: unread.map((n) => n._id) }).then(
      () => {
        haptic.success();
        toast.show(t('manage.shell.notice.allRead'));
      },
      () => {},
    );
  };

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
          <Message icon="bell" title={t('manage.shell.notice.emptyTitle')} body={t('manage.shell.notice.empty')} action={{ label: t('manage.shell.notice.back'), onPress: () => router.back() }} />
        ) : (
          <Section>
            {rows.map((n, i) => (
              <StaggerIn key={n._id} index={i}>
                <Row n={n} now={now} onPress={() => open(n)} />
              </StaggerIn>
            ))}
          </Section>
        )}
      </Appear>
    </Page>
  );
}
