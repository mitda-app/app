import { useState } from 'react';
import { View } from 'react-native';

import { metersApart } from '@convex/lib/town';
import { Chip } from '@/components/chip';
import { Field } from '@/components/form';
import { Message } from '@/components/screen-state';
import { Sheet, useGoBack } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { setCity, useCity } from '@/hooks/use-city';
import { useNear } from '@/hooks/use-near';
import { t } from '@/i18n';

import { chips, Group } from './filter-sheet';
import { originOf, placeIn, setPlace, STEPS_KM, useFilters, type Place } from './filters';

// How many towns show before searching: the city and the nearest ones.
const NEARBY = 6;
const MAX_HITS = 8;
// Shorter than this, a search without a hit is still being typed: no "not here yet" for "Fr".
const MIN_MISS = 3;

/** "Frankenberg/Sa." and "frankenberg" meet: case, accents and ß don't matter. */
const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .trim();

/**
 * Where (/place), opened by the pin next to the filter button: the whole region, a distance (from the viewer when they
 * are near, else from the city), the nearest towns, or a search over every region's towns. Only towns with something
 * listed are offered (`listed`). A town in another region
 * switches the region. A search with no hit gets a friendly "not here yet". A pick applies and closes.
 */
export function PlaceSheet() {
  const filters = useFilters();
  const close = useGoBack();
  const { slug, city, cities } = useCity();
  const { from } = useNear();
  const [query, setQuery] = useState('');
  const place = placeIn(filters, slug);
  const towns = !!city?.towns.some((x) => x.listed !== false);
  const same = (a: Place | undefined, b: Place | undefined) => JSON.stringify(a) === JSON.stringify(b);
  // Without towns the whole region is its city, so the city's chip is the current place.
  const current = (x: Place) => same(x, place) || (!place && !towns && same(x, { slug, id: null }));
  const pick = (next: Place | undefined) => {
    if (next && next.slug !== slug) setCity(next.slug);
    setPlace(!next || current(next) ? undefined : next);
    close();
  };

  const q = fold(query);
  // Only where something is listed: a town with nothing on is never an option.
  const all = (cities ?? []).flatMap((c) =>
    [{ name: c.name, listed: c.listed, place: { slug: c.slug, id: null } as Place }, ...c.towns.map((x) => ({ name: x.name, listed: x.listed, place: { slug: c.slug, id: x._id } as Place }))].filter(
      (x) => x.listed !== false,
    ),
  );
  // Names that start with it first, then ones that contain it ("Oberfrohna" finds Limbach-Oberfrohna).
  const hits = q
    ? [...all.filter((x) => fold(x.name).startsWith(q)), ...all.filter((x) => !fold(x.name).startsWith(q) && fold(x.name).includes(q))].slice(0, MAX_HITS)
    : [];

  const origin = city ? originOf(city, from) : undefined;
  const around = !city ? '' : origin === city ? t('filter.aroundCity', { city: city.name }) : from?.home ? t('filter.aroundHome') : t('filter.aroundYou');
  const nearby = city && origin
    ? [{ _id: null, name: city.name, lat: city.lat, lng: city.lng, listed: city.listed }, ...city.towns]
        .filter((x) => x.listed !== false || (place && 'id' in place && place.id === x._id))
        .map((x) => ({ ...x, m: metersApart(origin, x) }))
        .sort((a, b) => a.m - b.m)
        // The picked town stays in the list even when it isn't among the nearest.
        .filter((x, i) => i < NEARBY || (place && 'id' in place && place.id === x._id))
    : [];

  const regions = all.filter((x) => 'id' in x.place && x.place.id === null);
  const chip = (x: (typeof all)[number]) => (
    <Chip key={`${x.place.slug}:${'id' in x.place ? x.place.id : ''}`} label={x.name} selected={current(x.place)} onPress={() => pick(x.place)} />
  );

  return (
    <Sheet title={t('filter.placeTitle')}>
      <Field flush hideLabel icon="search" label={t('filter.placeSearch')} value={query} onChangeText={setQuery} placeholder={t('filter.placeSearchHint')} autoCapitalize="words" />
      {hits.length > 0 ? (
        <View style={chips}>{hits.map(chip)}</View>
      ) : q.length >= MIN_MISS ? (
        <Message icon="shovel-sand" title={t('filter.soonTitle', { query: query.trim() })} body={t('filter.soonBody')} />
      ) : !city ? null : !towns && regions.every((x) => x.place.slug === slug) ? (
        // Nothing to narrow to and nowhere else to go: say so instead of a choice of one.
        <ThemedText tone="secondaryLabel">{t('filter.onlyCity', { city: city.name })}</ThemedText>
      ) : !towns ? (
        // No towns to narrow to: the regions there are, this one picked.
        <Group title={t('filter.regions')}>
          <View style={chips}>{regions.map(chip)}</View>
        </Group>
      ) : (
        <>
          <Group title={around}>
            <View style={chips}>
              <Chip label={t('filter.anywhere')} selected={!place} onPress={() => pick(undefined)} />
              {STEPS_KM.map((km) => (
                <Chip key={km} label={t('filter.within', { km })} selected={same(place, { slug, km })} onPress={() => pick({ slug, km })} />
              ))}
            </View>
          </Group>
          <Group title={t('filter.nearby')}>
            <View style={chips}>
              {nearby.map((x) => (
                <Chip key={x._id ?? ''} label={x.name} selected={same(place, { slug, id: x._id })} onPress={() => pick({ slug, id: x._id })} />
              ))}
            </View>
          </Group>
        </>
      )}
    </Sheet>
  );
}
