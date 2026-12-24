import { decorateAnswer } from './answer-presentation.js';
import { renderMarkdown } from './markdown.js';

export function createQuestionReader() {
  const element = document.createElement('article');
  element.className = 'question-reader';
  let previousText;
  let previousHasHeadline;
  function render(text, { hasHeadline = false } = {}) {
    if (text === previousText && hasHeadline === previousHasHeadline) return;
    element.replaceChildren(text ? renderMarkdown(text) : '');
    for (const link of element.querySelectorAll('a[href]')) {
      if (!/^https?:\/\//i.test(link.getAttribute('href'))) link.removeAttribute('href');
      else {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
    }
    decorateAnswer(element, { hasHeadline });
    previousHasHeadline = hasHeadline;
    previousText = text;
    element.hidden = !text;
  }
  return { element, render };
}
