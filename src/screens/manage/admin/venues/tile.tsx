import type { FunctionReturnType } from 'convex/server';
import { memo } from 'react';
import { View } from 'react-native';

import type { api } from '@convex/_generated/api';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, radius, space } from '@/constants/theme';
import { t } from '@/i18n';

import { Actions, Thumb } from '../../page';
import { dots } from '../panes';
import { marks, nextStep, stuckFor, type JourneyKey } from './status';
import { stepWhat, useStepActions } from './step';

type Row = FunctionReturnType<typeof api.adminContent.venues>[number];

const stepName = (key: JourneyKey) => t(key === 'trusted' ? 'manage.venues.journeyTrusted' : `manage.shell.journey.${key}`);

/** The journey as a row of marks: done is filled, the open one outlined, not yet faint. Said in words to a screen reader. */
export function Journey({ journey }: { journey: Record<JourneyKey, boolean> }) {
  const steps = marks(journey);
  const done = steps.filter((s) => s.mark === 'done').length;
  const open = steps.find((s) => s.mark === 'open');
  return (
    <View
      accessible
      accessibilityLabel={open ? t('manage.venues.stepsOpen', { done, total: steps.length, open: stepName(open.key) }) : t('manage.venues.steps', { done, total: steps.length })}
      style={{ flexDirection: 'row', gap: space.xs }}>
      {steps.map((s) => (
        <View
          key={s.key}
          style={{
            flex: 1,
            height: space.sm,
            borderRadius: radius.full,
            borderWidth: 1,
            borderColor: s.mark === 'todo' ? 'transparent' : colors.label,
            backgroundColor: s.mark === 'done' ? colors.label : s.mark === 'todo' ? colors.fill : 'transparent',
          }}
        />
      ))}
    </View>
  );
}

/**
 * A venue in the list (mock-up admin-rework-2 "Venues: the list"): who it is, how far it got, whose move it is and what
 * for, and the next action as a button. The head opens the venue; the buttons act where they are.
 * Memoized, and its callbacks take the venue's id: a pick re-renders two tiles, not the list.
 */
export const VenueTile = memo(function VenueTile({ v, selected, onOpen, onTalk }: { v: Row; selected: boolean; onOpen: (id: string) => void; onTalk: (id: string) => void }) {
  const step = nextStep(v);
  const open = () => onOpen(v._id);
  const actions = useStepActions(v, { onTalk: () => onTalk(v._id), onProfile: open });
  // "Since when" is the stage's age: said only for a step that is the stage (a message or an entry came later).
  const stuck = step.kind === 'publish' || step.kind === 'profile' || step.kind === 'post' ? stuckFor(v.stage, v.stuckDays) : null;
  return (
    <Card style={{ borderWidth: 1, borderColor: selected ? colors.label : 'transparent' }}>
      <Touchable accessibilityRole="button" accessibilityState={{ selected }} onPress={open} style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Thumb image={v.image} kind="place" seed={v._id} />
          <View style={{ flex: 1, gap: space.xxs }}>
            <ThemedText variant="headline" numberOfLines={2}>
              {v.name}
            </ThemedText>
            {v.unread > 0 ? (
              <ThemedText variant="subhead" tone="secondaryLabel">
                {t('manage.venues.unread', { count: v.unread })}
              </ThemedText>
            ) : null}
          </View>
          <View style={{ alignSelf: 'flex-start', alignItems: 'flex-end', gap: space.xs }}>
            <Badge label={t(`manage.venues.level.${v.trust}`)} muted={v.trust === 'new'} />
            {v.status === 'suspended' ? <Badge label={t('manage.venues.suspended')} /> : null}
          </View>
        </View>
        <Journey journey={v.journey} />
        <ThemedText variant="subhead" tone="secondaryLabel">
          {step.who ? (
            <ThemedText variant="label">
              {t(`manage.venues.who.${step.who}`)}
              {': '}
            </ThemedText>
          ) : null}
          {dots(stepWhat(v), stuck && t(`manage.venues.stuck.${stuck.key}`, { count: stuck.count }))}
        </ThemedText>
      </Touchable>
      {actions.length > 0 ? (
        <Actions>
          {actions.map((a) => (
            // Tonal, all of them: a list of tiles has no one main action.
            <Button key={a.key} variant="tonal" label={a.label} onPress={a.onPress} />
          ))}
        </Actions>
      ) : null}
    </Card>
  );
});
