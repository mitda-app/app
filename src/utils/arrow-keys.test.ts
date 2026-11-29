/// <reference types="node" />
// Run: node --test src/utils/arrow-keys.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { arrowFocus } from './arrow-keys.ts';

// Three items in a list; `focused` is the one the document has.
function setup(focused: number) {
  const items = [0, 1, 2].map((i) => ({ i, focus: () => (state.focused = i), contains: (el: unknown) => el === items[i] }));
  const state = { focused, moved: -1, prevented: false };
  (globalThis as { document?: unknown }).document = {
    get activeElement() {
      return items[state.focused];
    },
  };
  const press = (key: string, axis: 'x' | 'y' = 'y') =>
    arrowFocus({ key, currentTarget: { querySelectorAll: () => items }, preventDefault: () => (state.prevented = true) }, '[role=x]', axis, (i) => (state.moved = i));
  return { state, press };
}

test('arrows move along the axis and wrap at the ends', () => {
  const { state, press } = setup(0);
  press('ArrowDown');
  assert.equal(state.focused, 1);
  press('ArrowUp');
  press('ArrowUp');
  assert.equal(state.focused, 2);
  assert.equal(state.moved, 2);
});

test('Home and End jump; keys of the other axis pass through', () => {
  const { state, press } = setup(1);
  press('End');
  assert.equal(state.focused, 2);
  press('Home');
  assert.equal(state.focused, 0);
  state.prevented = false;
  press('ArrowRight');
  assert.equal(state.focused, 0);
  assert.equal(state.prevented, false);
});

test('from outside the list the first step lands on an end', () => {
  const down = setup(-1);
  down.press('ArrowDown');
  assert.equal(down.state.focused, 0);
  const up = setup(-1);
  up.press('ArrowUp');
  assert.equal(up.state.focused, 2);
});
