export function initialSelection(rows, hash, rememberedId, split) {
  const direct = rows.find(row => hash === '#question/' + row.id);
  if (direct || !split) return direct ?? null;
  return rows.find(row => row.id === rememberedId) ?? rows[0] ?? null;
}

export function createWorkspaceLayout(root, accountId) {
  const desktop = matchMedia('(min-width: 1000px)');
  const key = 'flying-questions:last:' + accountId;
  const toggle = root.querySelector('.sidebar-toggle');
  function collapse(value) {
    root.classList.toggle('is-collapsed', desktop.matches && value);
    toggle.setAttribute('aria-expanded', String(!root.classList.contains('is-collapsed')));
  }
  toggle.onclick = () => collapse(!root.classList.contains('is-collapsed'));
  collapse(false);
  return {
    desktop, collapse,
    initial(rows, hash) {
      let id;
      try { id = localStorage.getItem(key); } catch { /* Storage is optional. */ }
      return initialSelection(rows, hash, id, desktop.matches);
    },
    select(id) {
      root.classList.toggle('has-selection', Boolean(id));
      if (!id) return collapse(false);
      try { localStorage.setItem(key, id); } catch { /* Private browsing. */ }
    },
  };
}
