import test from 'node:test';
import assert from 'node:assert/strict';
import { initialSelection } from './workspace-layout.js';

test('only an explicit valid deep link opens the workspace', () => {
  const rows = [{id:'a'}, {id:'b'}];
  assert.equal(initialSelection(rows,'#question/a'),rows[0]);
  assert.equal(initialSelection(rows,'#question/missing'),null);
  assert.equal(initialSelection(rows,''),null);
});
