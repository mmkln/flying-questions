import { createCloseIcon, createClipIcon, createChevronIcon } from './icons.js';
import {
  hasResearchContext,
  MAX_RESEARCH_CONTEXT_THOUGHTS,
  normalizeResearchContext,
} from './research-context.js';

function createButton(label, className) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = label;
  return button;
}

function compactText(value) {
  const text = String(value || '').trim();
  return text || 'Untitled thought';
}

export function createResearchContextEditor({ onAddThoughts } = {}) {
  const element = document.createElement('section');
  const content = document.createElement('div');
  const noteLabel = document.createElement('label');
  const note = document.createElement('textarea');
  const thoughtsHeader = document.createElement('div');
  const thoughtsLabel = createButton('', 'research-context-thoughts-label button-disclosure');
  const count = document.createElement('span');
  thoughtsLabel.append(createClipIcon(), count, createChevronIcon('down'));
  const addThoughts = createButton('', 'research-context-add-thoughts button-disclosure');
  const addLabel = document.createTextNode('Додати думки');
  addThoughts.append(createClipIcon(), addLabel);
  const thoughts = document.createElement('ul');
  const summary = document.createElement('div');
  let value = normalizeResearchContext();
  let mode = 'hidden';
  element.className = 'research-context';
  content.className = 'research-context-editable';
  noteLabel.className = 'instructions-label';
  noteLabel.textContent = 'Інструкція для ШІ';
  note.className = 'research-context-note';
  note.rows = 2;
  note.maxLength = 5000;
  note.placeholder = 'Що варто врахувати?';
  note.setAttribute('aria-label', 'Інструкція для ШІ');
  noteLabel.htmlFor = 'research-context-note';
  note.id = 'research-context-note';

  thoughtsHeader.className = 'research-context-thoughts-header';
  thoughts.id = 'attached-thoughts';
  thoughtsLabel.setAttribute('aria-controls', thoughts.id);
  function expand(open) {
    thoughts.hidden = !open;
    thoughtsLabel.setAttribute('aria-expanded', String(open));
  }
  thoughtsLabel.onclick = () => expand(thoughts.hidden);
  thoughts.className = 'research-context-thoughts';
  thoughts.setAttribute('aria-label', 'Вибрані думки');
  thoughtsHeader.append(thoughtsLabel);
  const composer = document.createElement('div');
  composer.className = 'research-composer';
  const toolbar = document.createElement('div');
  toolbar.className = 'research-composer-toolbar';
  const actionSlot = document.createElement('div');
  toolbar.append(addThoughts, actionSlot);
  composer.append(noteLabel, note, thoughtsHeader, thoughts, toolbar);
  const hint = document.createElement('p');
  hint.className = 'review-hint';
  hint.textContent = 'Спочатку отримаєш чернетку.';
  content.append(composer, hint);
  summary.className = 'research-context-summary';
  element.append(content, summary);

  function renderThoughts({ editable }) {
    thoughts.replaceChildren();
    for (const thought of value.thoughts) {
      const item = document.createElement('li');
      const text = document.createElement('span');
      const kind = document.createElement('small');

      item.className = 'research-context-thought';
      text.className = 'research-context-thought-text';
      text.textContent = compactText(thought.text);
      kind.className = 'research-context-thought-kind';
      kind.textContent = thought.kind;
      item.append(text, kind);

      if (editable) {
        const remove = createButton('', 'research-context-remove-thought icon-button');
        remove.append(createCloseIcon());
        remove.setAttribute('aria-label', `Вилучити з контексту: ${compactText(thought.text)}`);
        remove.addEventListener('click', () => {
          value = normalizeResearchContext({
            ...value,
            thoughts: value.thoughts.filter(({ id }) => id !== thought.id),
          });
          render();
          expand(value.thoughts.length > 0);
          (value.thoughts.length ? thoughtsLabel : addThoughts).focus({preventScroll:true});
        });
        item.append(remove);
      }
      thoughts.append(item);
    }
  }

  function renderSummary() {
    summary.replaceChildren();
    const noteText = value.note.trim();
    if (noteText) {
      const copy = document.createElement('p');
      copy.textContent = noteText;
      summary.append(copy);
    }
    if (value.thoughts.length) {
      const list = document.createElement('ul');
      list.className = 'research-context-summary-thoughts';
      for (const thought of value.thoughts) {
        const item = document.createElement('li');
        item.textContent = compactText(thought.text);
        list.append(item);
      }
      summary.append(list);
    }
  }

  function render() {
    const canEdit = mode === 'editable';
    const isSummary = mode === 'summary';
    const hasContext = hasResearchContext(value);

    element.hidden = mode === 'hidden';
    element.classList.toggle('is-summary', isSummary);
    content.hidden = !canEdit;
    thoughtsHeader.hidden = !value.thoughts.length;
    summary.hidden = !isSummary || !hasContext;
    note.value = value.note;
    thoughtsLabel.disabled = !value.thoughts.length;
    expand(value.thoughts.length > 0 && value.thoughts.length <= 3);
    count.textContent = value.thoughts.length ? 'Контекст · ' + value.thoughts.length : 'Контекст';
    addLabel.textContent = value.thoughts.length >= MAX_RESEARCH_CONTEXT_THOUGHTS
      ? 'Змінити вибір' : 'Додати думки';
    renderThoughts({ editable: canEdit });
    renderSummary();
  }

  note.addEventListener('input', () => {
    value = normalizeResearchContext({ ...value, note: note.value });
  });
  addThoughts.addEventListener('click', () => {
    onAddThoughts?.({ selectedThoughts: value.thoughts });
  });

  return {
    element,
    composer,
    actionSlot,
    getValue() {
      return normalizeResearchContext(value);
    },
    setMode(nextMode) {
      mode = nextMode;
      render();
    },
    setValue(nextValue) {
      value = normalizeResearchContext(nextValue);

      render();
    },
    setThoughts(nextThoughts) {
      value = normalizeResearchContext({ ...value, thoughts: nextThoughts });
      render();
    },
  };
}
