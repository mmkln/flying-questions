const thoughts = ['Спочатку обрати мету','Планувати лише один день','Як оцінити прогрес?','Список відкритих питань']
  .map((text,i) => ({ id: 'ref-' + i, text }));
const date = '2026-01-24T12:00:00Z';
const draft = `Потік — це стан. Когнітивний драйв — це бажання зрозуміти. Одне може привести до іншого.

## Як це відчути

Уяви, що ти розбираєшся, чому одна мелодія зворушує тебе, а інша залишає байдужим. Це цікавість, яка спонукає шукати пояснення.

А потім ти сідаєш за фортепіано, пробуєш різні акорди й раптом помічаєш, що минула година. Це вже потік.`;
const questions = [
  ['Як працює увага?', 'in_progress'],
  ['Як спростити планування?', 'queued'],
  ['Що таке потік?', 'queued'],
  ['Як розвивати пам’ять?', 'failed', { research_note: 'Додай приклад вправ.' }],
  ['Чим відрізняється потік від когнітивного драйву?', 'draft_ready', {
    context_thoughts: thoughts.slice(0,2),
    latest_run: { id:'run', finished_at:'2026-09-15', draft, summary: 'Потік — це стан. Когнітивний драйв — це бажання зрозуміти.' },
  }],
  ['Як працює база знань?', 'draft_ready', { latest_run: { id:'old', draft:'Цінність з’являється, коли можна знайти зв’язок між ідеями.' } }],
  ['Чи завжди навички означають прогрес? '.repeat(30), 'failed'],
  ['Що таке довіра до себе?', 'closed', { latest_run: {answer_note_id:'note'} }],
  ...Array.from({ length: 20 }, (_, i) => ['Питання для перевірки ' + (i + 1)]),
].map(([text,status,extra],i) => ({
  text, id: '00000000-0000-4000-8000-' + String(i).padStart(12,'0'),
  created_at: date, meta: i === 4 ? {navigation:{anchor:{createdAt:1}}} : {},
  workflow: status ? {status, queued_at:date, ...extra} : null,
}));

export async function openLibrary(page, rows = questions) {
  await page.addInitScript(() => localStorage.setItem('flying-questions:refresh-token:v1','fixture'));
  await page.route('**/api/v1/**', route => {
    const path = new URL(route.request().url()).pathname;
    const payloads = {
      '/api/v1/auth/token/refresh/': { access:'fixture' },
      '/api/v1/auth/sso/me/': { user:{ id:'fixture', email:'m@example.test' } },
      '/api/v1/questions/inbox/': rows,
      '/api/v1/questions/updates/': [],
      '/api/v1/questions/runs/run/': { id:'run', question_snapshot: questions[4].text, context_thoughts_snapshot:thoughts.slice(0,2) },
    };
    const json = path.endsWith('references/') ? thoughts : payloads[path];
    return json ? route.fulfill({ json }) : route.abort();
  });
  await page.goto('/');
  await page.locator('.question-row').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}
