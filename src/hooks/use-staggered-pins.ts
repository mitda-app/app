import { useEffect, useMemo, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import { stagger } from '@/constants/theme';
import { centreOut, type Pin } from '@/utils/map-pins';
import { useMapCentre } from './use-city';

/**
 * The pins to draw right now (native maps): they pop in from the centre outwards, a few more every `stagger.gap`.
 * Starts over when `play` turns true again (the tab is opened). When the set of places changes (another day or filter),
 * the pins that are in both stay where they are and only the new ones pop in; a live update to a place already shown
 * doesn't replay it. Reduce Motion: all at once.
 */
export function useStaggeredPins(pins: Pin[], play = true): Pin[] {
  const reduce = useReducedMotion();
  const centre = useMapCentre();
  const ordered = useMemo(() => centreOut(pins, centre), [pins, centre]);
  const ids = useMemo(() => ordered.map((p) => p.id).join(), [ordered]);
  const [run, setRun] = useState({ ids, play, shown: 0, kept: '' });
  const current = run.ids === ids && run.play === play;
  // The places of the last set, unless the tab was away: those stay on the map.
  const keptIds = current ? run.kept : run.play === play ? run.ids : '';
  // Reset during render, so the old pins never show for a frame under the new filter.
  if (!current) setRun({ ids, play, shown: 0, kept: keptIds });
  const shown = current ? run.shown : 0;
  const { stay, arrive } = useMemo(() => {
    const kept = new Set(keptIds.split(','));
    // Quiet Places are the map's ground, not the day's news: they are there at once, only the day's pins pop in.
    return { stay: ordered.filter((p) => p.quiet || kept.has(p.id)), arrive: ordered.filter((p) => !p.quiet && !kept.has(p.id)) };
  }, [ordered, keptIds]);
  const total = arrive.length;
  useEffect(() => {
    if (!play || reduce || shown >= total) return;
    const id = setTimeout(() => setRun((r) => ({ ...r, shown: r.shown + Math.ceil(total / stagger.pinSteps) })), stagger.gap);
    return () => clearTimeout(id);
  }, [play, reduce, shown, total, ids]);
  if (!play) return [];
  return reduce ? ordered : [...stay, ...arrive.slice(0, shown)];
}
