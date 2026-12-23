import { withAnchor, withoutAnchor } from './anchors.js';

export const QUESTIONS_INBOX_PATH = '/questions/inbox/';

export function getQuestionsUrl(apiUrl) {
  return `${String(apiUrl).replace(/\/$/, '')}${QUESTIONS_INBOX_PATH}`;
}

export function getThoughtSyncUrl(apiUrl, thoughtId) {
  return `${String(apiUrl).replace(/\/$/, '')}/thoughts/${thoughtId}/sync/`;
}

export function getQuestionQueueUrl(apiUrl, questionId) {
  return `${String(apiUrl).replace(/\/$/, '')}/questions/${questionId}/queue/`;
}

export function getQuestionMaterializeUrl(apiUrl, runId) {
  return `${String(apiUrl).replace(/\/$/, '')}/questions/runs/${runId}/materialize/`;
}

async function parseThoughtSyncResponse(response, fallbackMessage) {
  const payload = await response.json().catch(() => null);

  if (response.ok && payload && typeof payload.id === 'string') {
    return payload;
  }

  const error = new Error(
    typeof payload?.detail === 'string' ? payload.detail : fallbackMessage,
  );
  error.status = response.status;
  error.current = payload?.current ?? null;
  throw error;
}

export async function loadQuestions(apiUrl, accessToken, { ids, statusesOnly = false, signal } = {}) {
  const path = statusesOnly ? apiUrl.replace(/\/$/, '') + '/questions/updates/' : getQuestionsUrl(apiUrl);
  const url = ids ? path + '?ids=' + encodeURIComponent(ids.join(',')) : path;
  const response = await fetch(url, {
    signal,
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
  });
  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const detail = typeof payload?.detail === 'string'
      ? payload.detail
      : 'Could not load questions.';
    throw new Error(detail);
  }

  if (!Array.isArray(payload)) {
    throw new Error('The server returned an invalid questions list.');
  }

  return payload;
}

export async function queueQuestion(
  apiUrl,
  accessToken,
  questionId,
  { priority, researchContext } = {},
) {
  const body = {};

  if (Number.isInteger(priority)) body.priority = priority;
  if (researchContext) {
    body.research_note = typeof researchContext.note === 'string'
      ? researchContext.note
      : '';
    body.context_thought_ids = Array.isArray(researchContext.thoughts)
      ? researchContext.thoughts.map(({ id }) => id).filter(Boolean)
      : [];
  }
  const response = await fetch(getQuestionQueueUrl(apiUrl, questionId), {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => null);

  if (!response.ok || !payload || typeof payload.id !== 'string') {
    const detail = typeof payload?.detail === 'string'
      ? payload.detail
      : 'Could not queue this question.';
    throw new Error(detail);
  }

  return payload;
}

export async function materializeQuestionDraft(apiUrl, accessToken, runId) {
  const response = await fetch(getQuestionMaterializeUrl(apiUrl, runId), {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({}),
  });
  const payload = await response.json().catch(() => null);

  if (!response.ok || !payload?.answer_note?.id) {
    const detail = typeof payload?.detail === 'string'
      ? payload.detail
      : 'Could not create an answer from this draft.';
    throw new Error(detail);
  }

  return payload;
}

export async function createQuestion(
  apiUrl,
  accessToken,
  { draftId, text, createdAt },
) {
  const response = await fetch(getThoughtSyncUrl(apiUrl, draftId), {
    method: 'PUT',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      text,
      color: 'purple',
      is_pinned: false,
      created_at: createdAt,
      meta: {
        knowledge: {
          version: 1,
          kind: 'question',
        },
      },
    }),
  });

  return parseThoughtSyncResponse(response, 'Could not create the question.');
}

export async function updateQuestionText(apiUrl, accessToken, question, text) {
  const response = await fetch(getThoughtSyncUrl(apiUrl, question.id), {
    method: 'PATCH',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      base_revision: question.revision,
      text,
    }),
  });

  return parseThoughtSyncResponse(response, 'Could not update the question.');
}

export async function setQuestionAnchor(
  apiUrl,
  accessToken,
  question,
  shouldAnchor,
) {
  const nextMeta = shouldAnchor
    ? withAnchor(question.meta)
    : withoutAnchor(question.meta);
  const navigationPatch = Object.prototype.hasOwnProperty.call(nextMeta, 'navigation')
    ? nextMeta.navigation
    : null;
  const response = await fetch(getThoughtSyncUrl(apiUrl, question.id), {
    method: 'PATCH',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      base_revision: question.revision,
      meta_patch: {
        navigation: navigationPatch,
      },
    }),
  });
  return parseThoughtSyncResponse(response, 'Could not update the anchor.');
}

export async function loadRunContext(apiUrl, token, runId) {
  const response = await fetch(`${apiUrl.replace(/\/$/, '')}/questions/runs/${runId}/`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error('Could not load research context.');
  const run = await response.json();
  if (run.id !== runId) throw new Error('Unexpected research run.');
  return { question: run.question_snapshot, note: run.research_note_snapshot, thoughts: run.context_thoughts_snapshot };
}
