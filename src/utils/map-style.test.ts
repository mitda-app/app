/// <reference types="node" />
// Run: node --test src/utils/map-style.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';

import { buildMapStyle } from './map-style.ts';

const palette = new Proxy({}, { get: () => '#808080' }) as never;

test('the base map is a valid MapLibre style', () => {
  assert.deepEqual(validateStyleMin(buildMapStyle(palette)), []);
});
