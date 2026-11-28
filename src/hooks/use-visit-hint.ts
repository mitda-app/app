import { useConvexAuth, useMutation } from 'convex/react';
import { useEffect } from 'react';

import { api } from '@convex/_generated/api';
import { wasNear } from '@convex/lib/visits';
import { useNear } from '@/hooks/use-near';
import type { Site } from '@/utils/near';

/**
 * Records one of the two signs only the device knows for "Wie war's?" (docs/tech/VISITS.md): 'calendar' (the person
 * tapped "In den Kalender") or 'near'. Undefined signed out: a guest's hint has nobody to belong to. Best effort.
 */
export function useVisitHint() {
  const { isAuthenticated } = useConvexAuth();
  const hint = useMutation(api.visits.hint);
  return isAuthenticated ? (eventId: string, kind: 'calendar' | 'near') => void hint({ eventId, kind }).catch(() => {}) : undefined;
}

// Once per event and app session.
const noted = new Set<string>();

/**
 * The location hint, on an open event page: the phone is at the place while the event runs. Decided here; what is sent
 * is "was near event X", never the position. Uses only a position the device already has (`useNear`): it never asks
 * for the permission, and without one nothing happens.
 */
export function useNearHint(event: { _id: string; startsAt: number; endsAt?: number | null; place: (Omit<Site, 'lat' | 'lng'> & { lat?: number; lng?: number }) | null }) {
  const { pos } = useNear();
  const hint = useVisitHint();
  const { _id, startsAt, endsAt, place } = event;
  useEffect(() => {
    if (!hint || !pos || noted.has(_id) || typeof place?.lat !== 'number' || typeof place.lng !== 'number') return;
    if (!wasNear({ startsAt, endsAt }, { ...place, lat: place.lat, lng: place.lng }, pos, Date.now())) return;
    noted.add(_id);
    hint(_id, 'near');
  }, [hint, pos, _id, startsAt, endsAt, place]);
}
