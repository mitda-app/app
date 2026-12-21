import { useQuery } from 'convex/react';
import { useMemo } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { MIN_QUERY } from '@convex/lib/search';
import { Section } from '@/components/form';
import { Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { space } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';

import { ListSkeleton } from '../../page';
import { ThumbIcon } from '../thumb';
import { ItemRow } from '../panes';
import { groupHits, hitBadge, KIND_ICON, type Hit } from './hits';

/**
 * The search of the admin frame: `text` is the field's settled text (after the typing pause). The last hits stay while
 * the next ones load, so typing never blinks back to the skeleton. `flat` is the order the arrow keys walk.
 */
export function useAdminSearch(text: string) {
  const now = queryClock(useNow());
  const active = text.length >= MIN_QUERY;
  const hits = useKept(useQuery(api.adminSearch.find, active ? { text, now } : 'skip'), active);
  return useMemo(() => {
    const groups = hits ? groupHits(hits) : [];
    return { text, state: !active ? 'idle' : !hits ? 'loading' : groups.length === 0 ? 'none' : 'hits', groups, flat: groups.flatMap((g) => g.hits) } as const;
  }, [text, active, hits]);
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
    // idle ↔ loading ↔ nothing ↔ hits: a cross-fade in place.
    <Swap id={state}>
      {state === 'idle' ? (
        <Message icon="calm-blob" title={t('manage.search.idleTitle')} body={keys ? `${t('manage.search.idle')} ${t('manage.search.idleKeys')}` : t('manage.search.idle')} />
      ) : state === 'loading' ? (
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
                    thumb={<ThumbIcon icon={KIND_ICON[hit.kind]} />}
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
        </View>
      )}
    </Swap>
  );
}
