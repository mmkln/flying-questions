import { createPlusIcon } from './icons.js';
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
  const thoughtsLabel = document.createElement('p');
  const addThoughts = createButton('Додати думки', 'research-context-add-thoughts');
  addThoughts.prepend(createPlusIcon());
  const thoughts = document.createElement('ul');
  const summary = document.createElement('div');
  let value = normalizeResearchContext();
  let mode = 'hidden';
  element.className = 'research-context';
  content.className = 'research-context-editable';
  noteLabel.className = 'instructions-label';
  noteLabel.textContent = 'Інструкції для ШІ';
  note.className = 'research-context-note';
  note.rows = 2;
  note.maxLength = 5000;
  note.placeholder = 'Що варто врахувати?';
  note.setAttribute('aria-label', 'Instructions for AI');
  noteLabel.htmlFor = 'research-context-note';
  note.id = 'research-context-note';

  thoughtsHeader.className = 'research-context-thoughts-header';
  thoughtsLabel.className = 'research-context-thoughts-label';
  thoughts.className = 'research-context-thoughts';
  thoughts.setAttribute('aria-label', 'Selected thoughts');
  thoughtsHeader.append(thoughtsLabel, addThoughts);
  const hint = document.createElement('p');
  hint.className = 'graph-hint';
  hint.textContent = 'ШІ також може врахувати безпосередньо пов’язані думки.';
  content.append(noteLabel, note, thoughtsHeader, thoughts, hint);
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
        const remove = createButton('×', 'research-context-remove-thought');
        remove.setAttribute('aria-label', `Remove ${compactText(thought.text)} from context`);
        remove.addEventListener('click', () => {
          value = normalizeResearchContext({
            ...value,
            thoughts: value.thoughts.filter(({ id }) => id !== thought.id),
          });
          render();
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
      const label = document.createElement('span');
      label.textContent = noteLabel.textContent;
      summary.append(label, copy);
    }
    if (value.thoughts.length) {
      const list = document.createElement('ul');
      list.className = 'research-context-summary-thoughts';
      for (const thought of value.thoughts) {
        const item = document.createElement('li');
        item.textContent = compactText(thought.text);
        list.append(item);
      }
      const label = document.createElement('span');
      label.textContent = thoughtsLabel.textContent;
      summary.append(label, list);
    }
  }

  function render() {
    const canEdit = mode === 'editable';
    const isSummary = mode === 'summary';
    const hasContext = hasResearchContext(value);

    element.hidden = mode === 'hidden';
    element.classList.toggle('is-summary', isSummary);
    content.hidden = !canEdit;
    hint.hidden = value.thoughts.length > 0;
    summary.hidden = !isSummary || !hasContext;
    note.value = value.note;
    thoughtsLabel.textContent = value.thoughts.length ? 'Контекст · ' + value.thoughts.length : 'Контекст';
    addThoughts.disabled = value.thoughts.length >= MAX_RESEARCH_CONTEXT_THOUGHTS;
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
