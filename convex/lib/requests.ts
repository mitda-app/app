// Join requests (docs/tech/MANAGE.md "Public join form"). Pure, so node:test loads it.

type Listed = { _id: string; cityId: string; name: string; address: string; status: string };

const plain = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]/g, '');

/** A published place in the city with the request's name, ignoring case, accents and punctuation. */
export function sameName<P extends Listed>(places: P[], cityId: string, name: string) {
  const want = plain(name);
  const hit = want.length >= 3 && places.find((p) => p.cityId === cityId && p.status === 'published' && plain(p.name) === want);
  return hit ? { placeId: hit._id as P['_id'], name: hit.name, address: hit.address } : undefined;
}
