// Scrapes real Chemnitz venues from OpenStreetMap (Overpass) into convex/data/chemnitz-places.json.
// Run: node scripts/scrape-places.mjs   (data © OpenStreetMap contributors, ODbL)
import { writeFileSync } from 'node:fs';
import { fromCommons } from '../convex/lib/stock.ts';

const Q = `[out:json][timeout:90];area["name"="Chemnitz"]["boundary"="administrative"]["admin_level"="6"]->.a;
nwr(area.a)[name][~"^(amenity|leisure|tourism)$"~"^(bar|pub|biergarten|nightclub|cafe|theatre|cinema|arts_centre|community_centre|bowling_alley|escape_game|sports_centre|climbing|ice_rink|swimming_pool|museum|gallery|zoo|theme_park|miniature_golf|amusement_arcade)$"];
out center tags;`;

const MAP = {
  bar: ['bar'], pub: ['bar'], biergarten: ['bar', 'beergarden'], nightclub: ['club'], cafe: ['cafe'],
  theatre: ['culture'], cinema: ['culture'], arts_centre: ['culture'], community_centre: ['culture'], museum: ['culture'], gallery: ['culture'],
  bowling_alley: ['activity'], escape_game: ['activity', 'games'], amusement_arcade: ['games'], miniature_golf: ['activity'], zoo: ['activity'], theme_park: ['activity'],
  sports_centre: ['sport'], climbing: ['sport'], ice_rink: ['sport'], swimming_pool: ['sport'],
};

let elements;
for (const host of ['overpass-api.de/api', 'overpass.kumi.systems/api', 'overpass.private.coffee/api']) {
  const res = await fetch(`https://${host}/interpreter`, { method: 'POST', body: 'data=' + encodeURIComponent(Q), headers: { 'User-Agent': 'mitda-seed/1.0' }, signal: AbortSignal.timeout(100_000) }).catch(() => null);
  if (res?.ok) { ({ elements } = await res.json()); break; }
  console.warn(host, res?.status ?? 'network');
}
if (!elements) throw new Error('all Overpass mirrors failed');

const out = [];
const seen = new Set();
for (const e of elements) {
  const t = e.tags, lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon;
  const kind = t.amenity ?? t.leisure ?? t.tourism;
  const key = `${t.name}|${lat?.toFixed(3)}|${lng?.toFixed(3)}`;
  if (!lat || !MAP[kind] || seen.has(key)) continue;
  seen.add(key);
  const street = t['addr:street'] && `${t['addr:street']}${t['addr:housenumber'] ? ' ' + t['addr:housenumber'] : ''}`;
  const place = [t['addr:postcode'], t['addr:city'] ?? 'Chemnitz'].filter(Boolean).join(' ');
  const outdoor = kind === 'biergarten' || kind === 'miniature_golf' || kind === 'zoo' || kind === 'theme_park' || t.outdoor_seating === 'yes';
  out.push({
    osm: `${e.type}/${e.id}`,
    name: t.name,
    lat, lng,
    address: street ? `${street}, ${place}` : place,
    categories: MAP[kind],
    setting: kind === 'biergarten' || kind === 'miniature_golf' || kind === 'zoo' ? 'outdoor' : outdoor ? 'mixed' : 'indoor',
    // OSM has no such data; guessed from the category: not a bar or club = alcohol-free options, calm places also suit going alone.
    tags: [
      ...(t.fee === 'no' ? ['free'] : []),
      ...(MAP[kind].some((c) => ['cafe', 'culture', 'sport', 'activity', 'games'].includes(c)) ? ['alcohol_free_friendly'] : []),
      ...(MAP[kind].some((c) => ['cafe', 'culture', 'sport'].includes(c)) ? ['solo'] : []),
    ],
  });
}
// No street in OSM: reverse-geocode (Nominatim policy: 1 request/second).
for (const p of out.filter((p) => !/^[^,\d]+ \d/.test(p.address))) {
  const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat=${p.lat}&lon=${p.lng}`, { headers: { 'User-Agent': 'mitda-seed/1.0' }, signal: AbortSignal.timeout(15_000) }).catch(() => null);
  const a = r?.ok ? (await r.json()).address : null;
  const road = a?.road ?? a?.pedestrian ?? a?.footway;
  if (road) p.address = `${road}${a.house_number ? ' ' + a.house_number : ''}, ${[a.postcode, 'Chemnitz'].join(' ')}`;
  await new Promise((r) => setTimeout(r, 1100));
}
// A real photo of the venue: a CC BY / CC0 / public-domain Commons file geotagged within 40 m. Venues without one keep the generic stock photo.
for (const p of out) {
  const q = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2', generator: 'geosearch', ggsnamespace: '6', ggsradius: '40', ggslimit: '10',
    ggscoord: `${p.lat}|${p.lng}`, prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '1024',
    iiextmetadatafilter: 'License|LicenseShortName|LicenseUrl|Artist|ObjectName',
  });
  const r = await fetch(`https://commons.wikimedia.org/w/api.php?${q}`, { headers: { 'User-Agent': 'mitda-seed/1.0' }, signal: AbortSignal.timeout(15_000) }).catch(() => null);
  const photo = r?.ok ? fromCommons(await r.json())[0] : null;
  if (photo) p.stockImage = photo;
  await new Promise((r) => setTimeout(r, 300));
}
console.log(out.filter((p) => p.stockImage).length, 'places with their own photo');
out.sort((a, b) => a.name.localeCompare(b.name, 'de'));
writeFileSync(new URL('../convex/data/chemnitz-places.json', import.meta.url), JSON.stringify(out, null, 1));
console.log(out.length, 'places');
