const genericTitle = /^(коротка відповідь|коротко|відповідь|висновок|short answer|summary):?$/iu;

// Decorate the sanitized article in place; never split sentences or rewrite its Markdown.
export function decorateAnswer(article, { hasHeadline = false } = {}) {
  if (hasHeadline) return;
  let first = article.firstElementChild;
  if (first?.matches('h1,h2,h3')) {
    const label = first.textContent.trim();
    if (!genericTitle.test(label)) {
      if (label && label.length <= 110) first.classList.add('answer-title');
      return;
    }
    first.classList.add('answer-kicker');
    first = first.nextElementSibling;
  }
  if (!first?.matches('p')) return;

  const strong = first.firstChild;
  if (strong?.nodeName === 'STRONG') {
    const text = strong.textContent.trim();
    if (text.length <= 100 && /[.!?…][»”)]?$/u.test(text)) {
      strong.classList.add('answer-opening');
      return;
    }
  }
  if (first.textContent.trim().length <= 280) first.classList.add('answer-lead');
}
