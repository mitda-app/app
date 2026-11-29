import { useQueries } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { ListRow, Section } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { slide } from '@/components/motion';
import { StatusLine } from '@/components/status-line';
import { SwipeAction } from '@/components/swipe-action';
import { useToast } from '@/components/toast';
import { colors, space } from '@/constants/theme';
import type { useSharePlan } from '@/hooks/use-share-plan';
import { t } from '@/i18n';
import { formatShort } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { planKinds, PLAN_MIN, togglePlan, usePlanTray } from '@/utils/plan-tray';

/**
 * What the plan tray holds, on Pläne (W17): one row per collected event or place, each opening its page, with a remove
 * button (and a swipe on native) and an undo toast; under them "Wer ist mitda?", or a row back to the feed for one more.
 * The rows come from the detail pages' own queries, usually cached already; a row shows once its answer is there.
 * `hour`: places.get takes a clock (for upcoming events these rows don't show); the hour keeps it cached.
 */
export function TrayRows({ draft, hour }: { draft: ReturnType<typeof useSharePlan>; hour: number }) {
  const router = useRouter();
  const toast = useToast();
  const tray = usePlanTray();
  const { placeIds } = planKinds();
  const isPlace = new Set(placeIds);
  const answers = useQueries(
    Object.fromEntries(
      tray.map((id) => [id, isPlace.has(id) ? { query: api.places.get, args: { id, now: hour } } : { query: api.events.get, args: { id } }]),
    ) as Parameters<typeof useQueries>[0],
  );

  const remove = (id: string) => {
    const kind = isPlace.has(id) ? 'place' : 'event';
    togglePlan(id, kind);
    toast.show(t('plan.removed'), { undo: () => togglePlan(id, kind) });
  };

  return (
    <View style={{ gap: space.sm }}>
      <Section title={t('plans.draft', { count: tray.length })} footer={tray.length >= PLAN_MIN ? t('plans.draftReady') : undefined}>
        {tray.flatMap((id) => {
          const a = answers[id] as { title?: string; name?: string; startsAt?: number; place?: { name: string } | null } | null | undefined | Error;
          if (a === undefined || a instanceof Error) return [];
          const place = isPlace.has(id);
          const title = a ? (a.title ?? a.name ?? '') : t('planPlace.gone');
          const meta = a && !place && a.startsAt != null ? [formatShort(a.startsAt), a.place?.name].filter(Boolean).join(' · ') : undefined;
          const row = (
            <ListRow
              accessibilityRole="link"
              meta={meta}
              title={title}
              icon={place ? 'place' : undefined}
              onPress={a ? () => router.push((place ? `/p/${id}` : `/e/${id}`) as Href) : undefined}
              trailing={
                <IconButton
                  icon="close"
                  color={colors.secondaryLabel}
                  label={t('plan.remove')}
                  onPress={() => {
                    haptic.select();
                    remove(id);
                  }}
                />
              }
            />
          );
          return [
            <SwipeAction key={id} edge="end" tone="destructive" icon="close" label={t('plan.remove')} onAction={() => remove(id)}>
              {row}
            </SwipeAction>,
          ];
        })}
        {tray.length < PLAN_MIN ? (
          <ListRow key="more" icon="addToPlan" title={t('plans.draftMore')} href="/" onPress={() => router.navigate('/')} />
        ) : null}
      </Section>
      <StatusLine text={draft.error ? t(draft.error) : undefined} error />
      {tray.length >= PLAN_MIN ? (
        // The error line pushes it: it slides.
        <Animated.View layout={slide}>
          <Button icon="share" label={t('plan.ask')} busy={draft.busy} onPress={draft.share} />
        </Animated.View>
      ) : null}
    </View>
  );
}
