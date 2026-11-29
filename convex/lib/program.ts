// An event's programme (line-up): acts with a time and, at a festival, the name of their stage.
// Checked in convex/lib/manage.ts (`checkProgram`). Pure: no server imports.
import { HOUR } from './time.ts';

export type Slot = { title: string; startsAt: number; endsAt?: number; stage?: string };
export type ProgramDay = { day: string; stages: { stage: string | null; slots: Slot[] }[] };

/**
 * Slots by day, then by stage in the order the stages first play. `dayOf`: the caller's key for the night a time
 * belongs to (the client: its local date with the night running to 06:00), so this file needs no timezone.
 */
export function groupProgram(slots: readonly Slot[], dayOf: (ms: number) => string): ProgramDay[] {
  const days: ProgramDay[] = [];
  for (const slot of [...slots].sort((a, b) => a.startsAt - b.startsAt)) {
    const key = dayOf(slot.startsAt);
    const day = days.find((d) => d.day === key) ?? days[days.push({ day: key, stages: [] }) - 1];
    const name = slot.stage ?? null;
    const stage = day.stages.find((s) => s.stage === name) ?? day.stages[day.stages.push({ stage: name, slots: [] }) - 1];
    stage.slots.push(slot);
  }
  return days;
}

/** When an act is over: its end, else an hour in, or sooner when the next act on its stage starts. */
export function slotEnd(slot: Slot, slots: readonly Slot[]) {
  if (slot.endsAt !== undefined) return slot.endsAt;
  const next = slots.filter((s) => (s.stage ?? null) === (slot.stage ?? null) && s.startsAt > slot.startsAt).map((s) => s.startsAt);
  return Math.min(slot.startsAt + HOUR, ...next);
}

/** On stage at `now` ("Läuft gerade"). */
export const isLive = (slot: Slot, slots: readonly Slot[], now: number) => slot.startsAt <= now && now < slotEnd(slot, slots);
