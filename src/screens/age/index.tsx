import { Host, Picker } from '@expo/ui';
import { useState } from 'react';
import { View } from 'react-native';

import { ageAt } from '@convex/lib/age';
import { Button } from '@/components/button';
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

/**
 * The age question (/age, docs/tech/AGE.md): birth month + year in a native sheet. Opened by "Deal ansehen", the feed
 * card and the account row. Closing it any other way than "Passt" stores nothing.
 * Native input (iOS wheels, M3 dropdowns, <select> on web); the brand is the reveal card that shows what the age opens up.
 */
export function AgeSheet() {
  const poster = usePoster();
  const toast = useToast();
  const { birth, setBirth } = useAge();
  // 0 = not picked yet (the pickers' first entry). Never preset a real age: a lazy "Passt" must not unlock alcohol.
  const [month, setMonth] = useState(birth?.month ?? 0);
  const [year, setYear] = useState(birth?.year ?? 0);
  const [now] = useState(Date.now);
  const [years] = useState(() => birthYears(now));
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
      body={t('age.body')}
      actions={
        <>
          <Button
            label={t('age.save')}
            disabled={!valid}
            onPress={() => {
              haptic.success();
              setBirth({ year, month });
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
            <Picker.Item label={t('age.month')} value={0} />
            {monthNames.map((name, i) => (
              <Picker.Item key={name} label={name} value={i + 1} />
            ))}
          </Picker>
        </Host>
        <Host matchContents={{ vertical: true }} style={{ flex: 1 }}>
          <Picker appearance="wheel" selectedValue={year} onValueChange={setYear} accessibilityLabel={t('age.year')}>
            <Picker.Item label={t('age.year')} value={0} />
            {years.map((y) => (
              <Picker.Item key={y} label={String(y)} value={y} />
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
            <ThemedText variant="headline" style={{ color: poster.fg }}>
              {t(`age.verdict.${line}`)}
            </ThemedText>
          </View>
        </View>
      </PosterCard>
    </Sheet>
  );
}
