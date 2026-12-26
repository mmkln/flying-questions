import { test, expect } from '@playwright/test';
import { openLibrary } from './fixtures.js';

const titles = [
  'Як спростити планування?', 'Як перевірити, що я розумію прочитане?',
  'Чим потік відрізняється від мотивації?', 'Коли довіряти інтуїції?',
  'Як перевірити бізнес-ідею?', 'Чому ми відкладаємо рішення?',
  'Що робить команду сильною?', 'Як помітити прогалини у знаннях?',
];
const thoughts = ['Впізнавання не означає розуміння','Метод Фейнмана',
  'Що я можу пояснити без підказок?','Практика пригадування'].map((text,i)=>({text,id:'t'+i}));
const note = 'Дай вправу на п’ять хвилин. Без підказок.';
const draft = [
  'Закрий текст і поясни ідею на власному прикладі. Якщо вдається лише повторити знайомі слова, перевір, де губиться зв’язок.',
  '## Спробуй на практиці',
  'Уяви, що пояснюєш ідею другові, який не читав цієї книжки. З чого почнеш? Який приклад допоможе йому зрозуміти суть?',
  'Наступного дня спробуй ще раз — без конспекту.',
].join('\n\n');

function sample(state) {
  const extraDrafts = state === 'closed' ? 7 : state === 'in_progress' ? 2 : 0;
  return titles.concat(titles.slice(0,extraDrafts).map(t=>'Уточнення: '+t)).map((text,i) => {
    const status = i >= titles.length ? 'draft_ready' : i === 1 ? state : state === 'closed' ? 'closed'
      : state === 'in_progress' && i < 3 ? 'queued' : 'draft_ready';
    const minutes = [5,3,7,4,6,5,4,8][i] || 1;
    const workflow = status && {
      status, research_note:note, context_thoughts:thoughts.slice(0,2),
      latest_run:['closed','draft_ready'].includes(status) ? {
        id:'run'+i, answer_note_id:status==='closed' ? 'note'+i : null,
        draft: i === 1 ? draft : 'Приклад '.repeat(minutes*200),
      } : null,
    };
    return {text,id:String(i),created_at:'2026-01-'+String([12,3,7,4,6,5,4,8][i] || 1).padStart(2,'0'),workflow};
  });
}
async function capture(page,info,name) {
  await page.mouse.move(0,0);
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:info.outputPath(name+'.png'),animations:'disabled'});
  await expect(page).toHaveScreenshot(name+'.png',{maxDiffPixelRatio:0.002});
  const selected = await page.locator('.question-row.is-selected').boundingBox();
  const panel = await page.locator('.detail-page').boundingBox();
  expect(Math.abs(selected.x+selected.width-panel.x)).toBeLessThanOrEqual(1);
  expect(await page.locator('.reading-scroll').evaluate(e=>e.scrollWidth-e.clientWidth)).toBe(0);
}
for (const [name,state,tab] of [
  ['01',null,0],['03','in_progress',2],['04','draft_ready',1],['05','failed',0],['06','closed',3],
]) {
  test('reference '+name,async ({page},info)=>{
    await page.setViewportSize({width:1586,height:992});
    await page.emulateMedia({colorScheme:state==='closed'?'dark':'light'});
    await openLibrary(page,sample(state));
    await page.route(/references\//,r=>r.fulfill({json:thoughts}));
    await page.locator('.library-tabs button').nth(tab).click();
    await page.locator('.question-row').nth(1).click();
    await expect(page.locator('#question-heading')).toHaveText(titles[1]);
    if (!state) {
      await page.locator('.research-context-note').fill(note);
      await page.locator('.research-context-add-thoughts').click();
      for(const i of [0,1]) await page.locator('.thought-picker-option').nth(i).click();
      await capture(page,info,'02');
      await page.locator('.thought-picker-done').click();
    }
    if(!state || state==='failed') await page.locator('.research-context-note').focus();
    await capture(page,info,name);
    if(state==='draft_ready'){
      await expect(page.locator('.reader-position')).toHaveText('2 з 8');
      await page.locator('.reader-position button').click();
      await expect(page.locator('#question-heading')).toHaveText(titles[0]);
      await page.locator('.reader-next').click();
      await expect(page.locator('#question-heading')).toHaveText(titles[1]);
    }
    if(state==='failed'){
      await page.route('**/questions/1/queue/',r=>{
        expect(r.request().postDataJSON()).toEqual({research_note:note,context_thought_ids:['t0','t1']});
        return r.fulfill({json:sample('queued')[1]});
      });
      await page.locator('.question-inspector-primary').click();
      await expect(page.locator('[aria-current=step]')).toHaveText('У черзі');
    }
  });
}

test('create, attach twelve, search, cancel, remove and collapse',async ({page})=>{
  await openLibrary(page);
  const title = 'Як закріпити матеріал?';
  await page.route('**/thoughts/*/sync/',r=>r.fulfill({json:{...r.request().postDataJSON(),id:'created'}}));
  await page.locator('.new-question-button').click();
  await page.locator('.question-editor-textarea').fill(title);
  await page.locator('.question-editor-primary').click();
  await expect(page.locator('#question-heading')).toHaveText(title);
  const items = Array.from({length:13},(_,i)=>({id:'i'+i,text:'Думка '+i}));
  await page.route(/references\//,r=>r.fulfill({json:r.request().url().includes('?q=') ? items.slice(12) : items.slice(0,12)}));
  const add=page.locator('.research-context-add-thoughts');
  await add.click();
  const options=page.locator('.thought-picker-option');
  for(let i=0;i<12;i++) await options.nth(i).click();
  await page.locator('.thought-picker-search').fill('12');
  await expect(options).toHaveCount(1);
  await expect(options.first()).toBeDisabled();
  await page.locator('.thought-picker-done').click();
  const attached=page.locator('.research-context-thought');
  await expect(attached).toHaveCount(12);
  await add.click();
  await options.first().click();
  await page.keyboard.press('Escape');
  await expect(attached).toHaveCount(12);
  await expect(attached.first()).toBeHidden();
  await page.locator('.research-context-thoughts-label').click();
  await page.locator('.research-context-remove-thought').first().click();
  await expect(attached).toHaveCount(11);
  await page.locator('.research-context-thoughts-label').click();
  await expect(attached.first()).toBeHidden();
  await page.locator('.research-context-thoughts-label').click();
  await expect(attached.first()).toBeVisible();
});

test('polling replaces pending with review, saving advances exactly once',async ({page})=>{
  await page.clock.install();
  await openLibrary(page,sample('queued'));
  await page.locator('.question-row').nth(1).click();
  const update=sample('draft_ready')[1];
  await page.route('**/questions/updates/?ids=1',r=>r.fulfill({json:[{id:'1',status:'draft_ready'}]}));
  await page.route('**/questions/inbox/?ids=1',r=>r.fulfill({json:[update]}));
  await page.clock.fastForward(21000);
  await expect(page.locator('.detail-page')).toHaveAttribute('data-state','review_draft');
  await page.locator('.library-tabs button').nth(1).click();
  let saves=0;
  await page.route('**/runs/run1/materialize/',r=>{
    saves++;
    return r.fulfill({json:{answer_note:{id:'note1'}}});
  });
  await page.route('**/questions/inbox/?ids=1',r=>r.fulfill({json:[sample('closed')[1]]}));
  await page.locator('.question-inspector-primary').click();
  await expect(page.locator('#question-heading')).toHaveText(titles[2]);
  expect(saves).toBe(1);
  await expect(page.locator('.reader-position')).toHaveText('2 з 7');
});
