import { test, expect } from '@playwright/test';
import { openLibrary } from './fixtures.js';

test('menus support keyboard navigation and release focus', async ({page}) => {
  await openLibrary(page);
  for (const [trigger, menu] of [['.account-trigger','.account-popover'], ['.question-filter-trigger','.question-filter-menu']]) {
    const opener = page.locator(trigger);
    const items = page.locator(menu + ' button');
    await opener.click();
    await expect(items.first()).toBeFocused();
    for (const [key,index] of [['ArrowDown',1],['End',-1],['ArrowDown',0],['ArrowUp',-1],['Home',0]]) {
      await page.keyboard.press(key);
      await expect(items.nth(index)).toBeFocused();
    }
    await page.keyboard.press('Escape');
    await expect(opener).toBeFocused();
    await opener.press('Enter');
    await page.keyboard.press('Tab');
    await expect(page.locator(menu)).toBeHidden();
  }
  await page.locator('.question-filter-trigger').click();
  await page.locator('[data-value=failed]').click();
  await expect(page.locator('.question-filter-trigger')).toBeFocused();
  await page.locator('.account-trigger').click();
  for (const mode of ['light','dark','system']) {
    await page.locator('#theme-button').click();
    await expect(page.locator('#theme-button')).toHaveAttribute('data-mode',mode);
  }
});

for (const width of [320,390,1069,1487]) {
  test('button names, hit areas and icons at '+width, async ({page}) => {
    await page.setViewportSize({width,height:840});
    await openLibrary(page);
    const check = async () => {
      const issues = await page.locator('button:visible').evaluateAll(nodes => nodes.flatMap(button => {
        const {width,height} = button.getBoundingClientRect();
        const named = button.innerText.trim() || button.getAttribute('aria-label');
        const icons = Array.from(button.querySelectorAll('svg')).filter(svg => svg.getClientRects().length);
        const invalid = icons.some(svg => svg.clientHeight !== svg.clientWidth || svg.getAttribute('aria-hidden') !== 'true');
        return !named || invalid || width < 43.9 || height < 43.9 ? [button.className + ': '+width+'x'+height] : [];
      }));
      expect(issues).toEqual([]);
    };
    const click = selector => page.locator(selector).first().click();
    await check();
    await click('.new-question-button');
    await check();
    await click('.question-editor-secondary');
    await expect(page.locator('.new-question-button')).toBeFocused();
    await click('.question-row');
    await check();
    await expect(page.locator('.reader-dock')).toHaveClass(/is-single/);
    if(width<1000) await click('.library-back');
    await click('.library-tabs button:nth-child(2)');
    await click('.question-row');
    await check();
    await click('.reader-next');
    await click('.reader-position button');
    await expect(page.locator('.reader-next svg')).toHaveCount(1);
    await click('.context-toggle');
    await expect(page.locator('.context-toggle .chevron-down')).toHaveCount(1);
    if(width<1000) await click('.library-back');
    await click('.library-tabs button:last-child');
    await click('.question-row');
    await expect(page.locator('.reader-dock')).toHaveClass(/is-single/);
    await expect(page.locator('.question-inspector-primary svg')).toHaveCount(1);
    await check();
    if(width<1000) await click('.library-back');
    await click('.library-tabs button:first-child');
    await page.locator('.question-row').last().click();
    await click('.research-context-add-thoughts');
    await check();
    await click('.thought-picker-close');
    await expect(page.locator('.research-context-add-thoughts')).toBeFocused();
  });
}

test('account actions and Notes use the intended destinations without live writes', async ({page,context}) => {
  await openLibrary(page);
  await context.route('https://notes.example.test/**', route => route.fulfill({body:'Notes'}));
  await page.locator('.library-tabs button').last().click();
  await page.locator('.question-row').first().click();
  const tab = context.waitForEvent('page');
  await page.locator('.question-inspector-primary').click();
  await expect(await tab).toHaveURL('https://notes.example.test/#note/note');
  await page.route('**/auth/token/blacklist/', r => r.fulfill({json:{}}));
  await page.route('**/auth/sso/login/**', r => r.fulfill({body:'SSO'}));
  await page.locator('.account-trigger').click();
  await page.locator('.account-destructive').click();
  await expect(page.locator('#theme-button')).toHaveJSProperty('tabIndex',0);
  await page.locator('.account-trigger').click();
  await expect(page).toHaveURL(/sso\/login\/\?return_to=/);
  await page.goto('/');
  await page.locator('.account-trigger').click();
  await page.locator('.account-popover button').nth(1).click();
  await expect(page).toHaveURL(/switch=1/);
});
