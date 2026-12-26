import { test, expect } from '@playwright/test';
import { openLibrary } from './fixtures.js';

const titles = [
  'Як працює увага?', 'Чим відрізняється потік від когнітивного драйву?',
  'Чому ми забуваємо прочитане?', 'Як спростити планування?',
  'Коли варто довіряти інтуїції?', 'Що робить команду сильною?',
  'Як перевірити ідею до запуску?', 'Як помітити прогалини у знаннях?',
];
const thoughts = [
  'Цікавість спонукає шукати пояснення', 'Під час гри на фортепіано я втрачаю відчуття часу',
  'Як втримати увагу?', 'Складність і рівень навичок',
].map((text,i) => ({ id: 'ref'+i, text }));
const draft = [
  'Потік — це стан. Когнітивний драйв — бажання зрозуміти. Одне може привести до іншого.',
  '## Як це відчути',
  'Уяви, що ти розбираєшся, чому одна мелодія зворушує тебе, а інша залишає байдужим. Це цікавість, яка спонукає шукати пояснення.',
  'А потім ти сідаєш за фортепіано, пробуєш різні акорди й раптом помічаєш, що минула година. Це вже потік.',
].join('\n\n');

test.use({viewport:{width:1487,height:1058},colorScheme:'dark'});
for (const [width, count, colorScheme] of [[1069,1200,'dark'], [1487,28,'light'], [1920,5,'dark']]) {
  test('joined sidebar selection ' + width, async ({page},info) => {
    await page.setViewportSize({width,height:977});
    await page.emulateMedia({colorScheme,reducedMotion:'reduce'});
    await openLibrary(page,Array.from({length:count},(_,i)=>({
      id:String(i),text:i+' '+titles[i%titles.length].repeat(10),created_at:'2026-01-01',workflow:null,
    })));
    const list = page.locator('.questions-list');
    const rows = list.locator('.question-row');
    const bounds = await list.boundingBox();
    const panel = await page.locator('.detail-page').boundingBox();
    expect(await list.evaluate(el=>el.scrollHeight>el.clientHeight)).toBe(count>5);
    for (const index of [0,Math.floor(count/2),count-1]) {
      await rows.nth(index).click();
      const selected = list.locator('.is-selected');
      await expect(selected).toBeInViewport();
      const box = await selected.boundingBox();
      expect(box.x).toBeCloseTo(bounds.x,0);
      expect(box.x+box.width).toBeCloseTo(panel.x,0);
      await expect(selected).toHaveCSS('background-color',await page.locator('.detail-page').evaluate(el=>getComputedStyle(el).backgroundColor));
      if (index===Math.floor(count/2)) {
        const next = rows.nth(index+1);
        await next.hover();
        await expect(next).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
        await page.screenshot({path:info.outputPath('hover.png')});
        await next.click();
        await expect(next).toBeInViewport();
        if (count>5) expect(await list.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
      }
    }
  });
}
for (const review of [false,true]) {
  test(review ? 'graphite reader' : 'graphite composer',async ({page},info)=>{
    const capture = async name => {
      await page.mouse.move(0,0);
      await page.evaluate(()=>document.fonts.ready);
      await page.screenshot({path:info.outputPath(name+'.png'),animations:'disabled'});
      await expect(page).toHaveScreenshot(name+'.png',{maxDiffPixelRatio:0.002});
    };
    await openLibrary(page,titles.map((text,i)=>({
      id:String(i),text,meta:{},created_at:'2026-01-01',
      workflow:i===1 && !review ? null : {
        status:'draft_ready',context_thoughts:thoughts.slice(0,2),
        latest_run:{id:'r'+i,draft:i===1?draft:'Приклад '.repeat([5,3,4,2,4,5,3,6][i]*200)},
      },
    })));
    if(review) await page.locator('.library-tabs button').nth(1).click();
    await page.locator('.question-row').nth(1).click();
    if(review){
      await expect(page.locator('.reader-dock .question-inspector-primary')).toBeVisible();
      await capture('reader');
      return;
    }
    await page.route(/references\//,r=>r.fulfill({json:thoughts}));
    await page.locator('.research-context-note').fill('Поясни різницю на прикладі музики.\nЯк помітити перехід від цікавості до потоку?');
    await expect(page.locator('.research-composer .question-inspector-primary')).toBeVisible();
    await capture('compose');
    const add=page.locator('.research-context-add-thoughts');
    await add.click();
    for (const i of [0,1]) await page.locator('.thought-picker-option').nth(i).click();
    const box=await page.locator('.thought-picker-dialog').boundingBox();
    const title=await page.locator('#question-heading').boundingBox();
    expect(box.y).toBeGreaterThan(title.y+title.height);
    await capture('picker');
    await page.setViewportSize({width:1069,height:530});
    await expect(page.locator('.thought-picker-dialog')).not.toHaveClass(/is-attached/);
    await expect(page.locator('.thought-picker-done')).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(add).toBeFocused();
    await expect(page.locator('.research-context-thought')).toHaveCount(0);
  });
}
