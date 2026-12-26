import { getLatestRun, WORKFLOW_STATUS } from './question-workflow.js';

export function editorialRun(question) {
  const run = getLatestRun(question);
  const state = question.workflow?.status;
  return !run?.question_changed && [WORKFLOW_STATUS.DRAFT_READY, WORKFLOW_STATUS.CLOSED].includes(state)
    ? run : null;
}

export function questionTitle(question) {
  return editorialRun(question)?.title?.trim() || question.text;
}

export function readingMinutes(text) {
  return Math.ceil((text?.match(/\S+/gu)?.length || 0) / 200);
}

export function getQuestionDensity(text) {
  const length = text.trim().length;
  if (length <= 80) return 'short';
  if (length <= 160) return 'regular';
  return length <= 300 ? 'long' : 'extended';
}
