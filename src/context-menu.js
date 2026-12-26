export function createContextMenu({
  container,
  trigger,
  menu,
  onOpen,
} = {}) {
  let isOpen = false;

  function setOpen(nextIsOpen, { restoreFocus = false } = {}) {
    if (isOpen === nextIsOpen) return;

    isOpen = nextIsOpen;
    menu.hidden = !isOpen;
    trigger.setAttribute('aria-expanded', String(isOpen));

    if (isOpen) {
      // Tab leaves the menu; arrows move between its items.
      for (const item of items()) item.tabIndex = -1;
      onOpen?.();
      if (!menu.contains(document.activeElement)) items()[0]?.focus();
    } else if (restoreFocus) {
      trigger.focus();
    }
  }

  function handleTriggerClick() {
    setOpen(!isOpen);
  }

  function handlePointerDown(event) {
    if (isOpen && !container.contains(event.target)) setOpen(false);
  }

  function items() {
    return [...menu.querySelectorAll('[role="menuitem"], [role="menuitemradio"]')]
      .filter(item => !item.disabled && !item.hidden && item.getAttribute('aria-disabled') !== 'true');
  }

  function handleFocusOut(event) {
    if (isOpen && !menu.contains(event.relatedTarget) && event.relatedTarget !== trigger) setOpen(false);
  }

  function handleKeyDown(event) {
    if (!isOpen) return;
    if (event.key === 'Tab' && event.shiftKey && menu.contains(event.target)) {
      event.preventDefault();
      setOpen(false, { restoreFocus: true });
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false, { restoreFocus: true });
      return;
    }
    if (!container.contains(event.target)) return;
    const available = items();
    const count = available.length;
    if (!count) return;
    const index = available.indexOf(document.activeElement);
    const targets = {
      ArrowDown: (index + 1) % count,
      ArrowUp: index <= 0 ? count - 1 : index - 1,
      Home: 0,
      End: count - 1,
    };
    if (Object.hasOwn(targets, event.key)) {
      event.preventDefault();
      available[targets[event.key]].focus();
    }
  }

  container.addEventListener('focusout', handleFocusOut);

  trigger.addEventListener('click', handleTriggerClick);
  document.addEventListener('pointerdown', handlePointerDown);
  document.addEventListener('keydown', handleKeyDown);

  return {
    close(options) {
      setOpen(false, options);
    },
    dispose() {
      container.removeEventListener('focusout', handleFocusOut);
      trigger.removeEventListener('click', handleTriggerClick);
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    },
  };
}
