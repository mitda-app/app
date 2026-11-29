import { useNear } from '@/hooks/use-near';
import { t } from '@/i18n';
import { entranceFor, onSite, type Site } from '@/utils/near';
import { openInMaps } from '@/utils/share';

/** An entrance by its name, or by its number ("Eingang 2") when it has none. */
export const entranceName = (entrance: { name?: string }, index: number): string => entrance.name || t('place.entrance', { n: index + 1 });

/**
 * The way to a place, on event and place pages. A big site's address doesn't say where its ways in are: with entrances
 * the maps app opens at the one nearest to the viewer (the first one without a position). `gate` names it for the row
 * ("Eingang Nord"), unless there is only one to walk to or the viewer is already on the site.
 */
export function useRoute(place: ({ name: string; address: string } & Site) | null | undefined) {
  const { from } = useNear();
  const gates = place?.entrances ?? [];
  if (!place || !gates.length) return { gate: undefined, open: () => void (place && openInMaps(place.address)) };
  const at = entranceFor(place, from);
  const name = at.name || (gates.length > 1 ? entranceName(at, gates.indexOf(at)) : undefined);
  return {
    gate: from && !from.home && onSite(from, place) ? undefined : name,
    open: () => void openInMaps([place.name, name].filter(Boolean).join(', '), at),
  };
}
