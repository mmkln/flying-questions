import test from 'node:test';
import assert from 'node:assert/strict';
import { questionTitle, readingMinutes } from './question-content.js';
import { selectQuestions } from './question-query.js';
import { rowMetadata } from './questions-list.js';
import { createQuestionRefresh } from './question-refresh.js';

test('editorial metadata never replaces original search or a changed question', () => {
  const run = { title:'Title', summary:'Intro', draft:'Body' };
  const q = {text:'Original', workflow:{status:'draft_ready',latest_run:run}};
  assert.equal(questionTitle(q),'Title');
  assert.equal(rowMetadata(q,'draft_ready','Чернетка'),'1 хв');
  for (const text of ['original','title']) assert.deepEqual(selectQuestions([q],{text}),[q]);
  run.question_changed = true;
  assert.equal(questionTitle(q),'Original');
  assert.equal(readingMinutes('word '.repeat(201)),2);
});

test('refresh loads only changed active rows and skips concurrent edits', async () => {
  const page = new EventTarget();
  let active = {id:'a',workflow:{status:'queued'}};
  const calls = [];
  const refresh = createQuestionRefresh({
    page, getQuestions:()=>[active,{id:'b'}],
    async load({ids,statusesOnly}) {
      calls.push(ids);
      if (statusesOnly) return [{id:'a',status:'draft_ready'}];
      active = {...active};
      return [{id:'a'}];
    },
    apply(rows) { calls.push(rows); },
  });
  refresh.schedule(0);
  await new Promise(resolve=>setTimeout(resolve,20));
  refresh.stop();
  assert.deepEqual(calls,[['a'],['a'],[]]);
});
