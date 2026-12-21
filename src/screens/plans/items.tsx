import { useQueries } from 'convex/react';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { HOUR } from '@convex/lib/time';
import { Media } from '@/components/media';
import { colors, radius, space } from '@/constants/theme';
import { queryClock } from '@/utils/clock';
import { formatShort } from '@/utils/format';
import type { Crop } from '@/utils/photo-fit';
import { planFace, planKinds, usePlanTray } from '@/utils/plan-tray';

/** One pick in the plan tray, ready to draw. `gone`: taken down since it was picked. */
export type PlanItem = { id: string; kind: 'event' | 'place'; title?: string; meta?: string; image: string | null; categories: readonly string[]; crop?: Crop | null; gone?: boolean };

type Answer = { title?: string; name?: string; startsAt?: number; place?: { name: string } | null; image?: string | null; noImage?: boolean; credit?: { license: string } | null; categories?: string[]; crop?: Crop | null };

// Takes the tray snapshot so the compiler recomputes it when the tray changes; `planKinds()` alone it caches once.
const placesIn = (tray: readonly string[]) => new Set(planKinds().placeIds.filter((id) => tray.includes(id)));

/**
 * The tray's picks in order, for the plan bar, the plan sheet and the Pläne tab. A pick made on a card brings its own
 * look (`PlanFace`), so it is there on the first frame; one made elsewhere (an event page, a menu) is asked for, from
 * the detail pages' own queries, usually cached, and shows once its answer is there.
 */
export function usePlanItems(): PlanItem[] {
  // Not compiled: the compiler swaps `useMemo` for its own cache, which did not keep `queries` the same object (see below).
  'use no memo';
  const tray = usePlanTray();
  const isPlace = placesIn(tray);
  // places.get takes a clock (for upcoming events these rows don't show); by the hour, as on Pläne, so it stays cached.
  const [now] = useState(Date.now);
  const hour = queryClock(now, HOUR);
  // Memoized by hand: `useQueries` sets state during render whenever this object is a new one, so an unmemoized one
  // loops ("Too many re-renders"). `isPlace` follows from the tray.
  const queries = useMemo(
    () =>
      Object.fromEntries(
        tray.filter((id) => !planFace(id)).map((id) => [id, isPlace.has(id) ? { query: api.places.get, args: { id, now: hour } } : { query: api.events.get, args: { id } }]),
      ) as Parameters<typeof useQueries>[0],
    [tray, hour], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const answers = useQueries(queries);
  return tray.flatMap((id): PlanItem[] => {
    const kind = isPlace.has(id) ? ('place' as const) : ('event' as const);
    const face = planFace(id);
    const meta = (startsAt?: number, where?: string | null) => (kind === 'event' && startsAt != null ? [formatShort(startsAt), where].filter(Boolean).join(' · ') : undefined);
    if (face) return [{ id, kind, title: face.title, meta: meta(face.startsAt, face.placeName), image: face.image, categories: face.categories, crop: face.crop }];
    const a = answers[id] as Answer | null | undefined | Error;
    if (a === undefined || a instanceof Error) return [];
    if (a === null) return [{ id, kind, image: null, categories: [], gone: true }];
    // No stock photo in a thumbnail: its licence wants the credit beside it, and there is no room (as in the feed's rows). A picture from the venue's own page (credit without a licence) shows.
    return [{ id, kind, title: a.title ?? a.name, meta: meta(a.startsAt, a.place?.name), image: a.noImage || a.credit?.license ? null : (a.image ?? null), categories: a.categories ?? [], crop: a.crop }];
  });
}

/** A pick's picture as a small square: its photo, or its category's brand art. `ring`: the surface it overlaps its neighbour on. */
export function PlanThumb({ item, size, ring }: { item: PlanItem; size: number; ring?: boolean }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ width: size, height: size, borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden' }, ring ? { borderWidth: space.xxs, borderColor: colors.surfaceRaised } : null]}>
      <Media image={item.image} crop={item.crop} kind={item.kind} seed={item.id} categories={item.categories} aspect={1} dot={false} />
    </View>
  );
}
