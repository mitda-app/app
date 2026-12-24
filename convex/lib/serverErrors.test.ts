/// <reference types="node" />
// Run: node --test convex/lib/serverErrors.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { envelope, errorLine, eventsOf, framesOf, isError, parseDsn } from './serverErrors.ts';

const STACK = 'Uncaught TypeError: Cannot read properties of undefined\n    at pick (../convex/lib/deals.ts:12:7)\n    at async handler (../convex/feed.ts:300:15)\n';

test('the DSN: where to and with which key', () => {
  assert.deepEqual(parseDsn('https://abc123@reporting.example.app/1'), { url: 'https://reporting.example.app/api/1/envelope/', key: 'abc123' });
  assert.deepEqual(parseDsn('https://abc@host.app/errors/7'), { url: 'https://host.app/errors/api/7/envelope/', key: 'abc' });
  assert.equal(parseDsn(''), null);
  assert.equal(parseDsn('https://host.app/1'), null);
});

test('nothing a person typed is kept', () => {
  assert.equal(errorLine('Uncaught Error: no user lena@example.org'), 'Error: no user :mail');
  assert.equal(errorLine('Uncaught ArgumentValidationError: Object is missing the required field `name`.\n\nObject: {email: "lena@example.org"}'), 'ArgumentValidationError: Object is missing the required field ….');
  assert.ok(!errorLine(`SyntaxError: Unexpected token 'L', "Lena, 0371"... is not valid JSON`).includes('Lena'));
  assert.equal(errorLine('Error: gone k57a9x2m4n6p8q0r1s3tabcdefgh and +49 371 123456'), 'Error: gone :id and :number');
});

test('refusals and the wrapper of a job are no errors', () => {
  assert.equal(isError({ identifier: 'plans.js:vote', error: 'Uncaught ConvexError: rate limited\n  at x' }), false);
  assert.equal(isError({ identifier: 'jobs.js:run', error: STACK }), false);
  assert.equal(isError({ identifier: 'feed.js:list', error: null }), false);
  assert.equal(isError({ identifier: 'feed.js:list', error: STACK }), true);
});

test('one event per function and message, with its stack', () => {
  const list = eventsOf([{ identifier: 'feed.js:list', udfType: 'Query', error: STACK, timestamp: 5 }, { identifier: 'feed:list', udfType: 'Query', error: STACK }, { identifier: 'a:b', error: 'boom' }], 'production');
  assert.equal(list.length, 2);
  assert.equal(list[0].extra.times, 2);
  assert.equal(list[0].transaction, 'feed:list');
  assert.equal(list[0].exception.values[0].type, 'TypeError');
  assert.deepEqual(list[1].exception.values[0], { type: 'Error', value: 'boom' });
  assert.deepEqual(framesOf(STACK).map((f) => [f.function, f.filename, f.lineno]), [['handler', '../convex/feed.ts', 300], ['pick', '../convex/lib/deals.ts', 12]]);
});

test('the envelope: three lines of JSON', () => {
  const [event] = eventsOf([{ identifier: 'a:b', error: 'boom' }], 'development');
  const lines = envelope(event, 'f'.repeat(32)).split('\n').map((l) => JSON.parse(l));
  assert.equal(lines.length, 3);
  assert.equal(lines[2].event_id, lines[0].event_id);
});
