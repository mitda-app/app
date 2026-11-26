import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Button } from '@/components/button';
import { Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { Message } from '@/components/screen-state';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, radius, space, touchTarget, type icons } from '@/constants/theme';
import { t } from '@/i18n';
import { formatDate } from '@/utils/format';

import { ago } from './ago';
import { Hero, Page } from './page';
import { useToast } from './toast';

type Notice = FunctionReturnType<typeof api.notify.mine>[number];

// Kinds: convex/lib/notify.ts. i18n keys can't hold a dot, so each kind names its own.
const KINDS: Record<string, { key: string; icon: keyof typeof icons; fallback: 'item' | 'venue'; reason?: boolean }> = {
  'item.approved': { key: 'itemApproved', icon: 'checked', fallback: 'item' },
  'item.rejected': { key: 'itemRejected', icon: 'warning', fallback: 'item', reason: true },
  'item.hidden': { key: 'itemHidden', icon: 'eyeOff', fallback: 'item', reason: true },
  'place.changeApproved': { key: 'placeChangeApproved', icon: 'store', fallback: 'venue' },
  'place.changeRejected': { key: 'placeChangeRejected', icon: 'warning', fallback: 'venue', reason: true },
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
    <Touchable
      row
      accessibilityRole="button"
      accessibilityLabel={[unread ? t('manage.shell.notice.unread') : null, title, body, when(n._creationTime, now)].filter(Boolean).join(', ')}
      onPress={onPress}
      style={{ minHeight: touchTarget, flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md }}>
      <Icon name={kind.icon} color={unread ? colors.label : colors.secondaryLabel} />
      <View style={{ flex: 1, gap: space.xxs }}>
        <ThemedText variant={unread ? 'headline' : 'body'}>{title}</ThemedText>
        <ThemedText variant="subhead" tone="secondaryLabel">
          {body}
        </ThemedText>
        <ThemedText variant="caption" tone="tertiaryLabel">
          {when(n._creationTime, now)}
        </ThemedText>
      </View>
      {unread ? <View style={{ width: space.sm, height: space.sm, marginTop: space.sm, borderRadius: radius.full, backgroundColor: colors.label }} /> : null}
    </Touchable>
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
      <Page title="">
        <Hero title={title} />
        <Skeleton height={touchTarget * 2} />
        <Skeleton height={touchTarget * 2} />
        <Skeleton height={touchTarget * 2} />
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
      () => toast.show(t('manage.shell.notice.allRead')),
      () => {},
    );
  };

  return (
    <Page title="">
      <Hero title={title}>{unread.length > 0 ? <Button variant="tonal" icon="check" label={t('manage.shell.notice.markAll')} onPress={markAll} /> : null}</Hero>
      {rows.length === 0 ? (
        <Message icon="bell" title={t('manage.shell.notice.emptyTitle')} body={t('manage.shell.notice.empty')} action={{ label: t('manage.shell.notice.back'), onPress: () => router.back() }} />
      ) : (
        <Section>
          {rows.map((n) => (
            <Row key={n._id} n={n} now={now} onPress={() => open(n)} />
          ))}
        </Section>
      )}
    </Page>
  );
}
