import { View } from 'react-native';

import { colors, radius, space } from '@/constants/theme';
import { t } from '@/i18n';

import { marks, type JourneyKey } from './status';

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
