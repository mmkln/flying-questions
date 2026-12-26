import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { decorateAnswer } from './answer-presentation.js';
import { getSnapshotPresentation } from './question-detail-presentation.js';
import { getQuestionDensity } from './question-content.js';

test('article styling preserves words, links and sentence boundaries', () => {
  for (const [html, expected, hasHeadline] of [
    ['<h2>Коротка відповідь</h2><p><strong>Ні, це не те саме.</strong> Далі.</p>', '.answer-opening'],
    ['<p><strong>Потік</strong> — стан.</p>', '.answer-lead'],
    ['<h2>Важлива відмінність</h2><p>Далі</p>', '.answer-title'],
    ['<p>А <a href="https://example.com">link</a></p>', '.answer-lead'],
    ['<p>Вступ</p>', null, true],
    ['<p>' + 'а'.repeat(300) + '</p>', null],
    ['<ul><li>Пункт</li></ul>', null],
  ]) {
    const article = JSDOM.fragment(html);
    const before = article.textContent;
    decorateAnswer(article, { hasHeadline });
    assert.equal(article.textContent, before);
    if (expected) assert.ok(article.querySelector(expected));
    else assert.equal(article.querySelector('[class]'), null);
    if (html.includes('<a ')) assert.equal(article.querySelector('a').getAttribute('href'), 'https://example.com');
    if (expected === '.answer-lead') assert.equal(article.querySelector('.answer-opening'), null);
  }
});

test('context distinguishes previous question, instructions, references and empty snapshots', () => {
  assert.equal(getSnapshotPresentation({question:' Q '},'Q').empty, true);
  assert.equal(getSnapshotPresentation({question:'Old'},'Q').original, 'Old');
  assert.equal(getSnapshotPresentation({note:'Hint'},'Q').empty, false);
  assert.equal(getSnapshotPresentation({thoughts:[{id:'a'},{id:'a'}]},'Q').count, 1);
});

test('density changes at each title length boundary', () => {
  assert.deepEqual([80,81,160,161,300,301].map(n=>getQuestionDensity('я'.repeat(n))),
    ['short','regular','regular','long','long','extended']);
});
