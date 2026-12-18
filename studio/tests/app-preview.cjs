const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.ZENCO_URL || 'http://127.0.0.1:8769/';

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base);
    const zencut = page.locator('[data-preview="zencut"]');
    const tomadoro = page.locator('[data-preview="tomadoro"]');
    const expectPreview = async (src, caption) => {
      await page.waitForFunction(({ src, caption }) => {
        const preview = document.querySelector('.hover-preview');
        const image = preview.querySelector('img');
        const style = getComputedStyle(preview);
        return style.visibility === 'visible' && Number(style.opacity) > .95
          && image.complete && image.naturalWidth > 0 && new URL(image.src).pathname === src
          && preview.querySelector('span').textContent === caption;
      }, { src, caption }, { timeout: 3000 });
    };
    await zencut.hover();
    await expectPreview('/assets/zencut/app-icon.jpg', 'ZENCUT / 01');
    console.log('PASS Zencut shows its own icon and label');
    await tomadoro.hover();
    await expectPreview('/tomadoro/icon.png', 'TOMADORO / 02');
    if (process.env.ZENCO_PREVIEW_CAPTURE) await page.screenshot({ path: process.env.ZENCO_PREVIEW_CAPTURE });
    console.log('PASS TOMADORO shows its own icon and label');
    const loafmew = page.locator('[data-preview="loafmew"]');
    assert.equal(await loafmew.count(), 1);
    assert.equal(await loafmew.getAttribute('href'), '/apps/loafmew/');
    await loafmew.hover();
    await expectPreview('/apps/loafmew/assets/app-icon.png', 'LOAFMEW / 03');
    console.log('PASS Loafmew links to the game introduction with its own icon and label');
    for (let i = 0; i < 3; i++) {
      await zencut.hover(); await tomadoro.hover();
    }
    await expectPreview('/tomadoro/icon.png', 'TOMADORO / 02');
    await page.waitForTimeout(250);
    await expectPreview('/tomadoro/icon.png', 'TOMADORO / 02');
    await page.mouse.move(5, 5);
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.hover-preview')).visibility === 'hidden');
    console.log('PASS rapid row changes keep the current preview; leaving hides it');
    assert.equal(await tomadoro.getAttribute('href'), '/tomadoro/');
    assert.deepEqual(errors, []);
    await page.close();

    const mobile = await browser.newContext({ ...devices['iPhone 13'] });
    const phone = await mobile.newPage();
    await phone.goto(base);
    const row = phone.locator('[data-preview="tomadoro"]');
    await row.scrollIntoViewIfNeeded();
    const image = row.locator('.app-icon img');
    await image.waitFor({ state: 'visible' });
    await phone.waitForFunction(() => {
      const image = document.querySelector('[data-preview="tomadoro"] .app-icon img');
      return image.complete && image.naturalWidth > 0;
    });
    assert.equal(await phone.locator('.hover-preview').evaluate(e => getComputedStyle(e).display), 'none');
    assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await phone.locator('[data-preview="loafmew"]').click();
    await phone.waitForURL(new URL('/apps/loafmew/', base).href);
    assert.equal(await phone.locator('a[href="https://apps.apple.com/app/id6837065833"]').count(), 1);
    assert.ok(await phone.locator('a[href="/loafmew/?lang=ko"]').count() > 0);
    assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    console.log('PASS mobile keeps the inline app icon and has no floating preview or overflow');
    await mobile.close();
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
