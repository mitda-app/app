/// <reference types="node" />
// Run: node --test src/utils/scrub-url.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { scrubUrl } from './scrub-url.ts';

test('tokens and query go, the route stays', () => {
  assert.equal(scrubUrl('https://mitda.de/v/Ab3_x-9QrStUvWxYz12?from=link#top'), 'https://mitda.de/v/:id');
  assert.equal(scrubUrl('https://mitda.de/e/kd7abc123def456ghi789jkl012mno34'), 'https://mitda.de/e/:id');
  assert.equal(scrubUrl('https://mitda.de/hallo'), 'https://mitda.de/hallo');
});
