import test from 'node:test';
import assert from 'node:assert/strict';
import { initialSelection } from './workspace-layout.js';

test('route takes precedence, only desktop restores a valid library selection', () => {
  const rows = [{id:'a'}, {id:'b'}];
  for (const split of [true,false]) {
    assert.equal(initialSelection(rows,'#question/a','b',split),rows[0]);
    assert.equal(initialSelection([],'#question/a','b',split),null);
  }
  assert.equal(initialSelection(rows,'','b',false),null);
  assert.equal(initialSelection(rows,'','b',true),rows[1]);
  assert.equal(initialSelection(rows,'','missing',true),rows[0]);
});
