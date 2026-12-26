// How the admin's things hang together on screen (docs/tech/ADMIN.md "Rework v6"): what an opened thing belongs to and
// what belongs to it, and what happened to it, the same under every one of them. A relation opens in the same panel at
// the desk and as its own page on a phone.
import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useLocalSearchParams, useRouter, useSegments, type Href } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { ScrollView, View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { isJob, JOBS } from '@convex/lib/jobs';
import { MIN } from '@convex/lib/time';
import { AvatarStack } from '@/components/avatar-stack';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Block } from '@/components/card';
import { leaving, ListRow, Section, ThumbIcon } from '@/components/form';
import { Appear } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { Thumb } from '@/components/thumb';
import { Touchable } from '@/components/touchable';
import { colors, control, radius, space, type icons } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { deviceValue } from '@/utils/device-value';
import { formatAgo, formatDateTime } from '@/utils/format';

import { useWide } from '../page';
import { parseTrail, stepTo, thingKey, type RelKind, type Thing } from './trail';

export { parseTrail, thingKey, type RelKind, type Thing } from './trail';

/** A relation as a row or a list's cell shows it. */
export type Rel = Thing & { title: string; image?: string | null; categories?: readonly string[]; light?: 'act' | 'wait' };

const x = (key: string, options?: Record<string, unknown>) => t(`manage.thing.${key}`, options);

export const KIND_ICON: Record<RelKind, keyof typeof icons> = {
  event: 'calendar', place: 'place', venue: 'store', deal: 'deal', series: 'repeat', source: 'language', user: 'person', guide: 'list', drop: 'drop', link: 'link', campaign: 'catBar', thread: 'replies', job: 'refresh', flag: 'power', mail: 'mail',
  announcement: 'bell', legal: 'terms', miss: 'empty', log: 'history',
};
export const kindName = (kind: RelKind) => x(`kind.${kind}`);

// What was clicked keeps its name for the way back; after a reload the path says the kind.
const names = deviceValue<ReadonlyMap<string, string>>(new Map());
export const remember = ({ id, title }: { id: string; title: string }) => {
  if (names.get().get(id) !== title) names.set(new Map(names.get()).set(id, title));
};
/** What a step of the way is called. */
export function useNameOf() {
  const known = useSyncExternalStore(names.subscribe, names.get, names.get);
  return (thing: Thing) => known.get(thing.id) ?? kindName(thing.kind);
}

/** Opens a thing from anywhere: in the panel, one step further on the way (desk), or as a page in this tab (phone). */
export function useOpenThing() {
  const router = useRouter();
  const wide = useWide() && process.env.EXPO_OS === 'web';
  const { via } = useLocalSearchParams<{ via?: string }>();
  // A phone stays in its tab: the page is in every tab's stack, the group says in which.
  const tab = (useSegments() as string[]).find((s) => s.startsWith('('));
  return (rel: Rel) => {
    remember(rel);
    if (!wide) return router.push(`/manage/admin/${tab ? `${tab}/` : ''}thing?at=${encodeURIComponent(thingKey(rel))}` as Href);
    const next = stepTo(parseTrail(via), rel);
    leaving(() => router.setParams({ via: next.map(thingKey).join(',') } as object));
  };
}

/** A thing's picture at every size: its photo (or its art), a person's face, else the icon of its kind. */
export function RelPicture({ rel, small }: { rel: Rel; small?: boolean | 'mini' }) {
  if (rel.kind === 'user') return <AvatarStack names={[rel.title]} size={small === 'mini' ? 'sm' : small ? 'md' : 'lg'} />;
  if (rel.image !== undefined) return <Thumb image={rel.image} kind={rel.kind === 'event' ? 'event' : 'place'} seed={rel.id} categories={rel.categories} small={small} />;
  return <ThumbIcon icon={KIND_ICON[rel.kind]} light={rel.light} small={small} />;
}

/** A list row's "Hängt zusammen": up to three pictures over each other, then the first one's name. */
export function RelCell({ rels, more = 0 }: { rels: readonly Rel[]; more?: number }) {
  if (rels.length === 0) return null;
  const rest = rels.length - 1 + more;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <View style={{ flexDirection: 'row' }}>
        {rels.slice(0, 3).map((rel, i) => (
          <View key={thingKey(rel)} style={{ marginLeft: i ? -space.md : 0, borderRadius: radius.sm + space.xxs, borderWidth: space.xxs, borderColor: colors.background, backgroundColor: colors.background }}>
            <RelPicture rel={rel} small="mini" />
          </View>
        ))}
      </View>
      <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={1} style={{ flex: 1 }}>
        {rest > 0 ? x('andMore', { name: rels[0].title, count: rest }) : rels[0].title}
      </ThemedText>
    </View>
  );
}

type Found = FunctionReturnType<typeof api.relations.of>[number];
const titleOf = (r: Found) => (r.kind === 'job' && isJob(r.id) ? JOBS[r.id].label : r.title);
const lineOf = (r: Found) => [kindName(r.kind), [x(`how.${r.how}`, { defaultValue: '' }), r.at && formatDateTime(r.at)].filter(Boolean).join(', ')].filter(Boolean).join(' · ');

const asRel = (r: Found): Rel => ({ ...r, title: titleOf(r) });

/** `strip`: over a conversation, one line of chips instead of the rows. */
export function Connected({ thing, strip }: { thing: Thing; strip?: boolean }) {
  const open = useOpenThing();
  const now = queryClock(useNow(MIN), 10 * MIN);
  const rels = useKept(useQuery(api.relations.of, { ...thing, now }), thingKey(thing));
  // Kept off the screen until it is there: it stands under what was asked for, so nothing above it moves.
  if (!rels) return null;
  if (strip) {
    return rels.length === 0 ? null : (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.sm }}>
        {rels.map((r) => (
          <Touchable
            key={thingKey(r)}
            accessibilityRole="link"
            accessibilityLabel={`${titleOf(r)}, ${lineOf(r)}`}
            onPress={() => open(asRel(r))}
            style={{ minHeight: control.sm, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: space.xs, paddingRight: space.md, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.surface }}>
            <RelPicture rel={asRel(r)} small="mini" />
            <ThemedText variant="label">{titleOf(r)}</ThemedText>
            {/* A Place and its account often share the name. */}
            <ThemedText variant="caption" tone="secondaryLabel">
              {kindName(r.kind)}
            </ThemedText>
          </Touchable>
        ))}
      </ScrollView>
    );
  }
  return (
    <Appear style={{ gap: space.xl }}>
      {rels.length > 0 ? (
        <Block title={x('together')}>
          <Section>
            {rels.map((r) => (
              <ListRow
                key={thingKey(r)}
                leading={<RelPicture rel={asRel(r)} small />}
                title={titleOf(r)}
                subtitle={lineOf(r)}
                trailing={r.light ? <Badge label={x(`light.${r.light}`)} light={r.light} /> : undefined}
                accessibilityRole="link"
                onPress={() => open(asRel(r))}
              />
            ))}
          </Section>
        </Block>
      ) : null}
      <History thing={thing} />
    </Appear>
  );
}

const SHOWN = 4;
/** 'admin.event.approve' → its copy (key `action.admin_event_approve`); codes without copy show as they are. */
export const actionName = (code: string) => t(`manage.admin.action.${code.replace(/\./g, '_')}`, { defaultValue: code });

/** What was done to a thing, by whom, newest first; nothing for one nobody touched. A flag shows its own, with "Rückgängig" (./flags). A venue's is everything of the venue. */
function History({ thing }: { thing: Thing }) {
  const router = useRouter();
  const now = useNow();
  const target = thing.id;
  const args = thing.kind === 'venue' ? { organizerId: thing.id as Id<'organizers'> } : { target };
  const rows = useQuery(api.admin.auditLog, thing.kind === 'flag' || thing.kind === 'miss' || thing.kind === 'log' ? 'skip' : { ...args, limit: SHOWN + 1 });
  if (!rows?.length) return null;
  return (
    <Block title={x('history')}>
      <View style={{ gap: space.md }}>
        {rows.slice(0, SHOWN).map((row) => (
          <View key={row._id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <AvatarStack names={[row.actorName ?? '–']} size="sm" />
            <ThemedText variant="subhead" style={{ flex: 1 }}>
              <ThemedText variant="label">{row.actorName ?? t('manage.admin.unknown')}</ThemedText>
              {` · ${actionName(row.action)}`}
            </ThemedText>
            <ThemedText variant="caption" tone="secondaryLabel">
              {formatAgo(row._creationTime, now)}
            </ThemedText>
          </View>
        ))}
        {rows.length > SHOWN ? (
          <Button variant="plain" label={x('allHistory')} onPress={() => router.push(`/manage/admin/log?${thing.kind === 'venue' ? `organizer=${thing.id}` : `target=${encodeURIComponent(target)}`}` as Href)} style={{ alignSelf: 'flex-start' }} />
        ) : null}
      </View>
    </Block>
  );
}
