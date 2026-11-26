/// <reference types="node" />
// Run: node --test convex/lib/images.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cleanImageUrl } from './images.ts';

test('image links: https only, trimmed, bounded', () => {
  assert.equal(cleanImageUrl('https://example.com/a.jpg'), 'https://example.com/a.jpg');
  assert.equal(cleanImageUrl('  https://cdn.example.com/x/y.webp?w=800  '), 'https://cdn.example.com/x/y.webp?w=800');
  for (const bad of [
    undefined,
    '',
    '   ',
    'http://example.com/a.jpg',
    'javascript:alert(1)',
    'data:image/png;base64,AAAA',
    'https://example.com/a b.jpg',
    'https://localhost/a.jpg',
    'https://example.com/' + 'a'.repeat(500),
  ]) {
    assert.equal(cleanImageUrl(bad), undefined, String(bad));
  }
});
