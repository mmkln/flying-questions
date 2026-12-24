import { getLatestRun, WORKFLOW_STATUS } from './question-workflow.js';
import { hasResearchContext } from './research-context.js';

export const DETAIL_STATE = Object.freeze({
  READY_FOR_RESEARCH: 'ready_for_research',
  QUEUED: 'queued',
  IN_PROGRESS: 'in_progress',
  FAILED: 'failed',
  REVIEW_DRAFT: 'review_draft',
  ANSWER_SAVED: 'answer_saved',
  ANSWER: 'answer',
});

export const DETAIL_CONTEXT_MODE = Object.freeze({
  HIDDEN: 'hidden',
  EDITABLE: 'editable',
  SUMMARY: 'summary',
});

function questionHasResearchContext(question) {
  return hasResearchContext({
    note: question?.workflow?.research_note,
    thoughts: question?.workflow?.context_thoughts,
  });
}

export function getQuestionDetailPresentation(question) {
  const workflow = question?.workflow;
  const latestRun = getLatestRun(question);

  if (!workflow) {
    return {
      state: DETAIL_STATE.READY_FOR_RESEARCH,
      sectionLabel: 'Дослідження',
      title: 'Create a research draft',
      description: 'Review it before saving anything as an answer.',
      contextMode: DETAIL_CONTEXT_MODE.EDITABLE,
      primaryAction: { action: 'queue', label: 'Дослідити з ШІ' },
    };
  }

  if (workflow.status === WORKFLOW_STATUS.QUEUED) {
    return {
      state: DETAIL_STATE.QUEUED,
      sectionLabel: 'Дослідження',
      title: 'Питання в черзі',
      description: 'Готова чернетка з’явиться тут.',
      contextMode: questionHasResearchContext(question)
        ? DETAIL_CONTEXT_MODE.SUMMARY
        : DETAIL_CONTEXT_MODE.HIDDEN,
    };
  }

  if (workflow.status === WORKFLOW_STATUS.IN_PROGRESS) {
    return {
      state: DETAIL_STATE.IN_PROGRESS,
      sectionLabel: 'Дослідження',
      title: 'Готуємо чернетку',
      description: 'Можна повернутися до бібліотеки, поки триває дослідження.',
      contextMode: questionHasResearchContext(question)
        ? DETAIL_CONTEXT_MODE.SUMMARY
        : DETAIL_CONTEXT_MODE.HIDDEN,
    };
  }

  if (workflow.status === WORKFLOW_STATUS.FAILED) {
    return {
      state: DETAIL_STATE.FAILED,
      sectionLabel: 'Дослідження',
      title: 'Не вдалося завершити дослідження',
      description: 'Питання та контекст збережено. Спробуй ще раз.',
      contextMode: DETAIL_CONTEXT_MODE.EDITABLE,
      primaryAction: { action: 'queue', label: 'Спробувати ще' },
    };
  }

  if (workflow.status === WORKFLOW_STATUS.DRAFT_READY && latestRun?.draft) {
    return {
      state: DETAIL_STATE.REVIEW_DRAFT,
      sectionLabel: 'AI draft',
      draft: latestRun.draft,
      runId: latestRun.id,
      contextMode: DETAIL_CONTEXT_MODE.SUMMARY,
      primaryAction: { action: 'create-answer', label: 'Зберегти в Notes' },
    };
  }

  if (workflow.status === WORKFLOW_STATUS.CLOSED) {
    const answerNoteId = latestRun?.answer_note_id ?? null;
    if (answerNoteId) {
      return {
        state: DETAIL_STATE.ANSWER_SAVED,
        sectionLabel: 'Answer',
        title: 'Відповідь збережено',
        answerNoteId,
        contextMode: DETAIL_CONTEXT_MODE.HIDDEN,
        primaryAction: { action: 'open-answer-note', label: 'Відкрити в Notes' },
      };
    }

    const answer = latestRun?.answer ?? null;
    return {
      state: answer ? DETAIL_STATE.ANSWER
        : DETAIL_STATE.ANSWER_SAVED,
      sectionLabel: 'Answer',
      title: 'Відповідь збережено',
      answer,
      contextMode: DETAIL_CONTEXT_MODE.HIDDEN,
      primaryAction: null,
    };
  }

  return {
    state: DETAIL_STATE.QUEUED,
    sectionLabel: 'Дослідження',
    title: 'Питання в черзі',
    contextMode: DETAIL_CONTEXT_MODE.HIDDEN,
  };
}
