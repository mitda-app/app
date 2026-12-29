import { useQuery } from 'convex/react';
import { useMemo } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { FLAG_KEYS, specOf } from '@convex/lib/flags';
import { matches, MIN_QUERY } from '@convex/lib/search';
import { Section, ThumbIcon } from '@/components/form';
import { Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { Thumb } from '@/components/thumb';
import { space, type icons } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';

import { ListSkeleton } from '../../page';
import { PAGES } from '../pages';
import { ItemRow } from '../panes';
import { groupHits, hitBadge, KIND_ICON, type Hit } from './hits';

// What an admin starts from anywhere: a new thing opens its own page.
const ACTIONS = [
  { icon: 'calendar', label: 'manage.admin.finds.addEvent', path: '/manage/admin/event/new' },
  { icon: 'store', label: 'manage.admin.newVenue', path: '/manage/admin/organizer/new' },
  { icon: 'place', label: 'manage.admin.newPlace', path: '/manage/admin/place/new' },
  { icon: 'mail', label: 'manage.talk.newMail.title', path: '/manage/admin/mail' },
  { icon: 'language', label: 'manage.admin.finds.addSource', path: '/manage/admin/source/new' },
  { icon: 'drop', label: 'manage.admin.newDrop', path: '/manage/admin/drop/new' },
] as const;
const PER_KIND = 6;

/** What the app knows without asking the server: pages and actions (all actions while nothing is typed), sources, switches. */
function localHits(text: string, sources: readonly { _id: string; name: string; url?: string | null; image?: string | null }[]): Hit[] {
  const hit = (kind: Hit['kind'], id: string, title: string, more: Partial<Hit> = {}): Hit => ({ kind, id, title, subtitle: null, organizerId: null, status: null, ...more });
  const actions = ACTIONS.map((x) => hit('action', x.path, t(x.label), { icon: x.icon, path: x.path }));
  if (!text) return actions;
  const found = (hits: Hit[]) => hits.filter((x) => matches(text, [x.title, x.subtitle ?? undefined])).slice(0, PER_KIND);
  return [
    ...found(PAGES.map((p) => hit('page', p.key, t(p.label), { icon: p.icon, path: p.path }))),
    ...found(actions),
    ...(text.length < MIN_QUERY
      ? []
      : [
          ...found(sources.map((s) => hit('source', s._id, s.name, { subtitle: s.url ?? null, image: s.image }))),
          ...found(FLAG_KEYS.map((key) => hit('flag', key, key, { subtitle: specOf(key).about }))),
        ]),
  ];
}

/** A hit's picture where it has one (or its brand art), else its icon. */
function HitThumb({ hit }: { hit: Hit }) {
  if ((hit.kind === 'place' || hit.kind === 'event') && hit.image !== undefined) return <Thumb image={hit.image} kind={hit.kind} seed={hit.id} categories={hit.categories} />;
  if (hit.kind === 'venue' || (hit.kind === 'source' && hit.image)) return <Thumb image={hit.image ?? null} kind="place" seed={hit.id} />;
  return <ThumbIcon icon={(hit.icon as keyof typeof icons | undefined) ?? KIND_ICON[hit.kind]} />;
}

/**
 * The search of the admin frame: `text` is the field's settled text (after the typing pause). The last hits stay while
 * the next ones load, so typing never blinks back to the skeleton. `flat` is the order the arrow keys walk.
 */
export function useAdminSearch(text: string) {
  const now = queryClock(useNow());
  const active = text.length >= MIN_QUERY;
  const hits = useKept(useQuery(api.adminSearch.find, active ? { text, now } : 'skip'), active);
  const sources = useQuery(api.finds.sources, {});
  return useMemo(() => {
    // The pages and actions answer at once; what the server finds joins them under its own heads.
    const groups = groupHits([...localHits(text, sources ?? []), ...(active && hits ? hits : [])]);
    return { text, state: groups.length > 0 ? 'hits' : active && !hits ? 'loading' : 'none', groups, flat: groups.flatMap((g) => g.hits) } as const;
  }, [text, active, hits, sources]);
}

/**
 * The results of `useAdminSearch`, the same in the wide nav's panel and on the phone's search page: a group per kind
 * with its header, each row with the kind's icon, title, subtitle and what waits or is off. `highlight`: the row the
 * arrow keys are on (index into `flat`). `keys`: say how the keyboard works (wide web).
 */
export function SearchResults({
  result,
  highlight,
  keys,
  onPick,
}: {
  result: ReturnType<typeof useAdminSearch>;
  highlight?: number;
  keys?: boolean;
  onPick: (hit: Hit) => void;
}) {
  const { state, groups, text } = result;
  let index = 0;
  return (
    // loading ↔ nothing ↔ hits: a cross-fade in place.
    <Swap id={state}>
      {state === 'loading' ? (
        <ListSkeleton rows={4} />
      ) : state === 'none' ? (
        <Message icon="cheeky-blob" title={t('manage.search.noneTitle')} body={t('manage.search.none', { text })} />
      ) : (
        <View style={{ gap: space.lg }}>
          {groups.map((g) => (
            <Section key={g.kind} title={t(`manage.search.kind.${g.kind}`)}>
              {g.hits.map((hit) => {
                const badge = hitBadge(hit.status);
                const i = index++;
                return (
                  <ItemRow
                    key={hit.id}
                    thumb={<HitThumb hit={hit} />}
                    title={hit.title}
                    subtitle={hit.subtitle ?? undefined}
                    badges={[badge && { label: t(badge.key), tone: badge.muted ? 'muted' : 'default' }]}
                    selected={i === highlight}
                    onPress={() => onPick(hit)}
                  />
                );
              })}
            </Section>
          ))}
          {text ? null : (
            <ThemedText variant="caption" tone="secondaryLabel">
              {keys ? `${t('manage.search.idle')} ${t('manage.search.idleKeys')}` : t('manage.search.idle')}
            </ThemedText>
          )}
        </View>
      )}
    </Swap>
  );
}
