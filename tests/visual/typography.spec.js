import { test, expect } from '@playwright/test';
import { openLibrary } from './fixtures.js';

const screens = [[320,720],[390,844],[768,1024],[1069,977],[1440,900],[1487,1058],[1920,1080]];
const titles = [
  'Чому ми забуваємо прочитане?',
  'Як перевірити, що я справді зрозумів ідею, а не просто впізнаю знайомі слова в тексті?',
  'Чому знайома сторінка здається такою зрозумілою, а коли треба пояснити матеріал іншій людині, я гублюся? Як побудувати процес навчання, щоб помічати прогалини раніше?',
  'Коли читаю новий розділ, мені здається, що я вже розумію основну ідею. Але через кілька днів важко згадати навіть приклад. Чи допоможе повторення з інтервалами, якщо часу на навчання небагато? Як краще поєднати конспекти, практику й пояснення іншій людині, щоб не перетворити читання на нескінченну підготовку до перевірки?',
];
const draft = [
  'Знайомий текст легко сплутати зі знанням. Закрий книжку й поясни ідею своїми словами.',
  '## Спробуй на практиці',
  'Почни з *власного прикладу*. Що зміниться, якщо прибрати **одну важливу умову**?',
  '### Наступного дня',
  '#### Перевір себе',
  '- Згадай основну думку.\n- Поясни її другові.',
  '> Є ґрунт для нової ідеї.',
  'https://example.test/' + 'a'.repeat(180),
  'дуже'.repeat(70),
  '| Крок | Приклад |\n| --- | --- |\n| Один | Сформулюй відповідь |',
].join('\n\n');
const rows = titles.map((text,i) => ({
  id:String(i), text, created_at:'2026-01-01', meta:{},
  workflow:{status:'draft_ready',latest_run:{id:'r'+i,draft}},
}));

for (const [width,height] of screens) for (const colorScheme of ['light','dark']) {
  test('typography '+width+' '+colorScheme, async ({page},info) => {
    await page.setViewportSize({width,height});
    await page.emulateMedia({colorScheme,reducedMotion:'reduce'});
    await openLibrary(page, rows);
    const click = selector => page.locator(selector).click();
    const size = selector => page.locator(selector).evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
    const capture = async name => {
      await page.mouse.move(0,0);
      await page.evaluate(()=>document.fonts.ready);
      await page.screenshot({path:info.outputPath(name+'.png')});
    };
    const check = async () => {
      const bad = await page.locator('button:visible, .library-tabs:visible, .reading-scroll:visible, .reader-dock:visible, dialog[open]').evaluateAll(nodes =>
        nodes.filter(el=>el.scrollWidth > el.clientWidth+1).map(el=>el.className));
      expect(bad).toEqual([]);
      for (const input of await page.locator('input:visible, textarea:visible').all()) {
        expect(await input.evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
      }
    };
    await check();
    await click('.account-trigger');
    await check();
    await page.keyboard.press('Escape');
    await click('.question-filter-trigger');
    await check();
    await page.keyboard.press('Escape');
    await click('.new-question-button');
    await check();
    await click('.question-editor-secondary');
    await click('.library-tabs button:nth-child(2)');
    await page.locator('.question-row').first().click();
    await page.evaluate(()=>document.fonts.ready);
    const fonts = await page.evaluate(()=>[...document.fonts].filter(font=>font.status==='loaded')
      .map(font=>font.family+' '+font.style));
    for (const name of ['Manrope Variable normal','Literata Variable normal','Literata Variable italic']) {
      expect(fonts.join(' ').replace(/["']/g,'')).toContain(name);
    }
    const emphasis = page.locator('.question-reader em');
    const italic = await emphasis.screenshot();
    await emphasis.evaluate(el => el.style.fontStyle = 'normal');
    expect((await emphasis.screenshot()).equals(italic)).toBe(false);
    await emphasis.evaluate(el => el.style.removeProperty('font-style'));
    await page.locator('.reading-scroll').evaluate(el => el.scrollTop = 0);
    const body = await size('.question-reader');
    for (const [index,density] of ['short','regular','long','extended'].entries()) {
      if (index) await click('.reader-next');
      await expect(page.locator('.detail-page')).toHaveAttribute('data-question-density',density);
      for (const large of [false,true]) {
        if (large) await click('.reader-size');
        await check();
        const sizes = await Promise.all(['#question-heading','.question-reader h2','.question-reader h3','.question-reader h4'].map(size));
        expect(sizes[0]).toBeGreaterThan(sizes[1]);
        expect(sizes[1]).toBeGreaterThan(sizes[2]);
        expect(sizes[2]).toBeGreaterThan(sizes[3]);
        expect(await size('.question-reader')).toBeCloseTo(body*(large?1.25:1),2);
        if (!index || index===3) await capture(density+(large?'-large':''));
        if (large) await click('.reader-size');
      }
    }
    await click('.heading-toggle');
    await expect(page.locator('#question-heading')).toHaveText(titles[3]);
    await click('.heading-toggle');
    await expect(page.locator('.heading-toggle')).toHaveAttribute('aria-expanded','false');
  });
}
