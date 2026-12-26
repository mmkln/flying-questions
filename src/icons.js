const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

function createOutlineIcon(elements) {
  const icon = document.createElementNS(SVG_NAMESPACE, 'svg');

  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('fill', 'none');
  icon.setAttribute('stroke', 'currentColor');
  icon.setAttribute('stroke-width', '1.8');
  icon.setAttribute('stroke-linecap', 'round');
  icon.setAttribute('stroke-linejoin', 'round');
  icon.setAttribute('aria-hidden', 'true');

  elements.forEach(([tagName, attributes]) => {
    const element = document.createElementNS(SVG_NAMESPACE, tagName);
    Object.entries(attributes).forEach(([name, value]) => {
      element.setAttribute(name, value);
    });
    icon.append(element);
  });

  return icon;
}

export function createDocumentIcon() {
  return createOutlineIcon([['path', { d: 'M5 2h9l5 5v15H5z M14 2v5h5' }]]);
}

export function createAnchorIcon() {
  return createOutlineIcon([
    ['circle', { cx: '12', cy: '5', r: '3' }],
    ['path', { d: 'M12 8v12M8 10h8' }],
    ['path', { d: 'M5 14a7 7 0 0 0 14 0' }],
    ['path', { d: 'm5 14-2 2M19 14l2 2' }],
  ]);
}

export function createQuestionIcon() {
  return createOutlineIcon([
    ['path', { d: 'M8.8 8.6a3.4 3.4 0 1 1 4.7 3.15C12.45 12.3 12 13.05 12 14.4' }],
    ['path', { d: 'M12 18.5h.01' }],
  ]);
}

export function createEditIcon() {
  return createOutlineIcon([
    ['path', { d: 'M3 21l4.8-1.2L20.3 7.3a2.55 2.55 0 0 0-3.6-3.6L4.2 16.2Z' }],
    ['path', { d: 'm14.5 5.9 3.6 3.6' }],
  ]);
}

export function createCloseIcon() {
  return createOutlineIcon([['path', { d: 'M5 5l14 14M19 5 5 19' }]]);
}

export function createArrowIcon(direction = 'right') {
  const d = direction === 'left' ? 'M21 12H3m7-7-7 7 7 7' : 'M3 12h18m-7-7 7 7-7 7';
  return createOutlineIcon([['path', { d }]]);
}

export function createExternalLinkIcon() {
  return createOutlineIcon([['path', { d: 'M5 19 19 5M6 5h13v13' }]]);
}

export function createThemeIcon(mode) {
  if (mode === 'light') return createOutlineIcon([
    ['circle', { cx:12, cy:12, r:4 }],
    ['path', { d:'M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4' }],
  ]);
  if (mode === 'dark') return createOutlineIcon([
    ['path', { d:'M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z' }],
  ]);
  return createOutlineIcon([
    ['rect', { x:3, y:4, width:18, height:13, rx:2 }],
    ['path', { d:'M8 21h8M12 17v4' }],
  ]);
}

export function createSwitchIcon() {
  return createOutlineIcon([['path', {d:'M3 7h17l-4-4M21 17H4l4 4'}]]);
}
export function createLogoutIcon() {
  return createOutlineIcon([['path', {d:'M10 4H4v16h6M10 12h11m-5-5 5 5-5 5'}]]);
}
export function createSearchIcon() {
  return createOutlineIcon([['circle', {cx:10,cy:10,r:7}],['path',{d:'m15 15 6 6'}]]);
}
export function createFilterIcon() {
  return createOutlineIcon([['path',{d:'M2 7h3m6 0h11M2 17h11m6 0h3'}],
    ['circle',{cx:8,cy:7,r:3}],['circle',{cx:16,cy:17,r:3}]]);
}
export function createClipIcon() {
  return createOutlineIcon([['path',{d:'M21 11 12 20A6 6 0 0 1 3.5 11.5l9-9a4 4 0 0 1 5.7 5.7l-9 9a2 2 0 0 1-2.8-2.8l8-8'}]]);
}

export function createClockIcon() {
  return createOutlineIcon([['circle', {cx:12, cy:12, r:10}], ['path', {d:'M12 5v7l5 3'}]]);
}

export function createResearchIcon() {
  return createOutlineIcon([['path', {d:'M2 9v6M7 5v14M12 2v20M17 7v10M22 10v4'}]]);
}

export function createAlertIcon() {
  return createOutlineIcon([['circle', {cx:12, cy:12, r:10}], ['path', {d:'M12 6v7M12 17v.1'}]]);
}

export function createPlusIcon() {
  return createOutlineIcon([['path', {d:'M12 3v18M3 12h18'}]]);
}

export function createChevronIcon(direction) {
  const icon = createOutlineIcon([['path', {d:'m15 4-8 8 8 8'}]]);
  icon.classList.add('chevron-' + direction);
  return icon;
}

export function createCheckIcon() {
  return createOutlineIcon([['path', {d:'m4 12 5 5L20 6'}]]);
}
export function createStateIcon(state) {
  switch (state) {
    case 'failed': return createAlertIcon();
    case 'in_progress': return createOutlineIcon([['path',{d:'M2 12h5l3-9 4 18 3-9h5'}]]);
    case 'queued': return createClockIcon();
    case 'closed': return createOutlineIcon([['path',{d:'M5 3h14v18l-7-5-7 5Z'}]]);
    case 'draft_ready': return createEditIcon();
    default: return createOutlineIcon([['circle',{cx:12,cy:12,r:10}]]);
  }
}
