import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import createDOMPurify from 'dompurify';
import { renderMarkdown } from './markdown.js';
import { rowPreview } from './questions-list.js';

test('draft formatting survives without executable markup or remote images', () => {
  const { window } = new JSDOM();
  const fragment = renderMarkdown('## Title\n\n**Text** <script>alert(1)</script><img src=x onerror=alert(1)>[bad](javascript:alert)', createDOMPurify(window));
  assert.equal(fragment.querySelector('h2').textContent, 'Title');
  assert.equal(fragment.querySelector('strong').textContent, 'Text');
  assert.equal(fragment.querySelector('script,img,[href]'), null);
  window.close();
});

test('list preview skips Markdown heading and preserves workflow label elsewhere', () => {
  const q = { workflow: { status: 'draft_ready', latest_run: { draft: '## Heading\n\n**Answer**' } } };
  assert.equal(rowPreview(q, 'draft_ready'), 'Answer');
  assert.equal(rowPreview(q, 'all'), 'Draft ready');
});
