import { test, expect } from '@playwright/test';
import { openLibrary } from './fixtures.js';

// Sample a rendered background (including gradients, translucent layers and hover)
// with glyphs and icons hidden. Compare it to the full foreground, not antialiased edge pixels.
async function contrast(page, selectors) {
  await page.evaluate(() => document.fonts.ready);
  const png = await page.screenshot({
    style: 'svg {visibility:hidden!important} *,*::after,*::placeholder { -webkit-text-fill-color:transparent!important; caret-color:transparent!important }',
    scale: 'css',
  });
  const samples = await page.evaluate(async ({ image, selectors }) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + image;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d', { willReadFrequently:true });
    ctx.drawImage(img, 0, 0);
    const pixel = (x,y) => [...ctx.getImageData(x,y,1,1).data].slice(0,3);
    const luminance = rgb => rgb.map(v => v/255)
      .map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4)
      .reduce((sum,v,i) => sum + v*[.2126,.7152,.0722][i], .05);

    return selectors.map(([selector, minimum=4.5, property='color']) => {
      const [query, pseudo] = selector.split('::');
      const el = document.querySelector(query);
      const style = getComputedStyle(el, pseudo ? '::'+pseudo : null);
      const box = el.getBoundingClientRect();
      const x = box.x + box.width*(pseudo==='after' ? .9 : .5);
      const y = box.y + box.height/2;
      if (!box.width || x<0 || y<0 || x>=canvas.width || y>=canvas.height) throw Error(selector+' is not in view');
      const bg = pixel(x,y);
      ctx.fillStyle = style[property];
      ctx.globalAlpha = Number(style.opacity);
      ctx.fillRect(Math.floor(x),Math.floor(y),1,1);
      const fg = pixel(x,y);
      ctx.globalAlpha = 1;
      ctx.drawImage(img, Math.floor(x),Math.floor(y),1,1, Math.floor(x),Math.floor(y),1,1);
      const ratio = luminance(fg)/luminance(bg);
      return { selector, fg, bg, minimum, contrast: Math.max(ratio,1/ratio) };
    });
  }, {image:png.toString('base64'), selectors});
  for (const sample of samples) {
    expect(sample.contrast, JSON.stringify(sample)).toBeGreaterThanOrEqual(sample.minimum);
  }
}

for (const width of [390,1069]) for (const colorScheme of ['light','dark']) {
  test('contrast '+width+' '+colorScheme, async ({page}) => {
    await page.setViewportSize({width,height:900});
    await page.emulateMedia({colorScheme,reducedMotion:'reduce'});
    await openLibrary(page);
    const click = selector => page.locator(selector).first().click();
    const failed = '.question-item[data-state=failed] .question-workflow-status';
    const filter = '.question-filter-menu-item';
    await contrast(page, [['.question-text',7],['.question-search-input::placeholder'],['.filter-count'],['.library-anchor',3],[failed]]);
    await page.locator(failed).first().hover();
    await contrast(page, [[failed]]);
    await click('.question-filter-trigger');
    await page.locator(filter+'[data-value=queued]').hover();
    await contrast(page, [[filter],[filter+'::after'],[filter+'[data-value=queued]::after'],[filter+'[data-value=failed]::after']]);
    await click(filter+'[data-value=failed]');
    await click('.question-filter-trigger');
    await contrast(page, [[filter+'[data-value=failed]::after']]);
    await page.keyboard.press('Escape');
    await click('.library-tabs button:nth-child(2)');
    await click('.question-row');
    const primary = '.question-inspector-primary';
    await contrast(page, [['#question-heading',7],['.reading-meta'],['.question-reader p',7],['.reader-next'],[primary]]);
    await expect(page.locator('.reader-position button')).toBeDisabled();
    await page.locator(primary).hover();
    await contrast(page, [[primary]]);
    await page.mouse.down();
    await contrast(page, [[primary]]);
    await page.mouse.move(0,0);
    await page.mouse.up();
    if (width<1000) await click('.library-back');
    await click('.library-tabs button:first-child');
    await page.locator('.question-row').last().click();
    await page.locator('.research-context-note').focus();
    await contrast(page, [['.research-context-note::placeholder'],['.instructions-label'],['.research-composer',3,'borderTopColor']]);
    await page.route('**/queue/', async route => {
      try {
        await expect(page.locator(primary)).toHaveAttribute('aria-busy','true');
        await contrast(page, [[primary]]);
      } finally {
        await route.abort();
      }
    });
    await click(primary);
    await expect(page.locator('.reader-footer [role=alert]')).toBeVisible();
  });
}

test('browser color follows manual and system changes', async ({page}) => {
  await page.emulateMedia({colorScheme:'dark'});
  await openLibrary(page);
  const meta = page.locator('meta[name=theme-color]');
  await expect(meta).toHaveAttribute('content','#202126');
  await page.locator('.account-trigger').click();
  for (const color of ['#ffffff','#202126','#202126']) {
    await page.locator('#theme-button').click();
    await expect(meta).toHaveAttribute('content',color);
  }
  await page.emulateMedia({colorScheme:'light'});
  await expect(meta).toHaveAttribute('content','#ffffff');
});
