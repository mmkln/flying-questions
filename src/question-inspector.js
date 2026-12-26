import { getQuestionDensity, readingMinutes } from './question-content.js';
import { hasAnchor } from './anchors.js';
import { createContextMenu } from './context-menu.js';
import {
  createAnchorIcon,
  createClipIcon,
  createCheckIcon,
  createChevronIcon,
  createMoreIcon,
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
    <section class="reader-toolbar">
      <button class="library-back"></button>
      <p class="reading-meta"></p>
      <div class="reader-actions">
        <button class="reader-anchor"></button>
        <button class="reader-size" aria-label="Larger text" title="Збільшений текст">Aa</button>
        <div class="question-inspector-menu-container">
          <button aria-label="Question actions" aria-haspopup="menu" aria-expanded="false"></button>
          <div class="question-inspector-menu" role="menu" hidden>
            <button class="reader-edit" role="menuitem">Редагувати питання</button>
            <button class="menu-prev" role="menuitem">Попереднє питання</button>
            <button class="menu-next" role="menuitem">Наступне питання</button>
          </div>
        </div>
      </div>
    </section>
    <div class="reading-scroll">
      <div class="reading-column">
        <div class="reading-heading">
          <h1 id="question-heading" tabindex="-1"></h1>
          <button class="heading-toggle" aria-controls="question-heading" aria-expanded="false" hidden>Показати повністю</button>
        </div>
        <button class="context-toggle" aria-expanded="false" aria-controls="reading-context"></button>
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
          <button type="button" aria-label="Попередня чернетка"></button>
          <span aria-live="polite"></span>
        </div>
        <span class="review-hint"></span>
        <button class="reader-next"><span>Наступна</span><span>Далі</span> →</button>
        <button class="question-inspector-primary"></button>
      </div>
    </div>`;
  const find = selector => element.querySelector(selector);
  const title = find('h1');
  const scroll = find('.reading-scroll');
  const back = find('.library-back');
  const previous = find('.menu-prev');
  const next = find('.menu-next');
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
  const anchor = find('.reader-anchor');
  const size = find('.reader-size');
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
    toggle.replaceChildren(createClipIcon(), count ? 'Контекст · ' + count : 'Контекст');
  }
  const edit = find('[role=menuitem]');
  const trigger = find('[aria-haspopup]');
  const art = find('.answer-art');
  art.onerror = () => { art.hidden = true; };
  trigger.append(createMoreIcon());
  anchor.append(createAnchorIcon());
  const menu = createContextMenu({
    container: trigger.parentElement, trigger, menu: find('[role=menu]'),
    onOpen() {
      const room = window.innerHeight - trigger.getBoundingClientRect().bottom;
      trigger.parentElement.classList.toggle('above', room < find('[role=menu]').offsetHeight + 10);
      edit.focus();
    },
  });
  const reader = createQuestionReader();
  const context = createResearchContextEditor({
    onAddThoughts: ({ selectedThoughts }) => picker.open({ questionId: current.id, selectedThoughts }),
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
    menu.close();
    current = null;
    element.hidden = true;
    setContextOpen(false);
  }

  function renderControls() {
    const nav = getNavigation(current.id);
    previous.disabled = !nav.previous || busy;
    next.disabled = !nav.next || busy;
    const review = presentation.state === DETAIL_STATE.REVIEW_DRAFT;
    const pending = getResearchProgress(presentation.state) !== null;
    position.hidden = !draftList || !review || nav.index < 0;
    previousDraft.disabled = previous.disabled;
    position.querySelector('span').textContent = position.hidden ? '' : (nav.index + 1) + ' з ' + nav.total;
    nextDraft.hidden = !nav.next || !(review || pending);
    nextDraft.firstElementChild.textContent = review ? 'Далі без збереження' : 'Наступне питання';
    nextDraft.disabled = busy;
    primary.dataset.action = presentation.primaryAction?.action || '';
    primary.hidden = !presentation.primaryAction;
    primary.textContent = presentation.primaryAction?.label || '';
    find('.reader-dock').hidden = nextDraft.hidden && primary.hidden;
    primary.disabled = anchor.disabled = edit.disabled = busy;
    context.element.inert = busy;
    const anchored = hasAnchor(current);
    anchor.setAttribute('aria-pressed', String(anchored));
    anchor.title = anchored ? 'Remove from anchors' : 'Add to anchors';
    anchor.setAttribute('aria-label', anchor.title);
  }

  function updateNavigation(isDraftList) {
    draftList = isDraftList;
    back.textContent = draftList ? '← Чернетки' : '← Усі питання';
    if (current) renderControls();
  }

  function open(question, isDraftList = false, focus = true) {
    rememberContext();
    revision++;
    menu.close();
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
    element.dataset.questionDensity = getQuestionDensity(question.text);
    const changed = isDraft && run.question_changed;
    find('.snapshot-warning').hidden = !changed;
    const ready = state === DETAIL_STATE.READY_FOR_RESEARCH;
    find('.review-hint').hidden = !ready;
    find('.review-hint').textContent = ready ? 'Спочатку отримаєш чернетку' : '';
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
      : ready ? 'Нове питання'
      : failed ? 'Потрібна увага'
      : presentation.answerNoteId ? 'Збережено в Notes'
      : presentation.title;
    meta.replaceChildren(label);
    if (presentation.answerNoteId) meta.prepend(createCheckIcon());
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
  previousDraft.onclick = previous.onclick = () => { menu.close(); onNavigate(getNavigation(current.id).previous); };
  nextDraft.onclick = next.onclick = () => { menu.close(); onNavigate(getNavigation(current.id).next); };
  size.setAttribute('aria-pressed', 'false');
  size.onclick = () => {
    menu.close();
    size.setAttribute('aria-pressed', String(element.classList.toggle('large-type')));
  };
  edit.onclick = () => {
    menu.close();
    onEdit(current);
  };

  async function perform(action) {
    if (busy || !current) return;
    const question = current;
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
        error.textContent = reason.message || 'Could not update this question.';
        error.hidden = false;
      }
    } finally {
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
