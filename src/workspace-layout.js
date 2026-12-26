export function initialSelection(rows, hash) {
  return rows.find(row => hash === '#question/' + row.id) ?? null;
}

export function createWorkspaceLayout(root, onChange) {
  const split = matchMedia('(min-width: 1000px)');
  split.addEventListener('change', onChange);
  return {
    dispose() { split.removeEventListener('change', onChange); },
    get split() { return split.matches; },
    select(id) {
      root.classList.toggle('has-selection', Boolean(id));
    },
  };
}
