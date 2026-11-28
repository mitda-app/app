import { Host, Picker } from '@expo/ui';
import { useState } from 'react';
import { View } from 'react-native';

import { ageAt } from '@convex/lib/age';
import { Button } from '@/components/button';
import { Swap } from '@/components/motion';
import { PosterCard } from '@/components/poster';
import { RollingNumber } from '@/components/rolling-number';
import { Sheet, useCloseSheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { WavingHand } from '@/components/waving-hand';
import { space, usePoster } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { t } from '@/i18n';
import { birthYears } from '@/utils/age';
import { monthNames } from '@/utils/format';
import { haptic } from '@/utils/haptics';

/** What the age opens up, in one line. Same brackets as the deal rules (docs/tech/AGE.md). */
const verdict = (age: number) => (age < 16 ? 'under16' : age < 18 ? 'under18' : age < 50 ? 'adult' : 'ue50');

/** Who opened the sheet (/age?from=…): its copy leads with that feature and mentions the rest on the side. */
export const AGE_FROM = ['general', 'deal', 'round'] as const;
export type AgeFrom = (typeof AGE_FROM)[number];

type Item = { label: string; value: number };

/**
 * Where the "not picked yet" row goes. A dropdown lists it first. An iOS wheel rests on it, and a wheel resting on its
 * first row is half empty, so there it sits inside the list: the months around it, the years of our crowd (about 20)
 * on both sides. Order stays as it is, and nobody has to spin far.
 */
const withHint = (items: Item[], hint: string, wheelAt: number): Item[] => {
  const at = process.env.EXPO_OS === 'ios' ? wheelAt : 0;
  return [...items.slice(0, at), { label: hint, value: 0 }, ...items.slice(at)];
};

/**
 * The age question (/age?from=…, docs/tech/AGE.md): birth month + year in a native sheet. Opened by deals
 * (from=deal), rounds (from=round), the feed card and the account row (general). Closing it any other way than "Passt" stores nothing.
 * Native input (iOS wheels, M3 dropdowns, <select> on web); the brand is the reveal card that shows what the age opens up.
 */
export function AgeSheet({ from }: { from: AgeFrom }) {
  const poster = usePoster();
  const toast = useToast();
  const { birth, setBirth } = useAge();
  // 0 = not picked yet (the pickers' first entry). Never preset a real age: a lazy "Passt" must not unlock alcohol.
  const [month, setMonth] = useState(birth?.month ?? 0);
  const [year, setYear] = useState(birth?.year ?? 0);
  const [now] = useState(Date.now);
  const [months] = useState(() => withHint(monthNames.map((label, i) => ({ label, value: i + 1 })), t('age.month'), 6));
  // `birthYears` starts 10 years back: the 10th entry is the year of a 20-year-old.
  const [years] = useState(() => withHint(birthYears(now).map((y) => ({ label: String(y), value: y })), t('age.year'), 10));
  const valid = month > 0 && year > 0;
  const age = valid ? ageAt({ year, month }, now) : undefined;
  const line = age === undefined ? 'pick' : verdict(age);
  // The hand waves whenever the answer lands in another bracket: the reveal is the fun part.
  const [wave, setWave] = useState({ line, n: 0 });
  if (wave.line !== line) setWave({ line, n: line === 'pick' ? wave.n : wave.n + 1 });
  const close = useCloseSheet();

  return (
    <Sheet
      title={t('age.title')}
      body={t(`age.${from}.body`)}
      actions={
        <>
          <Button
            label={t('age.save')}
            disabled={!valid}
            onPress={() => {
              haptic.success();
              void setBirth({ year, month }).then((ok) => ok || toast.show(t('age.locked')));
              close();
            }}
          />
          {/* No "Lieber nicht": swiping the sheet down or closing it declines. */}
          {birth ? (
            <Button
              variant="plain"
              tone="destructive"
              label={t('age.remove')}
              onPress={() => {
                setBirth(null);
                haptic.success();
                toast.show(t('age.removed'));
                close();
              }}
            />
          ) : null}
        </>
      }
      footnote={t('age.private')}>
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <Host matchContents={{ vertical: true }} style={{ flex: 1 }}>
          <Picker appearance="wheel" selectedValue={month} onValueChange={setMonth} accessibilityLabel={t('age.month')}>
            {months.map((m) => (
              <Picker.Item key={m.value} label={m.label} value={m.value} />
            ))}
          </Picker>
        </Host>
        <Host matchContents={{ vertical: true }} style={{ flex: 1 }}>
          <Picker appearance="wheel" selectedValue={year} onValueChange={setYear} accessibilityLabel={t('age.year')}>
            {years.map((y) => (
              <Picker.Item key={y.value} label={y.label} value={y.value} />
            ))}
          </Picker>
        </Host>
      </View>

      {/* The reveal: brand content, read out as one sentence. */}
      <PosterCard>
        <View accessible accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <WavingHand size={56} wave={wave.n} />
          <View style={{ flex: 1, gap: space.xxs }}>
            {/* Older comes in from below, younger from above. */}
            <RollingNumber value={age} variant="poster" style={{ color: poster.fg }}>
              {age === undefined ? '?' : t('age.years', { age })}
            </RollingNumber>
            {/* A new bracket cross-fades its line in. */}
            <Swap id={line}>
              <ThemedText variant="headline" style={{ color: poster.fg }}>
                {t(`age.${from}.verdict.${line}`)}
              </ThemedText>
            </Swap>
          </View>
        </View>
      </PosterCard>
    </Sheet>
  );
}
