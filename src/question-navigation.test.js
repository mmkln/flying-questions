import test from 'node:test';
import assert from 'node:assert/strict';
import { getQuestionNavigation } from './question-navigation.js';

test('navigation follows filtered order without wrapping or guessing missing selections', () => {
  const items = [{id:'b'}, {id:'a'}];
  assert.equal(getQuestionNavigation(items, 'b').next, items[1]);
  assert.equal(getQuestionNavigation(items, 'a').previous, items[0]);
  assert.equal(getQuestionNavigation(items, 'a').next, null);
  assert.equal(getQuestionNavigation(items, 'b').previous, null);
  for (const list of [items, []]) {
    const nav = getQuestionNavigation(list, 'removed');
    assert.equal(nav.next, null);
    assert.equal(nav.previous, null);
  }
});
