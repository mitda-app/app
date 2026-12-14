import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Button } from '@/components/button';
import { DetailChapter } from '@/components/detail';
import { ListRow, Section } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { slide } from '@/components/motion';
import { pageContent } from '@/components/page';
import { StatusLine } from '@/components/status-line';
import { SwipeAction } from '@/components/swipe-action';
import { useToast } from '@/components/toast';
import { colors, control, space } from '@/constants/theme';
import type { useSharePlan } from '@/hooks/use-share-plan';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { togglePlan, usePlanCount } from '@/utils/plan-tray';

import { PlanThumb, usePlanItems } from './items';

/**
 * The picks of the plan tray as rows, for the Pläne tab and the plan sheet: the picture, the name, when and where,
 * and a remove button (and a swipe on native) with an undo toast. `links`: a row opens its page (Pläne; a sheet has
 * no page to push onto). A row shows once its pick is known (`usePlanItems`).
 */
export function PickRows({ links, footer, titleLines }: { links?: boolean; footer?: string; /** The sheet clamps a long name; Pläne shows it whole. */ titleLines?: number }) {
  const router = useRouter();
  const toast = useToast();
  const items = usePlanItems();

  const remove = (id: string, kind: 'event' | 'place') => {
    togglePlan(id, kind);
    toast.show(t('plan.removed'), { undo: () => togglePlan(id, kind) });
  };

  return (
    <Section footer={footer}>
      {items.map((item) => {
        const row = (
          <ListRow
            accessibilityRole={links ? 'link' : undefined}
            leading={<PlanThumb item={item} size={control.md} />}
            meta={item.meta}
            title={item.gone ? t('planPlace.gone') : (item.title ?? '')}
            titleLines={titleLines}
            accessory={null}
            onPress={links && !item.gone ? () => router.push((item.kind === 'place' ? `/p/${item.id}` : `/e/${item.id}`) as Href) : undefined}
            trailing={
              <IconButton
                icon="close"
                color={colors.secondaryLabel}
                label={t('plan.remove')}
                onPress={() => {
                  haptic.select();
                  remove(item.id, item.kind);
                }}
              />
            }
          />
        );
        return (
          <SwipeAction key={item.id} edge="end" tone="destructive" icon="close" label={t('plan.remove')} onAction={() => remove(item.id, item.kind)}>
            {row}
          </SwipeAction>
        );
      })}
    </Section>
  );
}

/**
 * What the plan tray holds, on Pläne (W17): the picks (`PickRows`) and the action that asks the group.
 */
export function TrayRows({ draft }: { draft: ReturnType<typeof useSharePlan> }) {
  const count = usePlanCount();
  return (
    <View style={{ gap: pageContent.gap }}>
      <DetailChapter title={t('plans.draft', { count })} />
      <View style={{ gap: space.sm }}>
        <PickRows links footer={t(count === 1 ? 'plans.draftOne' : 'plans.draftReady')} />
        <StatusLine text={draft.error ? t(draft.error) : undefined} error />
        {/* The error line pushes it: it slides. */}
        <Animated.View layout={slide}>
          <Button icon="share" label={t('plan.ask')} busy={draft.busy} onPress={draft.share} />
        </Animated.View>
      </View>
    </View>
  );
}
