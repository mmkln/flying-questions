import { matchesQuestionStatus, QuestionStatusFilter } from './question-query.js';

// Only track work already in progress. Never replace local edits with stale network data.
export function createQuestionRefresh({ getQuestions, load, apply, page = document }) {
  let timer;
  let request;
  let stopped = false;
  const active = () => getQuestions().filter(q => matchesQuestionStatus(q, QuestionStatusFilter.ACTIVE));

  function schedule(delay = 20000) {
    if (!stopped && !page.hidden && !timer && !request && active().length) {
      timer = setTimeout(poll, delay);
    }
  }

  async function poll() {
    timer = null;
    request = new AbortController();
    const { signal } = request;
    const pending = active();
    let delay = 20000;
    try {
      while (pending.length && !signal.aborted) {
        const batch = pending.splice(0, 50);
        const states = await load({ ids: batch.map(q => q.id), statusesOnly: true, signal });
        const ids = batch.filter(q => states.some(s => s.id === q.id && s.status !== q.workflow.status))
          .map(q => q.id);
        if (!ids.length || signal.aborted) continue;
        const rows = await load({ ids, signal });
        if (!signal.aborted) apply(rows.filter(q => ids.includes(q.id) &&
          batch.includes(getQuestions().find(old => old.id === q.id))));
      }
    } catch (error) {
      if (!signal.aborted) {
        console.warn('Question refresh failed', error);
        delay = 60000;
      }
    } finally {
      request = null;
      schedule(delay);
    }
  }

  function visibility() {
    clearTimeout(timer);
    timer = null;
    if (page.hidden) request?.abort();
    else schedule(0);
  }
  page.addEventListener('visibilitychange', visibility);
  return {
    schedule,
    stop() {
      stopped = true;
      page.removeEventListener('visibilitychange', visibility);
      clearTimeout(timer);
      request?.abort();
    },
  };
}
