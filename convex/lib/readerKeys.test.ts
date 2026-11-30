/// <reference types="node" />
// Run: node --test convex/lib/readerKeys.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

test('gemini: a key at its limit hands over to the next at once, and the next read starts there', async () => {
  process.env.GEMINI_API_KEY = 'one, two'; // before the import: env is read when the module loads
  const { gemini } = await import('./reader.ts');
  const asked: string[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = (async (_url: unknown, init: { headers: Record<string, string> }) => {
    const key = init.headers['x-goog-api-key'];
    asked.push(key);
    if (key === 'one') return new Response('', { status: 429 });
    return Response.json({ steps: [{ type: 'model_output', content: [{ type: 'text', text: '{"ok":true}' }] }] });
  }) as typeof fetch;
  try {
    assert.deepEqual(await gemini('s', 'i', {}), { ok: true });
    assert.deepEqual(await gemini('s', 'i', {}), { ok: true });
    assert.deepEqual(asked, ['one', 'two', 'two']);
  } finally {
    globalThis.fetch = real;
  }
});
