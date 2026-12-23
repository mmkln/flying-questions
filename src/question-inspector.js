import { questionTitle, readingMinutes } from './question-content.js';
import { hasAnchor } from './anchors.js';
import { createContextMenu } from './context-menu.js';
import {
  createAnchorIcon,
  createClipIcon,
  createChevronIcon,
  createAlertIcon,
  createMoreIcon,
} from './icons.js';
import {
  DETAIL_CONTEXT_MODE,
  DETAIL_STATE,
  getQuestionDetailPresentation,
} from './question-detail-presentation.js';
import { formatQuestionDate } from './questions-list.js';
import { createResearchContextEditor } from './research-context-editor.js';
import { hasResearchContext, researchContextFromWorkflow } from './research-context.js';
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
    <header class="reader-toolbar">
      <button class="library-back"></button>
      <nav aria-label="Questions">
        <button aria-label="Previous question"></button>
        <span aria-live="polite"></span>
        <button aria-label="Next question"></button>
      </nav>
      <div class="reader-actions">
        <button class="reader-anchor"></button>
        <button class="reader-size" aria-label="Larger text">Aa</button>
        <div class="question-inspector-menu-container">
          <button aria-label="Question actions" aria-haspopup="menu" aria-expanded="false"></button>
          <div class="question-inspector-menu" role="menu" hidden>
            <button class="question-inspector-menu-item" role="menuitem">Edit question</button>
          </div>
        </div>
      </div>
    </header>
    <div class="reading-scroll">
      <div class="reading-column">
        <p class="reading-meta"></p>
        <div class="reading-heading">
          <h1 id="question-heading" tabindex="-1"></h1>
          <button class="heading-toggle" aria-controls="question-heading" aria-expanded="false" hidden>Show full question</button>
        </div>
        <div class="research-state"><h2></h2><p></p></div>
        <p class="snapshot-warning" role="status" hidden>This draft answers an earlier version of your question. Notes will use that version.</p>
        <details><summary></summary><p role="status"></p><p class="original-question"></p></details>
      </div>
    </div>
    <div class="reader-footer">
      <p role="alert" hidden></p>
      <div class="reader-dock">
        <span class="review-hint">You review the draft before saving.</span>
        <button class="reader-next">Next draft →</button>
        <button class="question-inspector-primary"></button>
      </div>
    </div>`;
  const find = selector => element.querySelector(selector);
  const title = find('h1');
  const scroll = find('.reading-scroll');
  const back = find('.library-back');
  const previous = find('nav button');
  const next = find('nav button:last-child');
  previous.append(createChevronIcon('up'));
  next.append(createChevronIcon('down'));
  find('.research-state').prepend(createAlertIcon());
  const expand = find('.heading-toggle');
  function setExpanded(value) {
    title.classList.toggle('is-expanded', value);
    expand.setAttribute('aria-expanded', String(value));
    expand.textContent = value ? 'Show less' : 'Show full question';
    if (!value) {
      expand.hidden = title.scrollHeight <= title.clientHeight + 1;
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
  const details = find('details');
  const message = find('details p');
  const edit = find('[role=menuitem]');
  const trigger = find('[aria-haspopup]');
  trigger.append(createMoreIcon());
  anchor.append(createAnchorIcon());
  const menu = createContextMenu({
    container: trigger.parentElement, trigger, menu: find('[role=menu]'),
    onOpen: () => edit.focus(),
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
    details.open = false;
  }

  function renderControls() {
    const nav = getNavigation(current.id);
    find('nav').hidden = nav.index < 0;
    find('nav span').textContent = (nav.index + 1) + ' of ' + nav.total;
    previous.disabled = !nav.previous || busy;
    next.disabled = !nav.next || busy;
    nextDraft.hidden = !draftList || !nav.next;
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

  function open(question, isDraftList = false) {
    rememberContext();
    revision++;
    current = question;
    draftList = isDraftList;
    presentation = getQuestionDetailPresentation(question);
    const { state, contextMode, draft, answer } = presentation;
    const isDraft = state === DETAIL_STATE.REVIEW_DRAFT;
    element.hidden = false;
    error.hidden = true;
    back.replaceChildren(createChevronIcon('left'), draftList ? 'Drafts' : 'Library');
    element.dataset.state = state;
    title.textContent = questionTitle(question);
    const changed = isDraft && question.workflow.latest_run.question_changed;
    find('.snapshot-warning').hidden = !changed;
    find('.review-hint').hidden = state !== DETAIL_STATE.READY_FOR_RESEARCH;
    const saved = researchContextFromWorkflow(question.workflow);
    const count = saved.thoughts.length;
    const contextLabel = count ? 'Context · ' + count + (count === 1 ? ' thought' : ' thoughts') : 'Context';
    find('summary').replaceChildren(createClipIcon(), isDraft ? contextLabel : 'Research context');
    find('.original-question').textContent = '';
    column.dataset.state = state;
    reader.render(draft || answer?.text || '');
    const minutes = readingMinutes(reader.element.textContent);
    setExpanded(false);
    find('.reading-meta').textContent = [
      isDraft ? 'AI draft' : null,
      formatQuestionDate(isDraft && question.workflow.latest_run.finished_at || question.created_at),
      minutes ? minutes + ' min read' : null,
    ].filter(Boolean).join('   ·   ');
    find('.research-state').hidden = state === DETAIL_STATE.READY_FOR_RESEARCH || !presentation.title || state === DETAIL_STATE.ANSWER;
    find('h2').textContent = presentation.title || '';
    find('.research-state p').textContent = presentation.description || '';
    const readOnly = contextMode === DETAIL_CONTEXT_MODE.SUMMARY;
    if (readOnly) details.append(context.element);
    else column.insertBefore(context.element, reader.element);
    context.setValue(readOnly ? (isDraft ? {} : saved) : drafts.get(question.id) ?? saved);
    context.setMode(contextMode, { showInstructions: state === DETAIL_STATE.FAILED });
    details.hidden = !readOnly;
    details.open = false;
    message.textContent = '';
    contextLoaded = !isDraft;
    renderControls();
    scroll.scrollTop = 0;
    title.focus({ preventScroll: true });
  }

  details.ontoggle = async () => {
    if (!details.open || contextLoaded || !current) return;
    const version = revision;
    message.textContent = 'Loading context…';
    try {
      const snapshot = await onLoadContext(presentation.runId);
      if (version !== revision) return;
      find('.original-question').textContent = snapshot.question || current.text;
      context.setValue(snapshot);
      message.textContent = hasResearchContext(snapshot) ? '' : 'No additional context.';
      contextLoaded = true;
    } catch {
      if (version === revision) message.textContent = 'Could not load context. Reopen to retry.';
    }
  };

  back.onclick = onClose;
  previous.onclick = () => onNavigate(getNavigation(current.id).previous);
  nextDraft.onclick = next.onclick = () => onNavigate(getNavigation(current.id).next);
  size.setAttribute('aria-pressed', 'false');
  size.onclick = () => size.setAttribute('aria-pressed', String(element.classList.toggle('large-type')));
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
      const top = scroll.scrollTop;
      const focused = document.activeElement;
      const expanded = title.classList.contains('is-expanded');
      open(updated, draftList);
      if (expanded) setExpanded(true);
      scroll.scrollTop = top;
      if (focused?.isConnected && focused !== document.body) focused.focus({preventScroll: true});
    } else renderControls();
  }

  return { element, open, close, refresh, isBusy: () => busy, reset() { close(); drafts.clear(); } };
}
