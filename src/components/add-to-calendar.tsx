import { useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { endOf } from '@convex/lib/time';
import { Button } from '@/components/button';
import { useToast } from '@/components/toast';
import { useVisitHint } from '@/hooks/use-visit-hint';
import { t } from '@/i18n';
import { addToCalendar } from '@/utils/calendar';
import { trackUse } from '@/utils/funnel';
import { haptic } from '@/utils/haptics';
import { publicUrl } from '@/utils/share';

type Entry = {
  id: string;
  title: string;
  startsAt: number;
  endsAt?: number | null;
  /** Place name and address, as the calendar should show it. */
  location?: string;
  /** The page the entry links to when it is not an event's: a place that won a plan ("/p/<id>"). */
  path?: string;
  /** The venue's words, in the viewer's language: the entry's notes, before the link. */
  description?: string;
};

/**
 * "In den Kalender" as an action: one entry for one event, through the system's new-event editor (web: an .ics file).
 * Undefined for an event that is over. Events without an end count as 3 h, as everywhere.
 */
export function useAddToCalendar({ id, title, startsAt, endsAt, location, description, path = `/e/${id}` }: Entry) {
  const toast = useToast();
  const hint = useVisitHint();
  // Fixed per mount: render stays pure.
  const [now] = useState(() => Date.now());
  const end = endOf({ startsAt, endsAt });
  if (end <= now) return undefined;
  return () => {
    trackUse('calendar');
    // A sign they mean to go: "Wie war's?" asks the morning after (docs/tech/VISITS.md). Signed in only; other ids than an event's are ignored.
    hint?.(id, 'calendar');
    return addToCalendar({ id, title, startsAt, endsAt: end, location, description, url: publicUrl(path) }).then(
      // The one ending: it is in (iOS), or what to do with the file (web).
      (done) => done && toast.show(t(done)),
    ).catch(() => {
      // No form around it: a failure shows as a toast (COMPONENTS.md "Feedback").
      haptic.error();
      toast.show(t('calendar.error'));
    });
  };
}

/**
 * The same as a button (the Pläne hero). Nothing for an event that is over; the caller leaves it out for cancelled events.
 * @use "In den Kalender" as a button where a dated thing has no row for it: the Pläne hero, the winner of a vote.
 * @not A row that does the same, like the date row of an event page (`useAddToCalendar` on the `ListRow`). A calendar button hand-built from `Button`. A cancelled event: leave it out.
 * @limit `tonal` or `plain` only, never the screen's filled action.
 */
export function AddToCalendar({ variant = 'plain', style, ...entry }: Entry & { variant?: 'tonal' | 'plain'; style?: StyleProp<ViewStyle> }) {
  const add = useAddToCalendar(entry);
  return add ? <Button variant={variant} icon="calendar" label={t('calendar.add')} style={style} onPress={add} /> : null;
}
