import { renderMarkdown } from './markdown.js';

export function createQuestionReader() {
  const element = document.createElement('article');
  element.className = 'question-reader';
  let previousText;
  function render(text) {
    if (text === previousText) return;
    element.replaceChildren(text ? renderMarkdown(text) : '');
    for (const link of element.querySelectorAll('a[href]')) {
      if (!/^https?:\/\//i.test(link.getAttribute('href'))) link.removeAttribute('href');
      else {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
    }
    previousText = text;
    element.hidden = !text;
  }
  return { element, render };
}
