import { View } from 'react-native';

import { IconButton } from '@/components/icon-button';
import { Swap } from '@/components/motion';
import { RollingNumber } from '@/components/rolling-number';
import { ThemedText } from '@/components/themed-text';
import { posterMaxScale, space, touchTarget } from '@/constants/theme';
import { haptic } from '@/utils/haptics';

/**
 * − value + for a small whole number. `hero`: the number is the point of the sheet (big, with its unit below, buttons at
 * the edges). `row`: the trailing control of a labelled row. The number rolls; one selection haptic per step.
 * `fewer` / `more` are the screen-reader labels of the buttons; `label` is read with the value whenever it changes.
 * @use Picking a small whole number between a minimum and a maximum, like a group size. `hero` when the number is the point of the sheet, `row` as the trailing control of a labelled row.
 * @not A − value + hand-built from two `IconButton`s. One of a few named choices (`Chip`, `Segmented`). A number that is only shown (`RollingNumber`).
 * @limit Owns its haptic (one `haptic.select` per step): callers add none.
 */
export function Stepper({
  value,
  min = 1,
  max,
  onChange,
  variant = 'row',
  unit,
  text,
  label,
  fewer,
  more,
  disabled,
}: {
  value: number;
  min?: number;
  max: number;
  onChange: (value: number) => void;
  variant?: 'row' | 'hero';
  unit?: string;
  /** What is shown instead of the bare number when the number has words of its own ("solo", "4 Leute"). */
  text?: string;
  label: string;
  fewer: string;
  more: string;
  disabled?: boolean;
}) {
  const hero = variant === 'hero';
  const step = (next: number) => {
    haptic.select();
    onChange(next);
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: hero ? space.md : space.sm }}>
      <IconButton icon="minus" label={fewer} size={hero ? 'lg' : 'md'} iconSize="body" disabled={disabled || value <= min} onPress={() => step(value - 1)} />
      <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${label}: ${value}`} style={{ flex: hero ? 1 : undefined, minWidth: touchTarget, alignItems: 'center' }}>
        <RollingNumber value={value} variant={hero ? 'poster' : 'title'} maxFontSizeMultiplier={posterMaxScale}>
          {text ?? String(value)}
        </RollingNumber>
        {unit ? (
          // "Person" → "Personen" as the number rolls: the word cross-fades with it.
          <Swap id={unit}>
            <ThemedText variant="subhead" tone="secondaryLabel">
              {unit}
            </ThemedText>
          </Swap>
        ) : null}
      </View>
      <IconButton icon="add" label={more} size={hero ? 'lg' : 'md'} iconSize="body" disabled={disabled || value >= max} onPress={() => step(value + 1)} />
    </View>
  );
}
