import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { groupProgram, isLive, type Slot } from '@convex/lib/program';
import { SectionHeader } from '@/components/card';
import { DayStrip } from '@/components/day-strip';
import { ListRow, Section } from '@/components/form';
import { slide, Swap } from '@/components/motion';
import { space } from '@/constants/theme';
import { i18n, t } from '@/i18n';
import { formatTime, nightKey } from '@/utils/format';

// A night's key ("2026-11-27") is a date: read at UTC it names that night's weekday.
// shortcut: the switch says the weekday only, so a programme over more than a week repeats its labels; add the date then.
const dayFmt = new Intl.DateTimeFormat(i18n.locale, { timeZone: 'UTC', weekday: 'short' });
const dayLongFmt = new Intl.DateTimeFormat(i18n.locale, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });

/**
 * An event's programme (line-up): the acts of one night (it runs to 06:00), grouped by stage. Over several nights a
 * day switch picks one, opening on tonight's; another night's acts swap in (`Swap`) and what follows on the page glides.
 * Acts on stage right now say so. The data comes with the page, so it has no states of its own; empty renders nothing.
 */
export function Program({ slots }: { slots: readonly Slot[] }) {
  // Ticks each minute: who is on stage, and which night is tonight.
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  const [picked, setPicked] = useState<string>();
  const days = groupProgram(slots, nightKey);
  const day = days.find((d) => d.day === picked) ?? days.find((d) => d.day === nightKey(now)) ?? days[0];
  if (!day) return null;
  const staged = day.stages.some((s) => s.stage !== null);

  return (
    <Animated.View layout={slide} style={{ gap: space.sm }}>
      <SectionHeader level="editorial" title={t('event.program')} />
      {days.length > 1 ? (
        <DayStrip
          label={t('feed.rangeLabel')}
          options={days.map((d) => ({ value: d.day, label: dayFmt.format(Date.parse(d.day)), accessibilityLabel: dayLongFmt.format(Date.parse(d.day)) }))}
          value={day.day}
          onChange={setPicked}
        />
      ) : null}
      <Swap id={day.day} style={{ gap: space.lg }}>
        {day.stages.map((group) => (
          // Without stages the acts are one plain list; acts without one next to named stages get a header too.
          <Section key={group.stage ?? ''} title={group.stage ?? (staged ? t('event.programOther') : undefined)}>
            {group.slots.map((slot) => {
              const live = isLive(slot, slots, now);
              const time = slot.endsAt === undefined ? formatTime(slot.startsAt) : `${formatTime(slot.startsAt)} – ${formatTime(slot.endsAt)}`;
              return (
                // One element to a screen reader: "20:00, Name, Bühne", and that it is on now.
                <View key={`${slot.startsAt} ${slot.title}`} accessible accessibilityLabel={[time, slot.title, slot.stage, live && t('plans.now')].filter(Boolean).join(', ')}>
                  {/* In the meta line the mark cross-fades in place (the row's own `Swap`): nothing grows on the tick. */}
                  <ListRow meta={live ? `${time} · ${t('plans.now')}` : time} title={slot.title} />
                </View>
              );
            })}
          </Section>
        ))}
      </Swap>
    </Animated.View>
  );
}
