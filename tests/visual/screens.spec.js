import { test, expect } from '@playwright/test';
import { openLibrary } from './fixtures.js';

async function capture(page, info, name) {
  await page.mouse.move(0,0);
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  for (const selector of ['.library-tabs','.reader-toolbar','.reader-dock','.reading-scroll','.thought-picker']) {
    const box = page.locator(selector);
    if (await box.isVisible()) expect(await box.evaluate(e=>e.scrollWidth-e.clientWidth), selector).toBeLessThanOrEqual(1);
  }
  const reference = {
    'split reader keeps the list, context and selection in sync': ['silver'],
    'reference layouts': ['desktop','dark','mobile','setup'],
    '426-light': ['library', 'picker'],
    '390-dark': ['failed'],
    '1440-light': ['reader', 'drafts'],
  };
  if (reference[info.title]?.includes(name)) {
    await expect(page).toHaveScreenshot(info.title.replaceAll(' ','-') + '-' + name + '.png', { maxDiffPixelRatio: 0.003 });
  }
  await page.screenshot({path: info.outputPath(name + '.png'), animations:'disabled'});
}
const sizes = [[320,720],[375,812],[390,844],[426,923],[768,1024],[1024,768],[1366,768],[1440,900],[1586,992],[1920,1080]];
for (const [width,height] of sizes) for (const colorScheme of ['light','dark']) {
  test(width + '-' + colorScheme, async ({page},info) => {
    await page.setViewportSize({width,height});
    await page.emulateMedia({colorScheme});
    await page.mouse.move(0,0);
    await openLibrary(page);
    const tab = name => page.locator('.library-tabs button').filter({ hasText:name }).click();
    const row = page.locator('.question-row');
    const back = async () => {
      if (width < 1000) await page.locator('.library-back').click();
      else await expect(page.locator('.library-pane')).toBeVisible();
    };
    await page.locator('.account-trigger').click();
    await expect(page.locator('.account-popover')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.locator('.new-question-button').click();
    await expect(page.locator('.question-editor-textarea')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.locator('.library-anchor').click();
    await expect(row).toHaveCount(1);
    await page.locator('.library-anchor').click();
    await tab('У роботі');
    await expect(row).toHaveCount(3);
    await capture(page,info,'library');
    await expect(page.locator('.filter-count')).toHaveText('2');
    await expect(page.locator('.filter-count')).toBeVisible();
    await page.locator('.question-filter-trigger').click();
    await page.locator('.question-filter-menu-item[data-value="failed"]').click();
    await row.last().click();
    const toggle = page.locator('.heading-toggle');
    if (width < 1000) {
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-expanded','true');
    } else await expect(page.locator('.reading-heading')).toBeVisible();
    await back();
    await row.first().click();
    await expect(toggle).toBeHidden();
    await expect(page.locator('.research-context-note')).toHaveValue('Додай приклад вправ.');
    await capture(page,info,'failed');
    await page.locator('.research-context-add-thoughts').click();
    const options = page.locator('.thought-picker-option');
    await options.first().click();
    await options.nth(1).click();
    await capture(page,info,'picker');
    await page.locator('.thought-picker-done').click();
    await expect(page.locator('.research-context-thought')).toHaveCount(2);
    await back();
    await tab('Чернетки');
    await expect(page.locator('.filter-count')).toBeHidden();
    await capture(page,info,'drafts');
    await row.first().click();
    await capture(page,info,'reader');
    await page.locator('.context-toggle').click();
    await expect(page.locator('.research-context-summary li')).toHaveCount(2);
    await page.locator('.reader-next').click();
    await expect(page.locator('.reader-next')).toBeHidden();
    await back();
    await tab('Усі');
    await row.last().scrollIntoViewIfNeeded();
    const list = page.locator('.questions-list');
    const top = await list.evaluate(e=>e.scrollTop);
    await row.last().click();
    await back();
    await expect(list).toBeVisible();
    await expect.poll(()=>list.evaluate(e=>e.scrollTop)).toBe(top);
    await page.getByRole('button',{name:'Пошук питань'}).click();
    await page.getByRole('searchbox').fill('когнітивного');
    await expect(row).toHaveCount(1);
    await capture(page,info,'search');
    await page.locator('.question-search-clear').click();
    await page.getByRole('searchbox').blur();
    await tab('Готові');
    await row.first().click();
    await expect(page.locator('.question-inspector-primary')).toHaveText('Відкрити в Notes');
  });
}
test('workspace retains instructions across resize and search', async ({page}) => {
  await page.setViewportSize({width:1100,height:800});
  await openLibrary(page);
  await page.locator('.question-row').last().click();
  const input = page.locator('.research-context-note');
  await input.fill('Не загубити текст');
  await page.setViewportSize({width:390,height:844});
  await expect(input).toHaveValue('Не загубити текст');
  await expect(page.locator('.library-pane')).toBeHidden();
  await page.keyboard.press('Control+k');
  await expect(page.getByRole('searchbox')).toBeFocused();
  await page.getByRole('searchbox').fill('увага');
  await expect(page.locator('.detail-page')).toBeHidden();

  await expect(page.getByRole('searchbox')).toHaveValue('увага');
  await page.setViewportSize({width:1100,height:800});
  await page.locator('.question-search-clear').click();
  await page.locator('.question-row').last().click();
  await expect(input).toHaveValue('Не загубити текст');
});
test('reference layouts', async ({page},info) => {
  const draft = 'Увага допомагає обрати, що зараз важливе, і відсіяти решту.\n\n## Під час читання\n\nКоли телефон поруч, навіть коротке сповіщення може перервати думку. Повернутися до тексту легко. Відновити хід думки — складніше.\n\nСпробуй залишити його в іншій кімнаті на десять хвилин. Чи стало легше читати?';
  const titles = ['Як працює увага?', 'Як спростити планування?', 'Що запускає стан потоку?', 'Чому ми забуваємо прочитане?', 'Як читати складні тексти?', 'Що таке довіра до себе?', 'Коли варто змінити думку?', 'Як розвивати пам’ять?'];
  const summaries = ['Увага допомагає обрати, що зараз важливе…','Простіші плани частіше виконуються, бо…','Потік виникає, коли завдання достатньо…','Ми краще пам’ятаємо те, що пов’язане з…','Складні тексти стають зрозумілішими, коли…','Це впевненість, що можна спиратися на…','Коли з’являються нові факти або ширший…'];
  const rows = titles.map((text,i) => ({
    text, id:String(i), created_at:'2026-09-10',
    meta: [2,5].includes(i) ? {navigation:{anchor:{createdAt:1}}} : {},
    workflow:{status:'draft_ready', context_thoughts:[{id:'a',text:'А'},{id:'b',text:'Б'}],
      latest_run:{id:'run',draft,summary:summaries[i]}},
  }));
  rows.push({id:'extra', text:titles[0], created_at:'2026-09-10'});
  await page.setViewportSize({width:1586,height:992});
  await openLibrary(page,rows);
  await page.locator('.library-tabs button').nth(1).click();
  await capture(page,info,'desktop');
  await page.locator('.question-row').first().click();
  await page.setViewportSize({width:512,height:1024});
  await page.emulateMedia({colorScheme:'dark'});
  await capture(page,info,'dark');
  await page.locator('.library-back').click();
  await page.emulateMedia({colorScheme:'light'});
  await page.locator('.library-tabs button').first().click();
  await capture(page,info,'mobile');
  await page.locator('.question-row').last().click();
  await page.locator('.research-context-note').fill('Поясни на прикладі читання.');
  await page.locator('.research-context-add-thoughts').click();
  for (const index of [0,1]) await page.locator('.thought-picker-option').nth(index).click();
  await page.locator('.thought-picker-done').click();
  await capture(page,info,'setup');
});

test('split reader keeps the list, context and selection in sync', async ({page},info) => {
  const titles = [
    'Як спростити планування?',
    'Як зрозуміти, що я справді засвоїв ідею, а не просто впізнаю знайомий текст?',
    'Чим потік відрізняється від мотивації?',
    'Коли варто довіряти інтуїції?',
    'Як перевірити бізнес-ідею без запуску продукту?',
    'Чому ми відкладаємо важливі рішення?',
    'Що робить команду сильною?',
    'Як помітити прогалини у знаннях?',
  ];
  const draft = [
    'Закрий текст і спробуй пояснити ідею на власному прикладі. Якщо без підказки вдається лише повторити знайомі слова, перевір, де саме губиться зв’язок.',
    '## Спробуй на практиці',
    'Уяви, що пояснюєш ідею другові, який не читав цієї книжки. З чого ти почнеш? Який приклад допоможе йому зрозуміти суть?',
    'Наступного дня спробуй ще раз — без конспекту.',
  ].join('\n\n');
  const rows = titles.map((text,i) => ({
    id:String(i), text, created_at:'2026-09-10',
    workflow:{ status:'draft_ready', context_thoughts:[{id:'a',text:'А'},{id:'b',text:'Б'}],
      latest_run:{id:'run'+i, draft:i===1 ? draft : draft.repeat([15,1,21,12,18,15,12,24][i])} },
  }));
  await page.setViewportSize({width:1586,height:992});
  await openLibrary(page,rows);
  await page.locator('.library-tabs button').nth(1).click();
  await page.locator('.question-row').nth(1).click();
  const heading = page.locator('#question-heading');
  await expect(heading).toHaveText(titles[1]);
  await expect(page.locator('.question-row[aria-current]')).toContainText(titles[1]);
  await capture(page,info,'silver');
  await page.keyboard.press('Control+k');
  const search = page.getByRole('searchbox');
  await expect(search).toBeFocused();
  await expect(heading).toBeVisible();
  await search.fill('інтуїції');
  await expect(heading).toHaveText(titles[3]);
  await search.fill('немає такого запиту');
  await expect(heading).toBeHidden();
  await expect(page.locator('.empty-state')).toBeVisible();
  await search.clear();
  await expect(heading).toHaveText(titles[0]);
});
