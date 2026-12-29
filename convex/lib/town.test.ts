/// <reference types="node" />
// Run: node --test convex/lib/town.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { metersBetween } from '../../src/utils/near.ts';
import { localityOf, nearestRegion, townOf } from './town.ts';

const towns = [{ name: 'Frankenberg/Sa.' }, { name: 'Limbach-Oberfrohna' }, { name: 'Flöha' }, { name: 'Neukirchen/Erzgeb.' }];

test('reads the locality after the postcode', () => {
  assert.equal(localityOf('Markt 1, 09669 Frankenberg/Sa.'), 'Frankenberg/Sa.');
  assert.equal(localityOf('Straße der Nationen 33, 09111 Chemnitz'), 'Chemnitz');
  assert.equal(localityOf('Am Schloßteich'), null);
});

test('matches a town however the address spells it', () => {
  assert.equal(townOf('Markt 1, 09669 Frankenberg', towns)?.name, 'Frankenberg/Sa.');
  assert.equal(townOf('Markt 1, 09669 Frankenberg/Sa.', towns)?.name, 'Frankenberg/Sa.');
  assert.equal(townOf('Hauptstr. 2, 09212 Limbach-Oberfrohna OT Kändler', towns)?.name, 'Limbach-Oberfrohna');
  assert.equal(townOf('Bahnhofstr. 1, 09557 Floha', towns)?.name, 'Flöha');
  assert.equal(townOf('Weg 3, 09221 Neukirchen (Erzgeb.)', towns)?.name, 'Neukirchen/Erzgeb.');
});

test('the city itself and unknown places are no town', () => {
  assert.equal(townOf('Straße der Nationen 33, 09111 Chemnitz', towns), undefined);
  assert.equal(townOf('Markt 5, 08056 Zwickau', towns), undefined);
  assert.equal(townOf('no postcode', towns), undefined);
});

test('nearest region counts its towns', () => {
  const chemnitz = { slug: 'chemnitz', lat: 50.83, lng: 12.92, towns: [{ lat: 50.91, lng: 13.04 }] };
  const leipzig = { slug: 'leipzig', lat: 51.34, lng: 12.37, towns: [] };
  assert.equal(nearestRegion({ lat: 50.92, lng: 13.05 }, [leipzig, chemnitz])?.slug, 'chemnitz');
  assert.equal(nearestRegion({ lat: 51.3, lng: 12.4 }, [chemnitz, leipzig])?.slug, 'leipzig');
  assert.equal(nearestRegion({ lat: 0, lng: 0 }, []), undefined);
  assert.ok(Math.abs(metersBetween({ lat: 50.83, lng: 12.92 }, { lat: 51.34, lng: 12.37 }) - 68_000) < 3_000);
});
