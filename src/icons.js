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
    ['path', { d: 'm4 20 4.1-1 10.5-10.5a2.1 2.1 0 0 0-3-3L5.1 16 4 20Z' }],
    ['path', { d: 'm13.8 7.3 3 3' }],
  ]);
}

export function createMoreIcon() {
  return createOutlineIcon([
    ['circle', { cx: '5', cy: '12', r: '1.25', fill: 'currentColor', stroke: 'none' }],
    ['circle', { cx: '12', cy: '12', r: '1.25', fill: 'currentColor', stroke: 'none' }],
    ['circle', { cx: '19', cy: '12', r: '1.25', fill: 'currentColor', stroke: 'none' }],
  ]);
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
    case 'in_progress': return createOutlineIcon([['circle',{cx:12,cy:12,r:10,'stroke-dasharray':'1 4.23'}]]);
    case 'queued': return createOutlineIcon([['path',{d:'M2 7 12 2 22 7 12 12ZM2 12l10 5 10-5M2 17l10 5 10-5'}]]);
    case 'closed': return createCheckIcon();
    case 'draft_ready': return createOutlineIcon([['path',{d:'M5 2h10l5 5v15H5ZM14 2v6h6M9 12h7M9 16h7'}]]);
    default: return createQuestionIcon();
  }
}
