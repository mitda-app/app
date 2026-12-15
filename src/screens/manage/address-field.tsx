import { useAction } from 'convex/react';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Spot } from '@convex/lib/transit';
import { Field, ListRow } from '@/components/form';
import { Appear } from '@/components/motion';
import { useCity } from '@/hooks/use-city';
import { guestToken } from '@/utils/guest';

const MIN = 3;
const MAX_HITS = 4;

/**
 * An address field that offers matching addresses while typing (the home picker's search, leaning toward the city);
 * a tap fills the field with "street number, town". Typing on is always allowed: where the search knows nothing
 * (outside the timetable's area, offline), it is a plain field. `onPick` gets the picked address's position, and null
 * once the text is typed over (the position was the picked address's).
 */
export function AddressField({
  label,
  value,
  onChangeText,
  onPick,
  placeholder,
  maxLength = 200,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  onPick?: (spot: { lat: number; lng: number } | null) => void;
  placeholder?: string;
  maxLength?: number;
}) {
  const search = useAction(api.transit.search);
  const { city } = useCity();
  const [hits, setHits] = useState<{ q: string; spots: Spot[] }>();
  // The text nobody has to look up: what the form started with, or what was just picked.
  const [settled, setSettled] = useState(value);
  const q = value.trim();
  const asking = q.length >= MIN && value !== settled;
  const lat = city?.lat;
  const lng = city?.lng;

  useEffect(() => {
    if (!asking) return;
    let live = true;
    // Wait for a pause in typing: one search per word, not per letter.
    const timer = setTimeout(() => {
      search({
        text: q,
        near: lat != null && lng != null ? { lat, lng } : undefined,
        guestToken: guestToken(),
      })
        .catch(() => [])
        .then(
          (spots) =>
            live &&
            setHits({
              q,
              spots: spots.filter((s) => s.kind === 'address').slice(0, MAX_HITS),
            }),
        );
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [asking, q, search, lat, lng]);

  const pick = (s: Spot) => {
    const text = s.area ? `${s.name}, ${s.area}` : s.name;
    setSettled(text);
    onChangeText(text);
    onPick?.({ lat: s.lat, lng: s.lng });
  };
  const type = (text: string) => {
    onChangeText(text);
    onPick?.(null);
  };

  return (
    <View>
      <Field label={label} value={value} onChangeText={type} placeholder={placeholder} autoComplete="street-address" maxLength={maxLength} />
      {asking && hits?.q === q
        ? hits.spots.map((s) => (
            // They come and go with the typing: each fades, what is below glides.
            <Appear key={`${s.name}|${s.area}`}>
              <ListRow icon="place" title={s.name} subtitle={s.area || undefined} accessory="add" onPress={() => pick(s)} />
            </Appear>
          ))
        : null}
    </View>
  );
}
