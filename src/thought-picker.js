import { createCloseIcon, createCheckIcon, createSearchIcon } from './icons.js';
import { normalizeResearchContext, MAX_RESEARCH_CONTEXT_THOUGHTS } from './research-context.js';

function compactText(value) {
  return String(value || '').trim() || 'Untitled thought';
}

export function createThoughtPicker({
  loadSuggestions,
  searchThoughts,
  onDone,
} = {}) {
  const dialog = document.createElement('dialog');
  const form = document.createElement('form');
  const header = document.createElement('header');
  const title = document.createElement('h2');
  const close = document.createElement('button');
  const search = document.createElement('input');
  const scope = document.createElement('p');
  const status = document.createElement('p');
  const list = document.createElement('ul');
  const footer = document.createElement('footer');
  const count = document.createElement('span');
  const done = document.createElement('button');
  let selected = [];
  let editing = false;
  let activeQuestionId = null;
  let searchTimer = null;
  let activeRequestController = null;

  dialog.className = 'thought-picker-dialog';
  dialog.setAttribute('aria-labelledby', 'thought-picker-title');
  form.className = 'thought-picker';
  form.method = 'dialog';
  title.id = 'thought-picker-title';
  title.textContent = 'Додати думки';
  close.type = 'button';
  close.className = 'thought-picker-close icon-button';
  close.setAttribute('aria-label', 'Закрити');
  close.append(createCloseIcon());
  header.append(title, close);
  search.type = 'search';
  search.className = 'thought-picker-search';
  search.placeholder = 'Пошук серед усіх думок';
  search.autocomplete = 'off';
  search.setAttribute('aria-label', 'Пошук серед усіх думок');
  scope.className = 'thought-picker-scope';
  status.className = 'thought-picker-status';
  status.hidden = true;
  list.className = 'thought-picker-list';
  footer.className = 'thought-picker-footer';
  count.className = 'thought-picker-count';
  done.type = 'button';
  done.className = 'thought-picker-done button-primary';
  footer.append(count, done);
  const searchBox = document.createElement('div');
  searchBox.className = 'thought-search-box';
  searchBox.append(createSearchIcon(), search);
  form.append(header, searchBox, scope, status, list, footer);
  dialog.append(form);
  document.body.append(dialog);

  function renderList(thoughts = [], emptyMessage = 'Думок не знайдено.') {
    const selectableThoughts = thoughts.filter(
      (thought) => thought?.id && thought.id !== activeQuestionId,
    );
    list.replaceChildren();
    if (!selectableThoughts.length) {
      const empty = document.createElement('li');
      empty.className = 'thought-picker-empty';
      empty.textContent = emptyMessage;
      list.append(empty);
    }

    for (const thought of selectableThoughts) {
      const item = document.createElement('li');
      const button = document.createElement('button');
      const check = document.createElement('span');
      const copy = document.createElement('span');
      const isSelected = selected.some(({ id }) => id === thought.id);

      item.className = 'thought-picker-item';
      button.type = 'button';
      button.className = 'thought-picker-option';
      button.classList.toggle('is-selected', isSelected);
      button.setAttribute('aria-pressed', String(isSelected));
      check.className = 'thought-picker-check';
      if (isSelected) check.append(createCheckIcon());
      copy.className = 'thought-picker-copy';
      copy.textContent = compactText(thought.text);
      button.disabled = !isSelected && selected.length >= MAX_RESEARCH_CONTEXT_THOUGHTS;
      button.append(check, copy);
      button.addEventListener('click', () => {
        if (isSelected) {
          selected = selected.filter(({ id }) => id !== thought.id);
        } else if (selected.length < MAX_RESEARCH_CONTEXT_THOUGHTS) {
          selected = normalizeResearchContext({
            thoughts: [...selected, thought],
          }).thoughts;
        }
        const index = Array.from(list.children).indexOf(item);
        renderList(thoughts, emptyMessage);
        list.children[index]?.querySelector('button').focus({ preventScroll: true });
        renderCount();
      });
      item.append(button);
      list.append(item);
    }
  }

  function renderCount() {
    done.textContent = editing ? 'Застосувати' : selected.length ? 'Додати ' + selected.length : 'Готово';
    done.classList.toggle('is-quiet', !editing && selected.length === 0);
    count.textContent = `Вибрано ${selected.length} з ${MAX_RESEARCH_CONTEXT_THOUGHTS}`;
  }

  async function showResults(
    loader,
    {
      label,
      empty = 'Думок не знайдено.',
      loading = 'Завантаження…',
    } = {},
  ) {
    activeRequestController?.abort();

    const controller = new AbortController();
    activeRequestController = controller;
    scope.textContent = label || '';
    scope.hidden = !label;
    list.replaceChildren();
    status.hidden = false;
    status.classList.remove('is-error');
    status.textContent = loading;

    try {
      const thoughts = await loader({ signal: controller.signal });
      if (controller !== activeRequestController) return;

      renderList(Array.isArray(thoughts) ? thoughts : [], empty);
    } catch (error) {
      if (error?.name === 'AbortError' || controller !== activeRequestController) return;

      status.classList.add('is-error');
      status.textContent = error.message || 'Не вдалося завантажити думки.';
    } finally {
      if (
        controller === activeRequestController
      ) {
        activeRequestController = null;
        if (!status.classList.contains('is-error')) status.hidden = true;
      }
    }
  }

  // Keep the native dialog for Escape, focus trapping and focus restoration.
  let anchorElement;
  function placeDialog() {
    const rect = anchorElement.getBoundingClientRect();
    const available = window.innerHeight - rect.top - 24;
    const attached = rect.top >= 80 && available >= 480;
    dialog.classList.toggle('is-attached', attached);
    dialog.style.setProperty('--picker-x', rect.left + 'px');
    dialog.style.setProperty('--picker-y', rect.top + 'px');
    dialog.style.setProperty('--picker-width', rect.width + 'px');
  }

  async function open({ questionId, selectedThoughts = [], anchor }) {
    anchorElement = anchor;
    placeDialog();
    window.addEventListener('resize', placeDialog);
    activeQuestionId = questionId;
    selected = normalizeResearchContext({ thoughts: selectedThoughts }).thoughts;
    editing = selected.length > 0;
    search.value = '';
    renderCount();
    if (!dialog.open) dialog.showModal();
    // Keep the keyboard out of the way when browsing linked thoughts on touch devices.
    if (window.matchMedia('(pointer: fine)').matches) search.focus();
    await showResults(
      (options) => loadSuggestions?.(questionId, options) || [],
      {
        label: 'Пов’язані напряму',
        empty: 'Немає прямих зв’язків. Спробуй пошук серед усіх думок.',
      },
    );
  }

  close.addEventListener('click', () => dialog.close());
  done.addEventListener('click', () => {
    onDone?.(selected);
    dialog.close();
  });
  search.addEventListener('input', () => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => {
      const query = search.value.trim();
      if (!query) {
        void showResults(
          (options) => loadSuggestions?.(activeQuestionId, options) || [],
          {
            label: 'Пов’язані напряму',
            empty: 'Немає прямих зв’язків. Спробуй пошук серед усіх думок.',
          },
        );
        return;
      }
      void showResults(
        (options) => searchThoughts?.(query, options) || [],
        {
          label: 'Усі думки',
          loading: 'Пошук…',
          empty: `За запитом «${query}» думок не знайдено.`,
        },
      );
    }, 180);
  });
  dialog.addEventListener('close', () => {
    window.removeEventListener('resize', placeDialog);
    anchorElement = null;
    window.clearTimeout(searchTimer);
    activeRequestController?.abort();
    activeRequestController = null;
  });

  return { open };
}
