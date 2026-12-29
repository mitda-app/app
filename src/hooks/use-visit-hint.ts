import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { AppState } from "react-native";

import { api } from "@convex/_generated/api";
import { wasAway, wasNear } from "@convex/lib/visits";
import { useNear } from "@/hooks/use-near";
import { queryClock } from "@/utils/clock";
import type { Site } from "@/utils/near";

/**
 * Records one of the signs only the device knows for "Wie war's?" (docs/tech/VISITS.md): 'calendar' (the person
 * tapped "In den Kalender"), 'near' or 'away'. Undefined signed out: a guest's hint has nobody to belong to. Best effort.
 */
export function useVisitHint() {
  const { isAuthenticated } = useConvexAuth();
  const hint = useMutation(api.visits.hint);
  return isAuthenticated
    ? (eventId: string, kind: "calendar" | "near" | "away") =>
        void hint({ eventId, kind }).catch(() => {})
    : undefined;
}

// Once per event, kind and app session.
const noted = new Set<string>();

/**
 * The location hint, on an open event page: the phone is at the place while the event runs. Decided here; what is sent
 * is "was near event X", never the position. Uses only a position the device already has (`useNear`): it never asks
 * for the permission, and without one nothing happens.
 */
export function useNearHint(event: {
  _id: string;
  startsAt: number;
  endsAt?: number | null;
  place: (Omit<Site, "lat" | "lng"> & { lat?: number; lng?: number }) | null;
}) {
  const { pos } = useNear();
  const hint = useVisitHint();
  const { _id, startsAt, endsAt, place } = event;
  useEffect(() => {
    if (
      !hint ||
      !pos ||
      noted.has(`${_id}|near`) ||
      typeof place?.lat !== "number" ||
      typeof place.lng !== "number"
    )
      return;
    if (
      !wasNear(
        { startsAt, endsAt },
        { ...place, lat: place.lat, lng: place.lng },
        pos,
        Date.now(),
      )
    )
      return;
    noted.add(`${_id}|near`);
    hint(_id, "near");
  }, [hint, pos, _id, startsAt, endsAt, place]);
}

const QUARTER = 15 * 60_000;
const quarter = () => queryClock(Date.now(), QUARTER);

/**
 * The same check for everything the person has a sign for tonight (`visits.tonight`: saved, planned, a round), on every
 * return to the app: at the place is 'near', clearly elsewhere in the first half is 'away' (the card is not shown).
 * Only with a position the device already has; it never asks. Mounted once, at the root.
 */
export function useTonightHint() {
  const { pos } = useNear();
  const hint = useVisitHint();
  // By the quarter hour, so the query stays cached; again on every return, when `useNear` reads the position again.
  const [now, setNow] = useState(quarter);
  useEffect(() => {
    const sub = AppState.addEventListener(
      "change",
      (s) => s === "active" && setNow(quarter()),
    );
    return () => sub.remove();
  }, []);
  const events = useQuery(api.visits.tonight, hint && pos ? { now } : "skip");
  useEffect(() => {
    if (!hint || !pos || !events) return;
    const at = Date.now();
    for (const event of events) {
      const kind = wasNear(event, event.place, pos, at)
        ? "near"
        : wasAway(event, event.place, pos, at)
          ? "away"
          : null;
      if (!kind || noted.has(`${event.eventId}|${kind}`)) continue;
      noted.add(`${event.eventId}|${kind}`);
      hint(event.eventId, kind);
    }
  }, [hint, pos, events]);
}
