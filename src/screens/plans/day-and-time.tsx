import { View } from 'react-native';

import { atOn, daysAhead } from '@convex/lib/plan';
import { wallClock } from '@convex/lib/time';
import { DayStrip } from '@/components/day-strip';
import { DateTimeField, Section } from '@/components/form';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { formatDay } from '@/utils/format';

/**
 * "Wann?" of a plan (share sheet) and of an invitation: one of the next seven days, then the platform's own time picker.
 * `now`: fixed per mount, so the days don't shift under the thumb. `min`: the earliest time that can be picked.
 */
export function DayAndTime({ at, now, tz, min, timeLabel, title, footer, onChange }: { at: number; now: number; tz: string; min?: number; timeLabel: string; title?: string; footer?: string; onChange: (at: number) => void }) {
  // With a `min` nothing that has passed can stay picked: it stands on today.
  const day = min === undefined ? daysAhead(at, now, tz) : Math.max(0, daysAhead(at, now, tz));
  const clock = wallClock(at, tz);
  const first = min === undefined ? undefined : wallClock(min, tz);
  const days = Array.from({ length: 7 }, (_, i) => ({ value: String(i), label: i === 0 ? t('feed.range.tonight') : i === 1 ? t('feed.range.tomorrow') : formatDay(atOn(now, tz, i, 12)) }));
  const pick = (on: number, h: number, m: number) => {
    const next = atOn(now, tz, on, h, m);
    onChange(min === undefined ? next : Math.max(next, min));
  };
  return (
    <Section title={title} footer={footer}>
      {/* The strip pads its days itself; this is the row's inset from the card's edge. */}
      <View style={{ padding: space.sm }}>
        <DayStrip options={days} value={String(day)} onChange={(d) => pick(Number(d), clock.h, clock.min)} label={t('planPlace.day')} />
      </View>
      <DateTimeField
        mode="time"
        label={timeLabel}
        // The field speaks device time, the plan city time: hand it the city's hour and minute, and read them back the same way.
        value={new Date(now).setHours(clock.h, clock.min, 0, 0)}
        onChange={(ms) => pick(day, new Date(ms).getHours(), new Date(ms).getMinutes())}
        min={first && day === 0 ? new Date(now).setHours(first.h, first.min, 0, 0) : undefined}
      />
    </Section>
  );
}
