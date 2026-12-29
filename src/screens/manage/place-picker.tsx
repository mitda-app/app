import { useQuery } from 'convex/react';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Field, ListRow } from '@/components/form';
import { Appear } from '@/components/motion';
import { useKept } from '@/hooks/use-kept';
import { useRested } from '@/hooks/use-rested';
import { t } from '@/i18n';

export type Picked = { _id: Id<'places'>; name: string };

/** The Places a typed name finds; `search` is what the field shows. */
export function usePlaceSearch() {
  const [search, setSearch] = useState('');
  const q = useRested(search); // the last hits stay while the next ones come
  const on = q.length >= 2;
  const hits = useKept(useQuery(api.adminContent.places, on ? { search: q } : 'skip'), on);
  return { search, setSearch, hits: on && search.trim().length >= 2 ? (hits ?? []) : [] };
}

/** Search the city's places by name; the pick is one row, tapped to clear. Also the source form's place. */
export function PlacePicker({ cityId, value, onChange }: { cityId: Id<'cities'>; value: Picked | null; onChange: (place: Picked | null) => void }) {
  const { search, setSearch, hits } = usePlaceSearch();
  if (value) return <ListRow icon="place" title={value.name} subtitle={t('manage.admin.finds.placeClear')} onPress={() => onChange(null)} />;
  return (
    <>
      <Field label={t('manage.admin.finds.placeSearch')} value={search} onChangeText={setSearch} autoCapitalize="none" maxLength={60} />
      {hits
        .filter((p) => p.cityId === cityId)
        .slice(0, 5)
        .map((p) => (
          <Appear key={p._id}>
            <ListRow
              icon="place"
              title={p.name}
              subtitle={p.address}
              onPress={() => {
                onChange({ _id: p._id, name: p.name });
                setSearch('');
              }}
            />
          </Appear>
        ))}
    </>
  );
}
