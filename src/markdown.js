import { marked } from 'marked';
import DOMPurify from 'dompurify';

export function renderMarkdown(text, purifier = DOMPurify) {
  return purifier.sanitize(marked.parse(text, { async: false }), {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS: 'p a strong em del blockquote code pre h1 h2 h3 h4 h5 h6 hr br ul ol li table thead tbody tr th td'.split(' '),
    ALLOWED_ATTR: ['href', 'start', 'title'],
    ALLOW_DATA_ATTR: false,
  });
}

export function previewText(text) {
  const line = text?.split(/\r?\n/).find(s => s.trim() && !/^\s*#/.test(s));
  return (line || '').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~]/g, '').replace(/^\s*[- >]+/, '').trim().slice(0, 220);
}
