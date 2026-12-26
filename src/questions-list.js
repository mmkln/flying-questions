import { questionTitle, readingMinutes } from './question-content.js';
import { hasAnchor } from './anchors.js';
import { createContextMenu } from './context-menu.js';
import { createCloseIcon, createAnchorIcon, createSearchIcon, createFilterIcon, createStateIcon } from './icons.js';
import {
  getQuestionStatusFilterLabel,
  QuestionScope,
  QuestionStatusFilter,
} from './question-query.js';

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

export function rowMetadata(question, filter, status) {
  if (filter === QuestionStatusFilter.DRAFT_READY) {
    const minutes = readingMinutes(question.workflow?.latest_run?.draft);
    if (minutes) return minutes + ' хв';
  }
  if (filter === QuestionStatusFilter.CLOSED) return formatQuestionDate(question.created_at) || status;
  return status;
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

  return new Intl.DateTimeFormat('uk-UA', {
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
    if (currentQuestion) onSelect?.(currentQuestion);
  });

  content.className = 'question-content';
  text.className = 'question-text';
  workflow.className = 'question-workflow-status';
  anchor.className = 'question-anchor-marker';
  anchor.hidden = true;
  anchor.title = 'Закріплені';
  anchor.setAttribute('aria-label', 'Закріплені');
  anchor.append(createAnchorIcon());

  content.append(text);
  button.append(content, anchor, workflow);
  article.append(button);

  function select(isSelected) {
    button.classList.toggle('is-selected', isSelected);
    if (isSelected) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  }

  let previousFilter;
  function render(question, { filter, selectedQuestionId = null } = {}) {
    select(isQuestionSelected(question, selectedQuestionId));
    if (currentQuestion === question && filter === previousFilter) return;
    currentQuestion = question;
    previousFilter = filter;
    text.textContent = filter === 'all' ? question.text : questionTitle(question);
    article.dataset.state = question.workflow?.status || 'ready';

    const state = article.dataset.state;
    const status = {
      ready: 'Без відповіді', queued: 'У черзі', in_progress: 'Досліджується',
      failed: 'Потрібна увага', draft_ready: 'Чернетка', closed: 'Збережено',
    }[state];
    const metadata = rowMetadata(question, filter, status);
    article.dataset.metadata = metadata === status ? 'status' : 'compact';
    workflow.textContent = metadata;
    if (metadata === status && filter !== QuestionStatusFilter.ALL) {
      stateIcon.replaceChildren(createStateIcon(state));
      workflow.prepend(stateIcon);
    }
    workflow.classList.toggle('sr-only', filter === 'all' && state === 'ready');
    if (metadata !== status) {
      const description = document.createElement('span');
      description.className = 'sr-only';
      description.textContent = status + ' · ';
      workflow.prepend(description);
    }
    button.title = [status, formatQuestionDate(question.created_at, true)].filter(Boolean).join(' · ');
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

export function createQuestionsList({ onQueryChange, onSelect } = {}) {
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
  searchInput.placeholder = 'Пошук питань';
  searchInput.autocomplete = 'off';
  searchInput.setAttribute('aria-label', 'Пошук питань');
  clearButton.className = 'question-search-clear icon-button';
  clearButton.type = 'button';
  clearButton.append(createCloseIcon());
  clearButton.setAttribute('aria-label', 'Очистити пошук');
  clearButton.hidden = true;

  listControls.className = 'question-list-controls';
  filterContainer.className = 'question-filter-menu-container';
  filterTrigger.className = 'question-filter-trigger icon-button';
  filterTrigger.type = 'button';
  filterTrigger.setAttribute('aria-haspopup', 'menu');
  filterTrigger.setAttribute('aria-expanded', 'false');
  filterMenu.className = 'question-filter-menu';
  filterMenu.setAttribute('role', 'menu');
  filterMenu.setAttribute('aria-label', 'Фільтри питань');
  filterMenu.hidden = true;

  const statusLabel = createMenuLabel('Дослідження');
  const statusItems = statusFilterOptions.map((status) => createFilterMenuItem({
    label: getQuestionStatusFilterLabel(status),
    group: 'status',
    value: status,
    onChoose: (nextStatus) => {
      filterMenuController.close({ restoreFocus: true });
      requestQueryChange({ status: nextStatus });
    },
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
  const searchButton = document.createElement('button');
  searchButton.className = 'icon-button';
  searchButton.type = 'button';
  searchButton.setAttribute('aria-label', 'Пошук питань');
  searchButton.append(createSearchIcon());
  function focusSearch() {
    searchInput.focus();
  }
  searchButton.onclick = focusSearch;
  search.append(searchButton, searchInput, clearButton);
  const badge = document.createElement('span');
  badge.className = 'filter-count';
  badge.setAttribute('aria-hidden', 'true');
  filterTrigger.append(createFilterIcon(), badge);
  const tabBar = document.createElement('nav');
  tabBar.className = 'library-tabs';
  const buttons = tabs.map(([value, name]) => {
    const button = document.createElement('button');
    button.addEventListener('click', () => requestQueryChange({ status: value }));
    button.append(document.createElement('span'));
    tabBar.append(button);
    return { button, value, name };
  });
  const anchored = document.createElement('button');
  anchored.className = 'library-anchor icon-button';
  anchored.setAttribute('aria-label', 'Лише закріплені');
  anchored.title = 'Лише закріплені';
  anchored.append(createAnchorIcon());
  anchored.onclick = () => requestQueryChange({
    scope: anchored.getAttribute('aria-pressed') === 'true' ? QuestionScope.ALL : QuestionScope.ANCHORED,
  });

  resultSummary.classList.add('sr-only');
  listControls.append(search, anchored, filterContainer);
  toolbar.append(listControls, tabBar, resultSummary);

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

      rowView.render(question, { selectedQuestionId, filter });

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
    const attention = shouldShowAttention(query, counts) ? 'Потрібна увага · ' + counts.status.failed : '';
    badge.hidden = !attention;
    badge.textContent = counts.status.failed > 99 ? '99+' : String(counts.status.failed);
    filterTrigger.title = ['Фільтри', summary, attention].filter(Boolean).join(' · ');
    filterTrigger.setAttribute('aria-label', filterTrigger.title);
    anchored.setAttribute('aria-pressed', String(query.scope === QuestionScope.ANCHORED));
    for (const { button, value, name } of buttons) {
      button.firstElementChild.textContent = value === QuestionStatusFilter.DRAFT_READY ? name + ' ' + counts.status[value] : name;
      button.title = name + ' · ' + counts.status[value];
      button.setAttribute('aria-pressed', String(value === query.status));
    }
    filterTrigger.classList.toggle('has-active-filter', !tabs.some(([value]) => value === query.status));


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
    clearButton.hidden = !query.text;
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
  function resetFilters() {
    requestQueryChange({ text: '', scope: QuestionScope.ALL, status: QuestionStatusFilter.ALL });
    restoreFocus(activeId);
  }
  return { element, render, restoreFocus, search, focusSearch, resetFilters, setSelected, dispose: filterMenuController.dispose };
}
