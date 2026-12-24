import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

test('context survives navigation and a double click materializes a draft once', async t => {
  const { window } = new JSDOM();
  globalThis.window = window;
  globalThis.document = window.document;
  t.after(() => { window.close(); delete globalThis.window; delete globalThis.document; });
  const { createQuestionInspector } = await import('./question-inspector.js');
  const save = t.mock.fn(async q => ({
    ...q, workflow: { status: 'closed', latest_run: { answer_note_id: 'note' } },
  }));
  const inspector = createQuestionInspector({
    getNavigation: () => ({index: 0, total: 1}),
    onMaterialize: save,
  });
  const root = inspector.element;
  document.body.append(root);
  const a = { id: 'a', text: 'Question A' };
  const b = { id: 'b', text: 'Question B', workflow: {
    status: 'draft_ready', latest_run: {id:'run', draft:'**Answer**'},
  }};
  inspector.open(a);
  const note = root.querySelector('#research-context-note');
  note.value = 'Use examples';
  note.dispatchEvent(new window.Event('input'));
  inspector.close();
  inspector.open(b);
  assert.equal(root.querySelector('strong').textContent, 'Answer');
  const button = root.querySelector('.question-inspector-primary');
  button.click();
  button.click();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(save.mock.callCount(), 1);
  assert.equal(button.textContent, 'Відкрити в Notes');
  inspector.open({...b, text: 'Updated?', workflow: {status:'draft_ready', latest_run:{
    draft:'Original answer', title:'Old?', question_changed:true,
  }}});
  assert.equal(root.querySelector('h1').textContent, 'Updated?');
  assert.equal(root.querySelector('.snapshot-warning').hidden, false);
  inspector.open(a);
  assert.equal(root.querySelector('.snapshot-warning').hidden, true);
  assert.equal(note.value, 'Use examples');
});
