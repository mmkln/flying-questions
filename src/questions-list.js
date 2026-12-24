import { editorialRun, questionTitle, readingMinutes } from './question-content.js';
import { hasAnchor } from './anchors.js';
import { createContextMenu } from './context-menu.js';
import { createAnchorIcon, createSearchIcon, createFilterIcon, createStateIcon, createAlertIcon } from './icons.js';
import {
  getQuestionStatusFilterLabel,
  QuestionScope,
  QuestionStatusFilter,
} from './question-query.js';
import { getWorkflowLabel } from './question-workflow.js';

import { previewText } from './markdown.js';

const tabs = [
  [QuestionStatusFilter.ALL, 'Усі'],
  [QuestionStatusFilter.DRAFT_READY, 'Чернетки'],
  [QuestionStatusFilter.ACTIVE, 'У роботі'],
  [QuestionStatusFilter.CLOSED, 'Готові'],
];

export function shouldShowAttention(query, counts) {
  return counts.status.failed > 0 &&
    [QuestionStatusFilter.ALL, QuestionStatusFilter.ACTIVE].includes(query.status);
}

export function rowPreview(question, filter) {
  const run = question.workflow?.latest_run;
  if (filter === QuestionStatusFilter.DRAFT_READY) return editorialRun(question)?.summary?.trim() || previewText(run?.draft);
  if (filter === QuestionStatusFilter.CLOSED) return editorialRun(question)?.summary?.trim() || previewText(run?.answer?.text) || 'Збережено в Notes';
  const label = getWorkflowLabel(question.workflow, 'list');
  const queued = question.workflow?.queued_at;
  if (filter !== QuestionStatusFilter.ACTIVE) return label;
  const date = formatQuestionDate(queued || question.created_at, true);
  return date ? label + ' · ' + date : label;
}

const statusFilterOptions = [
  QuestionStatusFilter.ALL,
  QuestionStatusFilter.READY,
  QuestionStatusFilter.QUEUED,
  QuestionStatusFilter.IN_PROGRESS,
  QuestionStatusFilter.DRAFT_READY,
  QuestionStatusFilter.FAILED,
  QuestionStatusFilter.CLOSED,
];

export function formatQuestionDate(value, withYear = false) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: withYear ? 'numeric' : undefined,
  }).format(date);
}

export function isQuestionSelected(question, selectedQuestionId) {
  return question?.id === selectedQuestionId;
}

export function getActiveFilterSummary(query) {
  const summary = [];

  if (query.scope === QuestionScope.ANCHORED) summary.push('Закріплені');
  if (query.status !== QuestionStatusFilter.ALL) {
    summary.push(getQuestionStatusFilterLabel(query.status));
  }

  return summary.join(' · ');
}

function createQuestionRowView({ onSelect } = {}) {
  const article = document.createElement('article');
  const button = document.createElement('button');
  const content = document.createElement('div');
  const text = document.createElement('p');
  const workflow = document.createElement('span');
  const stateIcon = document.createElement('span');
  stateIcon.className = 'row-icon';
  const anchor = document.createElement('span');
  let currentQuestion = null;

  article.className = 'question-item';
  button.className = 'question-row';
  button.type = 'button';
  button.addEventListener('click', () => {
    if (currentQuestion) onSelect?.(currentQuestion, button);
  });

  content.className = 'question-content';
  text.className = 'question-text';
  workflow.className = 'question-workflow-status';




  anchor.className = 'question-anchor-marker';
  anchor.hidden = true;
  anchor.title = 'Закріплені';
  anchor.setAttribute('aria-label', 'Закріплені');
  anchor.append(createAnchorIcon());

  const number = document.createElement('span');
  number.className = 'question-index';
  const preview = document.createElement('span');
  preview.className = 'question-preview';
  content.append(text, preview);
  button.append(number, content, anchor, stateIcon, workflow);
  article.append(button);

  function select(isSelected) {
    button.classList.toggle('is-selected', isSelected);
    if (isSelected) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  }

  let previousFilter;
  function render(question, { filter, selectedQuestionId = null, index } = {}) {
    number.textContent = String(index + 1).padStart(2, "0");
    select(isQuestionSelected(question, selectedQuestionId));
    if (currentQuestion === question && filter === previousFilter) return;
    currentQuestion = question;
    previousFilter = filter;
    text.textContent = filter === 'all' ? question.text : questionTitle(question);
    article.dataset.state = question.workflow?.status || 'ready';

    const state = article.dataset.state;
    stateIcon.replaceChildren(createStateIcon(state));
    const minutes = state === 'draft_ready' && readingMinutes(question.workflow.latest_run?.draft);
    const status = {
      ready: 'Без відповіді', queued: 'У черзі', in_progress: 'Досліджується',
      failed: 'Потрібна увага', draft_ready: 'Чернетка', closed: 'Збережено',
    }[state];
    workflow.textContent = status;
    preview.textContent = ['closed','draft_ready'].includes(filter) ? rowPreview(question, filter) : '';
    button.title = [formatQuestionDate(question.created_at, true), minutes ? minutes + ' хв' : ''].filter(Boolean).join(' · ');
    anchor.hidden = !hasAnchor(question);
  }

  return { element: article, render, select };
}

function getEmptyStateMessage(query) {
  if (query.text.trim()) return 'Питань не знайдено.';
  if (query.scope === QuestionScope.ANCHORED) return 'Ще немає закріплених питань.';
  if (query.status !== QuestionStatusFilter.ALL) {
    return `Немає питань із фільтром «${getQuestionStatusFilterLabel(query.status)}».`;
  }
  return 'Ще немає питань.';
}

function formatResultCount(count, query) {
  const countLabel = `${count} ${count === 1 ? 'question' : 'questions'}`;
  const searchText = query.text.trim();
  const filters = getActiveFilterSummary(query);

  if (searchText) return `${countLabel} for “${searchText}”`;
  return filters ? `${countLabel} · ${filters}` : countLabel;
}

function createMenuLabel(text) {
  const label = document.createElement('p');
  label.className = 'question-filter-menu-label';
  label.textContent = text;
  return label;
}

function createFilterMenuItem({ label, group, value, onChoose } = {}) {
  const item = document.createElement('button');

  item.className = 'question-filter-menu-item';
  item.type = 'button';
  item.dataset.group = group;
  item.dataset.value = value;
  item.setAttribute('role', 'menuitemradio');
  item.addEventListener('click', () => onChoose?.(value));
  item.textContent = label;

  return item;
}

export function createQuestionsList({ onQueryChange, onSelect, onSearch } = {}) {
  const element = document.createElement('section');
  const toolbar = document.createElement('div');
  const search = document.createElement('div');
  const searchInput = document.createElement('input');
  const clearButton = document.createElement('button');
  const listControls = document.createElement('div');
  const filterContainer = document.createElement('div');
  const filterTrigger = document.createElement('button');
  const filterMenu = document.createElement('div');
  const resultSummary = document.createElement('p');
  const results = document.createElement('div');
  const emptyState = document.createElement('p');
  const list = document.createElement('div');
  const rowViews = new Map();
  const filterItems = [];
  let shouldResetScroll = false;

  element.className = 'questions-list-view';
  toolbar.className = 'questions-list-toolbar';
  search.className = 'question-search';
  searchInput.className = 'question-search-input';
  searchInput.type = 'search';
  searchInput.placeholder = 'Пошук';
  searchInput.autocomplete = 'off';
  searchInput.setAttribute('aria-label', 'Search questions');
  clearButton.className = 'question-search-clear';
  clearButton.type = 'button';
  clearButton.textContent = 'Очистити';
  clearButton.hidden = true;

  listControls.className = 'question-list-controls';
  filterContainer.className = 'question-filter-menu-container';
  filterTrigger.className = 'question-filter-trigger';
  filterTrigger.type = 'button';
  filterTrigger.setAttribute('aria-haspopup', 'menu');
  filterTrigger.setAttribute('aria-expanded', 'false');
  filterMenu.className = 'question-filter-menu';
  filterMenu.setAttribute('role', 'menu');
  filterMenu.setAttribute('aria-label', 'Filter questions');
  filterMenu.hidden = true;

  const statusLabel = createMenuLabel('Дослідження');
  const statusItems = statusFilterOptions.map((status) => createFilterMenuItem({
    label: getQuestionStatusFilterLabel(status),
    group: 'status',
    value: status,
    onChoose: (nextStatus) => requestQueryChange({ status: nextStatus }),
  }));
  filterItems.push(...statusItems);
  filterMenu.append(statusLabel, ...statusItems);
  filterContainer.append(filterTrigger, filterMenu);

  resultSummary.className = 'question-results-summary';
  resultSummary.setAttribute('aria-live', 'polite');
  results.className = 'questions-list-results';
  emptyState.className = 'empty-state';
  emptyState.hidden = true;
  list.className = 'questions-list';
  list.hidden = true;
  const searchButton = document.createElement('button');
  searchButton.type = 'button';
  searchButton.setAttribute('aria-label', 'Search questions');
  searchButton.append(createSearchIcon());
  const hint = document.createElement('kbd');
  hint.textContent = navigator.platform.includes('Mac') ? '⌘K' : 'Ctrl K';
  function focusSearch() {
    searchInput.focus();
  }
  searchButton.onclick = focusSearch;
  searchInput.onfocus = onSearch ?? null;
  search.append(searchButton, searchInput, hint, clearButton);
  filterTrigger.append(createFilterIcon());
  const tabBar = document.createElement('nav');
  tabBar.className = 'library-tabs';
  const buttons = tabs.map(([value, name]) => {
    const button = document.createElement('button');
    button.addEventListener('click', () => requestQueryChange({ status: value }));
    tabBar.append(button);
    return { button, value, name };
  });
  const anchored = document.createElement('button');
  anchored.className = 'library-anchor';
  anchored.setAttribute('aria-label', 'Anchored only');
  anchored.title = 'Anchored only';
  anchored.append(createAnchorIcon());
  anchored.onclick = () => requestQueryChange({
    scope: anchored.getAttribute('aria-pressed') === 'true' ? QuestionScope.ALL : QuestionScope.ANCHORED,
  });
  const failed = document.createElement('button');
  failed.className = 'library-failed';
  failed.onclick = () => requestQueryChange({ status: QuestionStatusFilter.FAILED });
  const attentionText = document.createElement('span');
  failed.append(createAlertIcon(), attentionText);
  const utilities = document.createElement('div');
  utilities.className = 'library-utilities';
  utilities.append(failed, filterContainer, anchored);
  listControls.append(tabBar, utilities);
  const heading = document.createElement('h2');
  const count = document.createElement('span');
  heading.className = 'library-heading';
  heading.textContent = 'Питання';
  count.className = 'library-total';
  heading.append(count);
  resultSummary.classList.add('sr-only');
  const hero = document.createElement('div');
  hero.className = 'library-hero';
  hero.append(heading);
  toolbar.append(hero, listControls, resultSummary);

  results.append(emptyState, list);
  element.append(toolbar, results);

  const filterMenuController = createContextMenu({
    container: filterContainer,
    trigger: filterTrigger,
    menu: filterMenu,
    onOpen() {
      filterMenu.querySelector('[aria-checked="true"]')?.focus();
    },
  });

  searchInput.addEventListener('input', () => {
    requestQueryChange({ text: searchInput.value });
  });

  searchInput.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !searchInput.value) return;

    event.preventDefault();
    searchInput.value = '';
    requestQueryChange({ text: '' });
  });

  clearButton.addEventListener('click', () => {
    searchInput.value = '';
    requestQueryChange({ text: '' });
    searchInput.focus();
  });

  function requestQueryChange(patch) {
    shouldResetScroll = true;
    filterMenuController.close();
    onQueryChange?.(patch);
  }

  function renderRows(questions, selectedQuestionId, filter) {
    const nextQuestionIds = new Set();

    questions.forEach((question, index) => {
      nextQuestionIds.add(question.id);

      let rowView = rowViews.get(question.id);
      if (!rowView) {
        rowView = createQuestionRowView({ onSelect });
        rowViews.set(question.id, rowView);
      }

      rowView.render(question, { selectedQuestionId, filter, index });

      const currentRow = list.children[index];
      if (currentRow !== rowView.element) {
        list.insertBefore(rowView.element, currentRow || null);
      }
    });

    for (const [questionId, rowView] of rowViews) {
      if (nextQuestionIds.has(questionId)) continue;

      rowView.element.remove();
      rowViews.delete(questionId);
    }
  }

  function renderFilterMenu(query, counts) {
    const summary = getActiveFilterSummary(query);
    filterTrigger.title = summary || 'Filter questions';
    anchored.setAttribute('aria-pressed', String(query.scope === QuestionScope.ANCHORED));
    for (const { button, value, name } of buttons) {
      button.textContent = name;
      button.title = name + ' · ' + counts.status[value];
      button.setAttribute('aria-pressed', String(value === query.status));
    }
    failed.hidden = !shouldShowAttention(query, counts);
    attentionText.textContent = 'Потрібна увага · ' + counts.status.failed;
    filterTrigger.classList.toggle('has-active-filter', Boolean(summary));
    filterTrigger.setAttribute(
      'aria-label',
      summary ? `Filter questions: ${summary}` : 'Filter questions',
    );

    filterItems.forEach((item) => {
      const value = item.dataset.value;
      const isActive = value === query.status;
      const count = counts.status[value] ?? 0;

      item.classList.toggle('is-active', isActive);
      item.setAttribute('aria-checked', String(isActive));
      item.dataset.count = String(count);
    });
  }

  let activeId = null;
  function setSelected(id, reveal = false) {
    rowViews.get(activeId)?.select(false);
    activeId = id;
    const row = rowViews.get(id);
    row?.select(true);
    if (row && reveal) row.element.scrollIntoView({ block: 'nearest' });
  }

  function render({ questions, query, counts, selectedQuestionId = null }) {
    if (document.activeElement !== searchInput && searchInput.value !== query.text) {
      searchInput.value = query.text;
    }

    activeId = selectedQuestionId;
    list.dataset.view = query.status;
    const n = questions.length;
    count.textContent = n.toLocaleString('uk');
    clearButton.hidden = !query.text;
    hint.hidden = Boolean(query.text);
    renderFilterMenu(query, counts);
    resultSummary.textContent = formatResultCount(questions.length, query);

    if (!questions.length) {
      emptyState.textContent = getEmptyStateMessage(query);
      emptyState.hidden = false;
      list.hidden = true;
      list.replaceChildren();
      rowViews.clear();
      shouldResetScroll = false;
      return;
    }

    emptyState.hidden = true;
    list.hidden = false;
    renderRows(questions, selectedQuestionId, query.status);

    if (shouldResetScroll) list.scrollTop = 0;
    shouldResetScroll = false;
  }

  function restoreFocus(id) {
    const button = rowViews.get(id)?.element.querySelector('button');
    (button || searchInput).focus({ preventScroll: true });
    if (button) {
      const row = button.getBoundingClientRect();
      const bounds = list.getBoundingClientRect();
      if (row.bottom <= bounds.top || row.top >= bounds.bottom) button.scrollIntoView({block:'nearest'});
    }
  }
  return { element, render, restoreFocus, search, focusSearch, setSelected, dispose: filterMenuController.dispose };
}
