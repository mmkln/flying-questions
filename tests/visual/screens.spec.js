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
    '426-light': ['library', 'picker'],
    '390-dark': ['failed'],
    '1440-light': ['reader', 'drafts'],
  };
  if (reference[info.title]?.includes(name)) {
    await expect(page).toHaveScreenshot(info.title + '-' + name + '.png', { maxDiffPixelRatio: 0.003 });
  }
  await page.screenshot({path: info.outputPath(name + '.png'), animations:'disabled'});
}
const sizes = [[320,720],[375,812],[390,844],[426,923],[768,1024],[1440,900],[1920,1080]];
for (const [width,height] of sizes) for (const colorScheme of ['light','dark']) {
  test(width + '-' + colorScheme, async ({page},info) => {
    await page.setViewportSize({width,height});
    await page.emulateMedia({colorScheme});
    await page.mouse.move(0,0);
    await openLibrary(page);
    const tab = name => page.locator('.library-tabs button').filter({ hasText:name }).click();
    const row = page.locator('.question-row');
    const back = () => page.locator('.library-back').click();
    await page.locator('.account-trigger').click();
    await expect(page.locator('.account-popover')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.locator('.new-question-button').click();
    await expect(page.locator('.question-editor-textarea')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.locator('.library-anchor').click();
    await expect(row).toHaveCount(1);
    await page.locator('.library-anchor').click();
    await tab('In progress');
    await expect(row).toHaveCount(3);
    await capture(page,info,'library');
    await page.locator('.library-failed').click();
    await row.last().click();
    const toggle = page.locator('.heading-toggle');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded','true');
    await page.getByLabel('Previous question').click();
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
    await tab('Drafts');
    await expect(page.locator('.library-failed')).toBeHidden();
    await capture(page,info,'drafts');
    await row.first().click();
    await capture(page,info,'reader');
    await page.locator('summary').click();
    await expect(page.locator('.research-context-summary li')).toHaveCount(2);
    await page.locator('.reader-next').click();
    await expect(page.locator('.reader-next')).toBeHidden();
    await back();
    await tab('All');
    await row.last().scrollIntoViewIfNeeded();
    const list = page.locator('.questions-list');
    const top = await list.evaluate(e=>e.scrollTop);
    await row.last().click();
    await back();
    await expect(list).toBeVisible();
    await expect.poll(()=>list.evaluate(e=>e.scrollTop)).toBe(top);
    await page.getByRole('button',{name:'Search questions'}).click();
    await page.getByRole('searchbox').fill('когнітивного');
    await expect(row).toHaveCount(1);
    await capture(page,info,'search');
    await page.locator('.question-search-clear').click();
    await page.getByRole('searchbox').blur();
    await tab('Answered');
    await row.first().click();
    await expect(page.locator('.question-inspector-primary')).toHaveText('Open in Notes');
  });
}
