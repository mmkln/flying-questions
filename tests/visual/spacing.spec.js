import { test, expect } from '@playwright/test';
import { openLibrary } from './fixtures.js';

const sizes = [[320,568],[390,844],[430,932],[768,1024],[999,800],[1000,800],
  [1069,977],[1280,720],[1440,900],[1920,1080],[2400,1350]];

for (const colorScheme of ['light','dark']) {
  for (const [width,height] of sizes) {
    test(`spacing ${width} ${colorScheme}`, async ({page},info) => {
      await page.setViewportSize({width,height});
      await page.emulateMedia({colorScheme,reducedMotion:'reduce'});
      const rows = [0,1].map(i=>({
        id:String(i), text:'Як перевірити, що я розумію цю ідею? '.repeat(12),
        created_at:'2026-01-01', workflow:{status:'draft_ready',latest_run:{
          id:'run',draft:'Розкажи про це своїми словами. '.repeat(250),
        }},
      }));
      await openLibrary(page,rows);
      const box = selector => page.locator(selector).first().boundingBox();
      const status = await box('.question-workflow-status');
      const text = await box('.question-text');
      expect(status.y).toBeGreaterThanOrEqual(text.y+text.height-1);
      await page.locator('.library-tabs button').filter({hasText:'Чернетки'}).click();
      await page.locator('.question-row').first().click();
      await expect(page.locator('.question-reader')).toBeVisible();
      await page.evaluate(()=>document.fonts.ready);
      const title = await box('#question-heading');
      for (const selector of ['.reading-meta','.context-toggle','.question-reader']) {
        expect(Math.abs((await box(selector)).x-title.x),selector).toBeLessThanOrEqual(1);
      }
      const dock = await box('.reader-dock');
      const scroll = await box('.reading-scroll');
      expect(scroll.y+scroll.height).toBeLessThanOrEqual(dock.y);
      expect(dock.y+dock.height).toBeLessThanOrEqual(height);
      expect((await box('.question-reader')).y+64).toBeLessThan(scroll.y+scroll.height);
      for (const selector of ['.reader-toolbar-frame','.reading-scroll','.reader-dock']) {
        expect(await page.locator(selector).evaluate(e=>e.scrollWidth-e.clientWidth),selector).toBeLessThanOrEqual(1);
      }
      await page.screenshot({path:info.outputPath('layout.png')});
    });
  }
}

test('empty filter restores the list and selection', async ({page})=>{
  await openLibrary(page,[{id:'q',text:'Як працює увага?',created_at:'2026-01-01'}]);
  await page.locator('.library-tabs button').filter({hasText:'У роботі'}).click();
  await page.getByRole('button',{name:'Переглянути всі питання'}).click();
  await expect(page.locator('.question-row.is-selected')).toBeFocused();
  await expect(page.locator('#question-heading')).toHaveText('Як працює увага?');
});
