// Run: node --test scripts/api-diff.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { diffApi, diffRoutes } from './api-diff.mjs';

const str = { type: 'string' };
const num = { type: 'number' };
const lit = (value) => ({ type: 'literal', value });
const args = (fields) => ({ type: 'object', value: fields });
const fn = (fields, type = 'query') => ({ 'feed:list': { type, args: args(fields) } });
const req = (fieldType) => ({ fieldType, optional: false });
const opt = (fieldType) => ({ fieldType, optional: true });
const check = (before, after) => diffApi(before, after);

test('no change, new functions and new optional args are not breaking', () => {
  const base = fn({ town: req(str) });
  assert.deepEqual(check(base, base), { breaking: [], info: [] });
  const r = check(base, { ...fn({ town: req(str), limit: opt(num) }), 'feed:more': { type: 'query', args: args({}) } });
  assert.deepEqual(r.breaking, []);
  assert.equal(r.info.length, 2);
});

test('removed, renamed or internal functions and type changes break', () => {
  assert.equal(check(fn({}), {}).breaking.length, 1);
  assert.match(check(fn({}), fn({}, 'mutation')).breaking[0], /type changed query -> mutation/);
});

test('required args that were missing or optional break', () => {
  assert.match(check(fn({}), fn({ town: req(str) })).breaking[0], /new required arg "town"/);
  assert.match(check(fn({ town: opt(str) }), fn({ town: req(str) })).breaking[0], /now required/);
});

test('an arg becoming optional is fine', () => {
  assert.deepEqual(check(fn({ town: req(str) }), fn({ town: opt(str) })).breaking, []);
});

test('validator changes break, except unions only gaining members', () => {
  assert.match(check(fn({ town: req(str) }), fn({ town: req(num) })).breaking[0], /validator changed/);
  const u = (...m) => ({ type: 'union', value: m });
  assert.deepEqual(check(fn({ m: req(u(lit('a'))) }), fn({ m: req(u(lit('a'), lit('b'))) })).breaking, []);
  assert.deepEqual(check(fn({ m: req(lit('a')) }), fn({ m: req(u(lit('a'), lit('b'))) })).breaking, []);
  assert.equal(check(fn({ m: req(u(lit('a'), lit('b'))) }), fn({ m: req(u(lit('a'))) })).breaking.length, 1);
});

test('an object arg may gain optional fields, also inside a union or an array; anything else in it breaks', () => {
  const obj = (fields) => ({ type: 'object', value: fields });
  const hours = (fields) => fn({ hours: opt({ type: 'union', value: [obj(fields), { type: 'null' }] }) });
  const week = req({ type: 'array', value: obj({ from: req(num) }) });
  assert.deepEqual(check(hours({ week }), hours({ week, unset: opt(num) })).breaking, []);
  assert.equal(check(hours({ week }), hours({ week, unset: req(num) })).breaking.length, 1);
  assert.equal(check(hours({ week, note: opt(str) }), hours({ week })).breaking.length, 1);
  assert.equal(check(hours({ week, note: opt(str) }), hours({ week, note: req(str) })).breaking.length, 1);
  assert.deepEqual(check(hours({ week }), hours({ week: req({ type: 'array', value: obj({ from: req(num), to: opt(num) }) }) })).breaking, []);
});

test('admin-only modules may break: listed, not refused', () => {
  const r = diffApi({ 'admin:queue': { type: 'query', args: args({}) }, 'adminContent:updateOrganizer': { type: 'mutation', args: args({ trusted: opt(str) }) } }, { 'adminContent:updateOrganizer': { type: 'mutation', args: args({}) } });
  assert.deepEqual(r.breaking, []);
  assert.equal(r.info.length, 2);
  assert.match(r.info[0], /admin only/);
});

test('removed args break: old clients still send them', () => {
  assert.match(check(fn({ town: opt(str) }), fn({})).breaking[0], /arg "town" removed/);
});

test('args going from any to an object break, from an object to any do not', () => {
  const any = { 'feed:list': { type: 'query', args: { type: 'any' } } };
  assert.equal(check(any, fn({})).breaking.length, 1);
  assert.deepEqual(check(fn({ town: req(str) }), any).breaking, []);
});

test('http routes: a gone route or changed method breaks, a new one is listed', () => {
  const base = ['GET /updates', 'POST /vote'];
  assert.deepEqual(diffRoutes(base, base), { breaking: [], info: [] });
  const r = diffRoutes(base, ['GET /updates', 'PUT /vote', 'GET /scan']);
  assert.deepEqual(r.breaking, ['http POST /vote: route removed, renamed or method changed']);
  assert.equal(r.info.length, 2);
  assert.deepEqual(diffRoutes([], base).breaking, []); // a baseline saved before routes were tracked
});
