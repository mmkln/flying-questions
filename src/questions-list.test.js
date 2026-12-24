import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getActiveFilterSummary,
  isQuestionSelected,
  shouldShowAttention,
} from './questions-list.js';

test('marks only the selected question as current', () => {
  const question = { id: 'question-a' };

  assert.equal(isQuestionSelected(question, 'question-a'), true);
  assert.equal(isQuestionSelected(question, 'question-b'), false);
  assert.equal(isQuestionSelected(question, null), false);
});

test('summarizes only the active filters in the toolbar', () => {
  assert.equal(getActiveFilterSummary({ scope: 'all', status: 'all' }), '');
  assert.equal(
    getActiveFilterSummary({ scope: 'anchored', status: 'draft_ready' }),
    'Закріплені · Чернетка готова',
  );
});

test('only All and In progress surface pending failures', () => {
  for (const status of ['all','active','draft_ready','closed','failed','queued','ready']) {
    assert.equal(shouldShowAttention({status}, {status:{failed:1}}), ['all','active'].includes(status));
    assert.equal(shouldShowAttention({status}, {status:{failed:0}}), false);
  }
});
