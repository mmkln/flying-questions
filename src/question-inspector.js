import { getQuestionDensity, readingMinutes } from './question-content.js';
import { hasAnchor } from './anchors.js';
import {
  createAlertIcon,
  createArrowIcon,
  createExternalLinkIcon,
  createAnchorIcon,
  createClipIcon,
  createCheckIcon,
  createDocumentIcon,
  createChevronIcon,
  createEditIcon,
} from './icons.js';
import {
  DETAIL_CONTEXT_MODE,
  DETAIL_STATE,
  getQuestionDetailPresentation,
  getSnapshotPresentation,
  getResearchProgress,
} from './question-detail-presentation.js';
import { createResearchContextEditor } from './research-context-editor.js';
import { researchContextFromWorkflow } from './research-context.js';
import { createThoughtPicker } from './thought-picker.js';

import { createQuestionReader } from './question-reader.js';

export function createQuestionInspector({
  onToggleAnchor, onQueue, onMaterialize, onOpenAnswerNote, onEdit,
  onLoadContext, onLoadRelatedThoughts, onSearchThoughts,
  onClose, onNavigate, getNavigation,
}) {
  const element = document.createElement('section');
  element.hidden = true;
  element.className = 'detail-page';
  element.innerHTML = `
    <div class="reader-toolbar-frame">
      <section class="reader-toolbar">
        <button class="library-back button-disclosure"></button>
        <p class="reading-meta"></p>
        <div class="reader-actions">
          <button class="reader-anchor icon-button"></button>
          <button class="reader-size icon-button" aria-label="Збільшений текст" title="Збільшений текст">Aa</button>
          <button class="reader-edit icon-button" aria-label="Редагувати питання" title="Редагувати питання"></button>
        </div>
      </section>
    </div>
    <div class="reading-scroll">
      <div class="reading-column">
        <div class="reading-heading">
          <h1 id="question-heading" tabindex="-1"></h1>
          <button class="heading-toggle button-disclosure" aria-controls="question-heading" aria-expanded="false" hidden>Показати повністю</button>
        </div>
        <button class="context-toggle button-disclosure" aria-expanded="false" aria-controls="reading-context"></button>
        <ol class="research-progress" aria-label="Етапи дослідження" hidden>
          <li>У черзі</li><li>Досліджується</li><li>Чернетка</li>
        </ol>
        <p class="research-state" role="status" hidden></p>
        <p class="snapshot-warning" role="status" hidden>Чернетка відповідає на попередню версію питання. Саме її буде збережено в Notes.</p>
        <section id="reading-context" hidden><p role="status"></p><p class="original-question" hidden></p></section>
        <img class="answer-art" alt="" referrerpolicy="no-referrer" hidden>
        <h2 class="answer-headline" hidden></h2>
      </div>
    </div>
    <div class="reader-footer">
      <p role="alert" hidden></p>
      <div class="reader-dock">
        <div class="reader-position" hidden>
          <button class="icon-button" type="button" aria-label="Попередня чернетка"></button>
          <span aria-live="polite"></span>
        </div>
        <button class="reader-next button-secondary"><span>Наступна</span><span>Далі</span></button>
        <button class="question-inspector-primary button-primary"></button>
      </div>
    </div>`;
  const find = selector => element.querySelector(selector);
  const title = find('h1');
  const scroll = find('.reading-scroll');
  const back = find('.library-back');
  const progress = find('.research-progress');
  const position = find('.reader-position');
  const previousDraft = position.querySelector('button');
  previousDraft.append(createChevronIcon('up'));
  const expand = find('.heading-toggle');
  function setExpanded(value) {
    title.classList.toggle('is-expanded', value);
    expand.setAttribute('aria-expanded', String(value));
    expand.textContent = value ? 'Згорнути' : 'Показати повністю';
    if (!value) {
      expand.hidden = title.scrollHeight <= title.clientHeight + (parseFloat(window.getComputedStyle(title).lineHeight) || 2) / 2;
    }
  }
  expand.onclick = () => {
    const collapsing = title.classList.contains('is-expanded');
    setExpanded(!collapsing);
    if (collapsing) scroll.scrollTop = 0;
  };
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(() => {
      if (!element.hidden && !title.classList.contains('is-expanded')) setExpanded(false);
    });
    observer.observe(title);
  }
  const nextDraft = find('.reader-next');
  nextDraft.append(createArrowIcon());
  const anchor = find('.reader-anchor');
  const size = find('.reader-size');
  const dock = find('.reader-dock');
  const primary = find('.question-inspector-primary');
  const error = find('[role=alert]');
  const details = find('#reading-context');
  const toggle = find('.context-toggle');
  const message = details.querySelector('[role=status]');
  const original = find('.original-question');
  function setContextOpen(open) {
    details.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  }
  function showCount(count) {
    toggle.replaceChildren(createClipIcon(), count ? 'Контекст · ' + count : 'Контекст', createChevronIcon('down'));
  }
  const edit = find('.reader-edit');
  const art = find('.answer-art');
  art.onerror = () => { art.hidden = true; };
  edit.append(createEditIcon());
  anchor.append(createAnchorIcon());
  const reader = createQuestionReader();
  const context = createResearchContextEditor({
    onAddThoughts: ({ selectedThoughts }) => picker.open({
      questionId: current.id, selectedThoughts, anchor: context.composer,
    }),
  });
  const picker = createThoughtPicker({
    loadSuggestions: onLoadRelatedThoughts,
    searchThoughts: onSearchThoughts,
    onDone: thoughts => context.setThoughts(thoughts),
  });
  const column = find('.reading-column');
  column.append(reader.element);

  const drafts = new Map();
  let current = null;
  let presentation;
  let draftList = false;
  let busy = false;
  let contextLoaded = false;
  let revision = 0;

  function rememberContext() {
    if (current && presentation.contextMode === DETAIL_CONTEXT_MODE.EDITABLE) {
      drafts.set(current.id, context.getValue());
    }
  }

  function close() {
    rememberContext();
    revision++;
    current = null;
    element.hidden = true;
    setContextOpen(false);
  }

  function renderControls() {
    const nav = getNavigation(current.id);
    const review = presentation.state === DETAIL_STATE.REVIEW_DRAFT;
    const pending = getResearchProgress(presentation.state) !== null;
    position.hidden = !draftList || !review || nav.index < 0;
    previousDraft.disabled = !nav.previous || busy;
    position.querySelector('span').textContent = position.hidden ? '' : (nav.index + 1) + ' з ' + nav.total;
    nextDraft.hidden = !nav.next || !(review || pending);
    nextDraft.firstElementChild.textContent = review ? 'Далі без збереження' : 'Наступне питання';
    nextDraft.disabled = busy;
    primary.dataset.action = presentation.primaryAction?.action || '';
    primary.hidden = !presentation.primaryAction;
    primary.replaceChildren(presentation.primaryAction?.label || '');
    if (primary.dataset.action === 'open-answer-note') primary.append(createExternalLinkIcon());
    const composing = presentation.contextMode === DETAIL_CONTEXT_MODE.EDITABLE;
    const host = composing ? context.actionSlot : dock;
    if (primary.parentElement !== host) host.append(primary);
    const actionCount = [nextDraft, primary].filter(button => button.parentElement === dock && !button.hidden).length;
    dock.hidden = position.hidden && !actionCount;
    dock.classList.toggle('is-single', position.hidden && actionCount === 1);
    primary.disabled = anchor.disabled = edit.disabled = busy;
    context.element.inert = busy;
    const anchored = hasAnchor(current);
    anchor.setAttribute('aria-pressed', String(anchored));
    anchor.title = anchored ? 'Відкріпити питання' : 'Закріпити питання';
    anchor.setAttribute('aria-label', 'Закріпити питання');
  }

  function updateNavigation(isDraftList) {
    draftList = isDraftList;
    back.replaceChildren(createArrowIcon('left'), draftList ? 'Чернетки' : 'Усі питання');
    if (current) renderControls();
  }

  function open(question, isDraftList = false, focus = true) {
    rememberContext();
    revision++;
    current = question;
    presentation = getQuestionDetailPresentation(question);
    const { state, contextMode, draft, answer } = presentation;
    const isDraft = state === DETAIL_STATE.REVIEW_DRAFT;
    element.hidden = false;
    error.hidden = true;
    const body = draft || presentation.content || answer?.text || '';
    const run = question.workflow?.latest_run;
    size.hidden = !body;
    element.dataset.state = state;
    title.textContent = question.text;
    element.dataset.questionDensity = getQuestionDensity(title.textContent);
    const changed = isDraft && run.question_changed;
    find('.snapshot-warning').hidden = !changed;
    const saved = researchContextFromWorkflow(question.workflow);
    showCount(saved.thoughts.length);
    original.hidden = true;
    original.textContent = '';
    const headline = find('.answer-headline');
    headline.textContent = body ? run?.answer_headline?.trim() || '' : '';
    headline.hidden = !headline.textContent;
    reader.render(body, { hasHeadline: !headline.hidden });
    const src = body && run?.illustration_url;
    if (src && /^(https:\/\/|\/(?!\/))/.test(src)) {
      if (art.getAttribute('src') !== src) {
        art.hidden = false;
        art.src = src;
      }
    } else {
      art.hidden = true;
      art.removeAttribute('src');
    }
    setExpanded(false);
    element.scrollTop = 0;
    const meta = find('.reading-meta');
    const minutes = readingMinutes(body);
    const step = getResearchProgress(state);
    const failed = state === DETAIL_STATE.FAILED;
    const label = isDraft ? 'Чернетка ШІ' + (minutes ? ' · ' + minutes + ' хв' : '')
      : state === DETAIL_STATE.READY_FOR_RESEARCH ? 'Нове питання'
      : failed ? 'Потрібна увага'
      : presentation.answerNoteId ? 'Збережено в Notes'
      : presentation.title;
    meta.replaceChildren(label);
    if (presentation.answerNoteId) meta.prepend(createCheckIcon());
    else if (state === DETAIL_STATE.READY_FOR_RESEARCH) meta.prepend(createDocumentIcon());
    progress.hidden = step === null;
    Array.from(progress.children).forEach((item, index) => {
      if (index === step) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
      item.classList.toggle('completed', step !== null && index < step);
    });
    const status = find('.research-state');
    status.hidden = !failed && step === null;
    status.textContent = failed ? presentation.title + '. Контекст збережено.'
      : presentation.description || '';
    if (failed) status.prepend(createAlertIcon());
    const readOnly = contextMode === DETAIL_CONTEXT_MODE.SUMMARY;
    if (isDraft) details.append(context.element);
    else column.insertBefore(context.element, reader.element);
    context.setValue(readOnly ? (isDraft ? {} : saved) : drafts.get(question.id) ?? saved);
    context.setMode(contextMode);
    toggle.hidden = !isDraft || !presentation.runId;
    setContextOpen(false);
    message.textContent = '';
    contextLoaded = !isDraft;
    updateNavigation(isDraftList);
    scroll.scrollTop = 0;
    if (focus) title.focus({ preventScroll: true });
  }

  toggle.onclick = async () => {
    setContextOpen(details.hidden);
    if (details.hidden || contextLoaded || !current) return;
    contextLoaded = true;
    const version = revision;
    message.textContent = 'Завантаження контексту…';
    try {
      const snapshot = await onLoadContext(presentation.runId);
      if (version !== revision) return;
      const view = getSnapshotPresentation(snapshot, current.text);
      original.hidden = !view.original;
      original.textContent = view.original ? 'Початкове питання: ' + view.original : '';
      context.setValue(snapshot);
      showCount(view.count);
      message.textContent = '';
      if (view.empty) {
        setContextOpen(false);
        if (document.activeElement === toggle) title.focus({ preventScroll: true });
        toggle.hidden = true;
      }
    } catch {
      if (version === revision) contextLoaded = false;
      if (version === revision) message.textContent = 'Не вдалося завантажити контекст. Відкрий його ще раз.';
    }
  };

  back.onclick = onClose;
  previousDraft.onclick = () => onNavigate(getNavigation(current.id).previous);
  nextDraft.onclick = () => onNavigate(getNavigation(current.id).next);
  size.setAttribute('aria-pressed', 'false');
  size.onclick = () => {
    size.setAttribute('aria-pressed', String(element.classList.toggle('large-type')));
  };
  edit.onclick = () => {
    onEdit(current);
  };

  async function perform(action) {
    if (busy || !current) return;
    const question = current;
    const source = action === 'anchor' ? anchor : primary;
    source.setAttribute('aria-busy', 'true');
    busy = true;
    error.hidden = true;
    renderControls();
    try {
      let updated;
      if (action === 'anchor') {
        updated = await onToggleAnchor(question);
      } else if (action === 'queue') {
        updated = await onQueue(question, context.getValue());
        drafts.delete(question.id);
      } else if (action === 'create-answer') {
        updated = await onMaterialize(question, presentation.runId);
      } else if (action === 'open-answer-note') {
        onOpenAnswerNote(presentation.answerNoteId);
      }
      if (!updated || current?.id !== question.id) return;
      if (action === 'anchor') current = updated;
      else {
        current = null;
        open(updated, draftList);
      }
    } catch (reason) {
      if (current?.id === question.id) {
        error.textContent = reason.message || 'Не вдалося оновити питання.';
        error.hidden = false;
      }
    } finally {
      source.removeAttribute('aria-busy');
      busy = false;
      if (current) renderControls();
    }
  }
  anchor.onclick = () => perform('anchor');
  primary.onclick = () => perform(presentation.primaryAction?.action);
  function refresh(updated) {
    if (!current) return;
    if (updated && !busy) {
      const pageTop = element.scrollTop;
      const top = scroll.scrollTop;
      const focused = document.activeElement;
      const expanded = title.classList.contains('is-expanded');
      open(updated, draftList);
      if (expanded) setExpanded(true);
      element.scrollTop = pageTop;
      scroll.scrollTop = top;
      if (focused?.isConnected && focused !== document.body) focused.focus({preventScroll: true});
    } else renderControls();
  }

  return { element, open, close, refresh, updateNavigation, isBusy: () => busy, reset() { close(); drafts.clear(); } };
}
