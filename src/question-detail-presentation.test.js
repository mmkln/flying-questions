import assert from 'node:assert/strict';
import test from 'node:test';

import {
  DETAIL_CONTEXT_MODE,
  DETAIL_STATE,
  getQuestionDetailPresentation,
} from './question-detail-presentation.js';

function questionWith(status, latestRun = null, researchNote = '') {
  return {
    id: 'question-id',
    text: 'What should I research?',
    workflow: status
      ? { status, latest_run: latestRun, research_note: researchNote }
      : null,
  };
}

test('presents an unqueued question as ready for research', () => {
  const presentation = getQuestionDetailPresentation(questionWith(null));

  assert.equal(presentation.state, DETAIL_STATE.READY_FOR_RESEARCH);
  assert.equal(presentation.title, 'Create a research draft');
  assert.equal(
    presentation.description,
    'Review it before saving anything as an answer.',
  );
  assert.equal(presentation.contextMode, DETAIL_CONTEXT_MODE.EDITABLE);
  assert.deepEqual(presentation.primaryAction, {
    action: 'queue',
    label: 'Дослідити з ШІ',
  });
});

test('presents queued and in-progress workflow states without a draft', () => {
  const queued = getQuestionDetailPresentation(questionWith('queued'));
  const inProgress = getQuestionDetailPresentation(questionWith('in_progress'));

  assert.equal(queued.state, DETAIL_STATE.QUEUED);
  assert.equal(queued.title, 'Питання в черзі');
  assert.equal(queued.contextMode, DETAIL_CONTEXT_MODE.HIDDEN);
  assert.equal(inProgress.state, DETAIL_STATE.IN_PROGRESS);
  assert.equal(inProgress.title, 'Готуємо чернетку');
});

test('shows saved research context only as a summary after queuing', () => {
  const presentation = getQuestionDetailPresentation(
    questionWith('queued', null, 'Use evidence published after 2020.'),
  );

  assert.equal(presentation.contextMode, DETAIL_CONTEXT_MODE.SUMMARY);
  assert.equal(presentation.primaryAction, undefined);
});

test('shows selected thoughts as research context even without a written note', () => {
  const question = questionWith('queued');
  question.workflow.context_thoughts = [{
    id: 'thought-id',
    text: 'A related observation.',
    kind: 'observation',
  }];

  assert.equal(
    getQuestionDetailPresentation(question).contextMode,
    DETAIL_CONTEXT_MODE.SUMMARY,
  );
});

test('lets a failed question be retried without losing its context', () => {
  const presentation = getQuestionDetailPresentation(questionWith('failed'));

  assert.equal(presentation.state, DETAIL_STATE.FAILED);
  assert.equal(presentation.title, 'Не вдалося завершити дослідження');
  assert.equal(presentation.contextMode, DETAIL_CONTEXT_MODE.EDITABLE);
  assert.equal(presentation.primaryAction.label, 'Спробувати ще');
});

test('opens the draft immediately with read-only context and an explicit save', () => {
  const question = questionWith('draft_ready', { id: 'run-id', draft: 'Answer' });
  const result = getQuestionDetailPresentation(question);
  assert.equal(result.state, DETAIL_STATE.REVIEW_DRAFT);
  assert.equal(result.contextMode, DETAIL_CONTEXT_MODE.SUMMARY);
  assert.deepEqual(result.primaryAction, { action: 'create-answer', label: 'Зберегти в Notes' });
});

test('legacy saved answers are readable without another save action', () => {
  const result = getQuestionDetailPresentation(questionWith('closed', {
    answer: { id: 'answer-id', text: 'A saved answer.' },
  }));
  assert.equal(result.state, DETAIL_STATE.ANSWER);
  assert.equal(result.primaryAction, null);
});

test('opens a Majom Note instead of rendering a remote answer as a thought', () => {
  const question = questionWith('closed', {
    answer_note_id: 'note-id',
  });
  const presentation = getQuestionDetailPresentation(question);

  assert.equal(presentation.state, DETAIL_STATE.ANSWER_SAVED);
  assert.equal(presentation.answerNoteId, 'note-id');
  assert.deepEqual(presentation.primaryAction, {
    action: 'open-answer-note',
    label: 'Відкрити в Notes',
  });
});
