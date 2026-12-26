import { createWorkspaceLayout, initialSelection } from './workspace-layout.js';
import { createThemeIcon, createChevronIcon, createPlusIcon, createSwitchIcon, createLogoutIcon } from './icons.js';
import { createQuestionRefresh } from './question-refresh.js';
import {
  API_URL,
  beginLogin,
  getAccessToken,
  restoreSession,
  signOut,
} from './auth.js';
import { hasAnchor } from './anchors.js';
import {
  createQuestion,
  loadQuestions,
  loadRunContext,
  materializeQuestionDraft,
  queueQuestion,
  setQuestionAnchor,
  updateQuestionText,
} from './questions-api.js';
import {
  loadRelatedThoughtReferences,
  searchThoughtReferences,
} from './thoughts-api.js';
import { createContextMenu } from './context-menu.js';
import { createQuestionEditor } from './question-editor.js';
import { createQuestionInspector } from './question-inspector.js';
import {
  getQuestionCounts,
  normalizeQuestionQuery,
  selectQuestions,
} from './question-query.js';
import { createQuestionsList } from './questions-list.js';
import {
  ThemeMode,
  nextThemeMode,
  normalizeThemeMode,
  resolveTheme,
} from './theme.js';
import { getQuestionNavigation } from './question-navigation.js';
import { QuestionStatusFilter } from './question-query.js';
import '@fontsource-variable/manrope';
import '@fontsource-variable/literata';
import '@fontsource-variable/literata/wght-italic.css';
import './styles.css';
import './styles/colors.css';
import './styles/tokens.css';
import './styles/typography.css';
import './styles/shell.css';
import './styles/controls.css';
import './styles/dialogs.css';
import './styles/research.css';
import './styles/library.css';
import './styles/reader.css';
import './styles/article.css';

const THEME_STORAGE_KEY = 'flying-questions:theme:v1';
const MAJOM_NOTE_URL_TEMPLATE = String(
  import.meta.env.VITE_MAJOM_NOTE_URL_TEMPLATE || '',
);
const systemThemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
const app = document.querySelector('#app');
const themeButton = document.querySelector('#theme-button');
let questionInspector = null;
let selectedQuestionId = null;
const questionEditor = createQuestionEditor({
  onSave: persistQuestion,
  onSaved(question) {
    showQuestion(question);
  },
});
questionInspector = createQuestionInspector({
  onToggleAnchor: toggleQuestionAnchor,
  onEdit(question) {
    questionEditor.openForEdit(question);
  },
  onQueue: queueQuestionForResearch,
  onMaterialize: materializeQuestionAnswer,
  onOpenAnswerNote: openMajomNote,
  onLoadRelatedThoughts(questionId, options) {
    return loadRelatedThoughtReferences(
      API_URL,
      getAccessToken(),
      questionId,
      options,
    );
  },
  onSearchThoughts(query, options) {
    return searchThoughtReferences(API_URL, getAccessToken(), query, options);
  },
  onLoadContext: id => loadRunContext(API_URL, getAccessToken(), id),
  onNavigate: showQuestion,
  getNavigation: id => getQuestionNavigation(visibleQuestions(), id),
  onClose: returnToLibrary,
});
let disposeAccountMenu = () => {};
let layout;
let questionsMain = null;
let questionsList = null;
let questions = [];
let refresh;
document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k'
      && questionsList && !document.querySelector('dialog[open]')) {
    event.preventDefault();
    openSearch();
  }
});
let listQuery = normalizeQuestionQuery();
let themeMode = normalizeThemeMode(document.documentElement.dataset.themeMode);

function renderThemeButton() {
  const labels = {
    [ThemeMode.SYSTEM]: 'Системний',
    [ThemeMode.LIGHT]: 'Світлий',
    [ThemeMode.DARK]: 'Темний',
  };
  const label = labels[themeMode];

  themeButton.replaceChildren(createThemeIcon(themeMode));
  themeButton.dataset.mode = themeMode;
  themeButton.title = `Вигляд: ${label}`;
  themeButton.setAttribute('aria-label', themeButton.title);
}

function applyTheme() {
  const resolvedTheme = resolveTheme(themeMode, systemThemeQuery.matches);

  document.documentElement.dataset.theme = resolvedTheme;
  document.documentElement.dataset.themeMode = themeMode;
  const surface = getComputedStyle(document.documentElement).getPropertyValue('--surface-reader').trim();
  if (surface) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', surface);
  renderThemeButton();
}

function storeThemeMode() {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, themeMode);
  } catch {
    // The selected theme still applies for this session when storage is disabled.
  }
}

function createAccountMenu(account, { sessionChecking = false } = {}) {
  const menu = document.createElement('div');
  const trigger = document.createElement('button');
  const avatar = document.createElement('span');
  const label = document.createElement('span');
  const chevron = createChevronIcon('right');
  const popover = document.createElement('div');
  let menuController = null;

  menu.className = 'account-menu';
  trigger.className = 'account-trigger';
  trigger.type = 'button';

  avatar.className = 'account-avatar';
  avatar.setAttribute('aria-hidden', 'true');
  label.className = 'account-trigger-label';

  chevron.classList.add('account-chevron');

  popover.className = 'account-popover';
  popover.setAttribute('role', 'menu');
  popover.hidden = true;

  if (sessionChecking) {
    label.textContent = 'Перевіряємо…';
    trigger.title = 'Перевіряємо сеанс';
    trigger.disabled = true;
    trigger.setAttribute('aria-busy', 'true');
    avatar.hidden = true;
  } else if (!account) {
    label.textContent = 'Увійти';
    trigger.title = 'Увійти';
    avatar.hidden = true;
    trigger.addEventListener('click', beginLogin);
  } else {
    const initial = account.email.trim().charAt(0).toUpperCase() || 'M';
    const identity = document.createElement('div');
    const menuAvatar = document.createElement('span');
    const copy = document.createElement('span');
    const email = document.createElement('strong');
    const provider = document.createElement('small');
    const firstDivider = document.createElement('div');
    const switchAccountButton = document.createElement('button');
    const secondDivider = document.createElement('div');
    const signOutButton = document.createElement('button');

    trigger.setAttribute('aria-haspopup', 'menu');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.classList.add('is-authenticated');
    trigger.title = `Обліковий запис: ${account.email}`;
    avatar.textContent = initial;
    label.textContent = 'Мій профіль';

    identity.className = 'account-popover-identity';
    menuAvatar.className = 'account-avatar account-menu-avatar';
    menuAvatar.textContent = initial;
    menuAvatar.setAttribute('aria-hidden', 'true');
    copy.className = 'account-popover-copy';
    email.textContent = account.email;
    provider.textContent = 'Majom ID';
    copy.append(email, provider);
    identity.append(menuAvatar, copy);

    firstDivider.className = 'account-menu-divider';
    firstDivider.setAttribute('role', 'separator');
    switchAccountButton.type = 'button';
    switchAccountButton.setAttribute('role', 'menuitem');
    switchAccountButton.append(createSwitchIcon(), 'Змінити обліковий запис…');
    secondDivider.className = 'account-menu-divider';
    secondDivider.setAttribute('role', 'separator');
    signOutButton.type = 'button';
    signOutButton.className = 'account-destructive';
    signOutButton.setAttribute('role', 'menuitem');
    signOutButton.append(createLogoutIcon(), 'Вийти');
    themeButton.setAttribute('role', 'menuitem');
    popover.append(
      identity,
      firstDivider,
      themeButton,
      switchAccountButton,
      secondDivider,
      signOutButton,
    );

    menuController = createContextMenu({
      container: menu,
      trigger,
      menu: popover,
      onOpen() {
        themeButton.focus();
      },
    });
    switchAccountButton.addEventListener('click', () => {
      menuController.close();
      beginLogin({ switchAccount: true });
    });
    signOutButton.addEventListener('click', async () => {
      menuController.close();
      await signOut();
      renderSignedOut();
    });
  }

  trigger.append(avatar, label);
  if (account) trigger.append(chevron);
  menu.append(trigger, popover);

  return {
    menu,
    dispose() {
      menuController?.dispose();
    },
  };
}

function createShell({ account = null, sessionChecking = false } = {}) {
  refresh?.stop();
  disposeAccountMenu();
  const shell = document.createElement('div');
  const toolbar = document.createElement('header');
  const toolbarLeading = document.createElement('div');
  const toolbarActions = document.createElement('div');
  const title = document.createElement('h1');
  const main = document.createElement('main');
  const accountMenu = createAccountMenu(account, { sessionChecking });

  shell.className = 'app-shell';
  toolbar.className = 'app-toolbar';
  toolbarLeading.className = 'app-toolbar-leading';
  toolbarActions.className = 'app-toolbar-actions';
  title.className = 'app-title';
  const prefix = document.createElement('span');
  prefix.textContent = 'Flying ';
  title.append(prefix, 'Questions');
  main.className = 'app-main';
  toolbarLeading.append(title);
  if (!account) {
    themeButton.removeAttribute('tabindex');
    themeButton.removeAttribute('role');
    toolbarActions.append(themeButton);
  }

  if (account) {
    toolbarActions.append(createNewQuestionButton());
  }

  toolbarActions.append(accountMenu.menu);
  toolbar.append(toolbarLeading, toolbarActions);

  if (account) {
    const workspace = document.createElement('div');
    const listPane = document.createElement('section');

    workspace.className = 'questions-workspace';
    listPane.className = 'questions-list-pane';
    const library = document.createElement('aside');
    library.className = 'library-pane';
    library.id = 'library';
    library.append(toolbar, listPane, accountMenu.menu);
    const placeholder = document.createElement('p');
    placeholder.className = 'reader-placeholder';
    const message = document.createElement('span');
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'button-secondary';
    reset.textContent = 'Переглянути всі питання';
    reset.hidden = true;
    reset.addEventListener('click', () => questionsList.resetFilters());
    placeholder.append(message, reset);
    workspace.append(library, questionInspector.element, placeholder);
    layout = createWorkspaceLayout(workspace, () => {
      if (questionsList && !location.hash.startsWith('#question/')) syncRoute();
    });
    main.append(workspace);
    shell.classList.add('authenticated');
    shell.append(main);
    app.replaceChildren(shell);
    disposeAccountMenu = () => {
      layout.dispose();
      questionsList?.dispose();
      accountMenu.dispose();
    };
    return listPane;
  }

  shell.append(toolbar, main);
  app.replaceChildren(shell);
  disposeAccountMenu = accountMenu.dispose;
  return main;
}

function createNewQuestionButton() {
  const button = document.createElement('button');
  const plus = document.createElement('span');
  const label = document.createElement('span');

  button.className = 'new-question-button';
  button.type = 'button';
  button.setAttribute('aria-label', 'Нове питання');
  plus.className = 'new-question-plus';
  plus.append(createPlusIcon());
  plus.setAttribute('aria-hidden', 'true');
  label.className = 'new-question-label';
  label.textContent = 'Створити';
  button.append(plus, label);
  button.addEventListener('click', () => questionEditor.openForCreate());

  return button;
}

function renderSignedOut(message = 'Увійди, щоб переглянути свої питання.') {
  questionsMain = null;
  questionsList?.dispose();
  questionsList = null;
  questions = [];
  listQuery = normalizeQuestionQuery();
  selectedQuestionId = null;
  questionInspector?.reset();
  const main = createShell();
  renderLoading(main, message);
}

function renderLoading(main, label) {
  const status = document.createElement('p');
  status.className = 'status-message';
  status.textContent = label;
  status.setAttribute('role', 'status');
  main.replaceChildren(status);
}

function replaceQuestion(updatedQuestion) {
  let replacement = updatedQuestion;
  questions = questions.map((question) => {
    if (question.id !== updatedQuestion.id) return question;

    replacement = {
      ...question,
      ...updatedQuestion,
      workflow: updatedQuestion.workflow ?? question.workflow,
    };
    return replacement;
  });
  return replacement;
}

function visibleQuestions() {
  return selectQuestions(questions, listQuery);
}

function showQuestion(question, { fromHistory = false, reveal = true } = {}) {
  if (!fromHistory) {
    const url = '#question/' + question.id;
    if (location.hash.startsWith("#question/")) history.replaceState(history.state, '', url);
    else history.pushState({ fromLibrary: true }, '', url);
  }
  selectedQuestionId = question.id;
  layout.select(question.id);
  questionsList.setSelected(question.id, reveal);
  questionInspector.open(question, listQuery.status === QuestionStatusFilter.DRAFT_READY, !fromHistory);
}

function openSearch() {
  if (!layout.split && selectedQuestionId) {
    history.replaceState(null, '', location.pathname + location.search);
    syncRoute();
  }
  questionsList.focusSearch();
}

function returnToLibrary() {
  if (history.state?.fromLibrary) history.back();
  else {
    history.replaceState(null, '', location.pathname + location.search);
    syncRoute();
  }
}

// Preview does not create a history entry or open the mobile reader.
function previewFirst() {
  const first = visibleQuestions()[0];
  selectedQuestionId = first?.id ?? null;
  layout.select(null);
  questionsList.setSelected(selectedQuestionId);
  if (first) questionInspector.open(first, listQuery.status === QuestionStatusFilter.DRAFT_READY, false);
  else questionInspector.close();
}

function syncRoute() {
  if (!questionsList) return;
  const target = initialSelection(questions, location.hash);
  if (target) return showQuestion(target, { fromHistory: true });
  const oldId = selectedQuestionId;
  if (layout.split) {
    if (oldId && !questionsList.search.contains(document.activeElement)) {
      layout.select(null);
      questionsList.restoreFocus(oldId);
      if (visibleQuestions().some(row => row.id === oldId)) return;
    }
    return previewFirst();
  }
  selectedQuestionId = null;
  questionInspector.close();
  layout.select(null);
  questionsList.setSelected(null);
  if (oldId && !questionsList.search.contains(document.activeElement)) {
    questionsList.restoreFocus(oldId);
  }
}

window.addEventListener('popstate', syncRoute);
window.addEventListener('keydown', event => {
  if (event.key === 'Escape' && location.hash.startsWith('#question/') && !event.defaultPrevented &&
      !document.querySelector('dialog[open], [aria-expanded="true"][aria-haspopup="menu"]')) {
    returnToLibrary();
  }
});

function renderQuestions() {
  if (!questionsMain) return;

  if (!questionsList) {
    questionsList = createQuestionsList({
      onQueryChange(patch) {
        listQuery = normalizeQuestionQuery({
          ...listQuery,
          ...patch,
        });
        renderQuestions();
        if (layout.split && !visibleQuestions().some(row => row.id === selectedQuestionId)) {
          history.replaceState(null, '', location.pathname + location.search);
          previewFirst();
        }
      },
      onSelect: question => showQuestion(question, { reveal: false }),
    });
    questionsMain.replaceChildren(questionsList.element);
  }

  questionInspector.updateNavigation(listQuery.status === QuestionStatusFilter.DRAFT_READY);
  refresh?.schedule();
  const visible = visibleQuestions();
  const placeholder = app.querySelector('.reader-placeholder');
  placeholder.querySelector('button').hidden = visible.length > 0 || !questions.length;
  placeholder.querySelector('span').textContent = visible.length ? 'Вибери питання зі списку'
    : listQuery.text ? 'Спробуй інший пошуковий запит'
    : questions.length ? (listQuery.status === QuestionStatusFilter.ACTIVE
      ? 'Немає питань у роботі' : 'Немає питань за цими фільтрами') : 'Створи перше питання кнопкою +';
  questionsList.render({
    questions: visible,
    query: listQuery,
    counts: getQuestionCounts(selectQuestions(questions, { ...listQuery, status: 'all' })),
    selectedQuestionId,
  });
}

async function updateQuestionAnchor(question, shouldAnchor, retriesRemaining = 1) {
  try {
    return await setQuestionAnchor(
      API_URL,
      getAccessToken(),
      question,
      shouldAnchor,
    );
  } catch (error) {
    if (error.status === 409 && error.current && retriesRemaining > 0) {
      return updateQuestionAnchor(error.current, shouldAnchor, retriesRemaining - 1);
    }
    throw error;
  }
}

async function toggleQuestionAnchor(question) {
  const updatedQuestion = await updateQuestionAnchor(question, !hasAnchor(question));
  const mergedQuestion = replaceQuestion(updatedQuestion);
  renderQuestions();
  return mergedQuestion;
}

async function persistQuestion(draft) {
  const savedQuestion = draft.mode === 'create'
    ? await createQuestion(API_URL, getAccessToken(), draft)
    : await updateQuestionText(
      API_URL,
      getAccessToken(),
      draft.question,
      draft.text,
    );

  if (draft.mode === 'create') {
    questions = [savedQuestion, ...questions];
    renderQuestions();
    return savedQuestion;
  }

  // Thought sync returns no workflow. Keep the warning accurate before the next inbox load.
  const previous = questions.find(q => q.id === savedQuestion.id);
  const run = previous?.workflow?.latest_run;
  if (run && previous.text !== savedQuestion.text) {
    savedQuestion.workflow = {
      ...previous.workflow, latest_run: { ...run, question_changed: true },
    };
  }
  const mergedQuestion = replaceQuestion(savedQuestion);
  renderQuestions();
  return mergedQuestion;
}

async function queueQuestionForResearch(question, researchContext) {
  const updatedQuestion = await queueQuestion(
    API_URL,
    getAccessToken(),
    question.id,
    { researchContext },
  );
  const mergedQuestion = replaceQuestion(updatedQuestion);
  renderQuestions();
  return mergedQuestion;
}

async function refreshQuestions() {
  questions = await loadQuestions(API_URL, getAccessToken());
  renderQuestions();
}

async function materializeQuestionAnswer(_question, runId) {
  const nav = getQuestionNavigation(visibleQuestions(), _question.id);
  const nextId = nav.next?.id ?? nav.previous?.id;
  await materializeQuestionDraft(API_URL, getAccessToken(), runId);
  const [saved] = await loadQuestions(API_URL, getAccessToken(), { ids: [_question.id] });
  if (saved?.id === _question.id) {
    replaceQuestion(saved);
    renderQuestions();
  } else await refreshQuestions();
  if (selectedQuestionId === _question.id && listQuery.status === QuestionStatusFilter.DRAFT_READY) {
    const next = visibleQuestions().find(q => q.id === nextId);
    if (next) showQuestion(next);
    else returnToLibrary();
    return null;
  }
  return questions.find((question) => question.workflow?.latest_run?.id === runId) || null;
}

function openMajomNote(noteId) {
  if (!MAJOM_NOTE_URL_TEMPLATE.includes('{noteId}')) {
    throw new Error('Не налаштовано посилання на Notes.');
  }

  window.open(
    MAJOM_NOTE_URL_TEMPLATE.replace('{noteId}', encodeURIComponent(noteId)),
    '_blank',
    'noopener',
  );
}

async function renderAuthenticated(account) {
  const main = createShell({ account });
  refresh = createQuestionRefresh({
    getQuestions: () => questions,
    load: options => loadQuestions(API_URL, getAccessToken(), options),
    apply(rows) {
      if (!rows.length || document.querySelector('dialog[open]') || questionInspector.isBusy()) return;
      for (const row of rows) replaceQuestion(row);
      renderQuestions();
      questionInspector.refresh(rows.find(row => row.id === selectedQuestionId));
    },
  });
  questionsMain = main;
  questionsList = null;
  renderLoading(main, 'Завантаження питань…');

  try {
    await refreshQuestions();
    syncRoute();
  } catch (error) {
    questionsList = null;
    const message = document.createElement('p');
    message.className = 'status-message is-error';
    message.textContent = error.message;
    main.replaceChildren(message);
  }
}

async function bootstrap() {
  const main = createShell({ sessionChecking: true });
  renderLoading(main, 'Перевіряємо сеанс…');

  try {
    const account = await restoreSession();
    if (!account) {
      renderSignedOut();
      return;
    }

    await renderAuthenticated(account);
  } catch (error) {
    renderSignedOut(error.message);
  }
}

themeButton.addEventListener('click', () => {
  themeMode = nextThemeMode(themeMode);
  storeThemeMode();
  applyTheme();
});

systemThemeQuery.addEventListener('change', () => {
  if (themeMode === ThemeMode.SYSTEM) applyTheme();
});

applyTheme();
void bootstrap();
