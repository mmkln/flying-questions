import { test, expect } from '@playwright/test';
import { openLibrary } from './fixtures.js';

const text = 'Я перечитую конспект і все здається знайомим. Але наступного дня не можу пояснити ідею своїми словами. Як перевірити, що я справді її зрозумів?';
const thoughts = [{id:'a',text:'Впізнавання і пам’ять'}, {id:'b',text:'Метод Фейнмана'}];
const run = {
  id:'example', title:'Як перевірити розуміння?',
  answer_headline:'Впізнати — ще не означає пригадати.',
  illustration_url:'/src/assets/crane.svg',
  draft:'Відклади конспект. За хвилину поясни ідею своїми словами й наведи власний приклад.\n\nЗвір пояснення з оригіналом. Що пропустив? Спробуй ще раз завтра.',
};

for (const width of [1586,1280,1024,390]) {
  test('question flow ' + width, async ({page},info) => {
    await page.setViewportSize({width,height:width===1586?992:width===390?844:720});
    const rows = [
      ['Як працює увага?', 'draft_ready'], ['Що таке потік?', 'queued'], [text],
      ['Як спростити планування?', 'in_progress'], ['Коли довіряти інтуїції?', 'closed'],
      ['Як ми приймаємо рішення?', 'draft_ready'],
      ...Array.from({length:22},(_,i)=>['Питання ' + (i+7)]),
    ].map(([text,status],i)=>({id:String(i),text,created_at:'2026-01-01',workflow:status?{status}:null}));
    const selected = rows[2];
    const note = 'Запропонуй коротку вправу без підказок.';
    const capture = async name => {
      if (name!=='01') await page.mouse.move(0,0);
      await page.evaluate(()=>document.fonts.ready);
      await page.screenshot({path:info.outputPath(name+'.png'),animations:'disabled'});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    };
    await page.emulateMedia({reducedMotion:'reduce'});
    await openLibrary(page,rows);
    await page.route(/references\//,route=>route.fulfill({json:thoughts}));
    await page.route('**/questions/2/queue/',route=>{
      expect(route.request().postDataJSON()).toEqual({research_note:note,context_thought_ids:['a','b']});
      selected.workflow={status:'in_progress',research_note:note,context_thoughts:thoughts};
      return route.fulfill({json:selected});
    });
    let saves=0;
    await page.route('**/runs/example/materialize/',route=>{
      saves++;
      selected.workflow={...selected.workflow,status:'closed',latest_run:{...run,answer_note_id:'n'}};
      return route.fulfill({json:{answer_note:{id:'n'}}});
    });
    await page.route('**/inbox/?ids=2',route=>route.fulfill({json:[selected]}));
    const row=page.locator('.question-row').nth(2);
    await row.hover();
    await capture('01');
    await row.click();
    await page.locator('.research-context-note').fill(note);
    await page.locator('.research-context-add-thoughts').click();
    for (const i of [0,1]) await page.locator('.thought-picker-option').nth(i).click();
    await page.locator('.thought-picker-done').click();
    await page.locator('.research-context-note').focus();
    await capture('02');
    const primary=page.locator('.question-inspector-primary');
    await primary.click();
    await expect(page.locator('.detail-page')).toHaveAttribute('data-state','in_progress');
    await expect(page.locator('.answer-art')).toBeHidden();
    await capture('03');
    selected.workflow={...selected.workflow,status:'draft_ready',latest_run:run};
    await page.reload();
    await expect(page.locator('#question-heading')).toHaveText(text);
    await expect(page.locator('.answer-art')).toBeVisible();
    await page.locator('.answer-art').evaluate(img=>img.decode());
    await expect(page.locator('.answer-headline')).toHaveText(run.answer_headline);
    await capture('04');
    expect(saves).toBe(0);
    await primary.click();
    await expect(primary).toHaveText('Відкрити в Notes');
    await expect(page.locator('.question-reader')).toContainText('Відклади конспект');
    await capture('05');
    expect(saves).toBe(1);
  });
}

test('edit, anchor, back, forward, and independent scrolling on short desktop', async ({page}) => {
  await page.setViewportSize({width:1024,height:600});
  const question = {id:'long',text:text.repeat(25),revision:1,meta:{},created_at:'2026-01-01',
    workflow:{status:'draft_ready',latest_run:{...run,draft:run.draft.repeat(40)}}};
  await openLibrary(page,[question]);
  await page.route('**/thoughts/long/sync/',route=>{
    const data=route.request().postDataJSON();
    if (data.meta_patch) question.meta.navigation=data.meta_patch.navigation;
    if (data.text) question.text=data.text;
    question.revision++;
    const {workflow,...updated}=question;
    return route.fulfill({json:updated});
  });
  await page.locator('.question-row').click();
  const heading=page.locator('.reading-heading');
  await expect(heading).toBeVisible();
  await page.locator('.heading-toggle').click();
  const scroll = page.locator('.reading-scroll');
  await scroll.evaluate(e=>{e.scrollTop=500;});
  expect(await scroll.evaluate(e=>e.scrollTop)).toBe(500);
  await expect(page.locator('.reader-anchor')).toBeInViewport();
  await page.locator('.reader-anchor').click();
  await expect(page.locator('.reader-anchor')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.reader-size')).toBeInViewport();
  await page.locator('.reader-size').click();
  await expect(page.locator('.detail-page')).toHaveClass(/large-type/);
  await page.getByLabel('Question actions').click();
  await page.locator('.reader-edit').click();
  await page.locator('.question-editor-textarea').fill('Нове формулювання?');
  await page.locator('.question-editor-primary').click();
  await expect(page.locator('.snapshot-warning')).toBeVisible();
  await page.goBack();
  await expect(page.locator('.question-row')).toContainText('Нове формулювання?');
  await page.goForward();
  await expect(page.locator('#question-heading')).toHaveText('Нове формулювання?');
  await page.keyboard.press('Escape');
  await expect(page.locator('.library-pane')).toBeVisible();
});

test('long article without artwork, empty snapshot and short question', async ({page}) => {
  await page.setViewportSize({width:1344,height:976});
  await page.emulateMedia({reducedMotion:'reduce'});
  const text = 'Що змінює практику навчання?';
  const draft = '## Коротка відповідь\n\n**Є кілька причин.** Далі — приклади.\n\n'
    + '| A | B |\n|---|---|\n| ' + 'x'.repeat(500) + ' | 2 |\n\n'
    + '## Аргумент\n\nТекст для перевірки.\n\n'.repeat(300);
  await openLibrary(page,[{id:'one',text,created_at:'2026-09-10',
    workflow:{status:'draft_ready',latest_run:{id:'empty',draft}}}]);
  await page.route('**/questions/runs/empty/',route=>route.fulfill({json:{id:'empty',question_snapshot:text}}));
  await page.locator('.question-row').click();
  await expect(page.locator('.answer-opening')).toHaveText('Є кілька причин.');
  await expect(page.locator('.answer-art')).toBeHidden();
  const heading = page.locator('.reading-heading');
  expect(await heading.evaluate(e=>e.scrollHeight-e.clientHeight)).toBe(0);
  expect(await page.locator('.reading-scroll').evaluate(e=>e.scrollWidth-e.clientWidth)).toBe(0);
  await page.locator('.context-toggle').click();
  await expect(page.locator('.context-toggle')).toBeHidden();
  await expect(page.locator('.original-question')).toBeHidden();
  await page.locator('.reading-scroll').evaluate(e=>{e.scrollTop=e.scrollHeight;});
  await expect(page.locator('.question-inspector-primary')).toBeInViewport();
});
