export function initialSelection(rows, hash) {
  return rows.find(row => hash === '#question/' + row.id) ?? null;
}

export function createWorkspaceLayout(root) {
  const list = root.querySelector('.library-pane');
  return {
    enter(button, open) {
      if (!document.startViewTransition ||
          !matchMedia('(min-width:1000px) and (prefers-reduced-motion:no-preference)').matches) {
        return open();
      }
      button.classList.add('entering');
      document.startViewTransition(() => {
        button.classList.remove('entering');
        open();
      });
    },
    select(id) {
      root.classList.toggle('has-selection', Boolean(id));
      list.hidden = Boolean(id);
    },
  };
}
