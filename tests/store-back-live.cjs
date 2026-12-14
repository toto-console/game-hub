const assert = require('node:assert/strict');
const { chromium } = require('playwright');

// Run against a local Big Picture instance with GameHub loaded and CEF debugging enabled.
(async () => {
  const browser = await chromium.connectOverCDP(process.env.STEAM_CDP || 'http://127.0.0.1:8080');
  try {
    const pages = browser.contexts()[0].pages();
    const main = (await Promise.all(pages.map(async page => await page.evaluate(() =>
      !!window.DFL?.Router?.WindowStore?.GamepadUIMainWindowInstance).catch(() => false) ? page : null))).find(Boolean);
    assert(main, 'Steam Big Picture router unavailable');
    const navigate = path => main.evaluate(path => {
      DFL.Router.WindowStore.GamepadUIMainWindowInstance.Navigate(path);
    }, path);
    await navigate('/game-hub/store');
    let page;
    for (const candidate of pages) {
      if (await candidate.locator('.cs-store').count()) { page = candidate; break; }
    }
    assert(page, 'Store window unavailable');
    const nav = page.locator('.cs-store nav');
    await nav.locator('[aria-label="Latest"]').click();
    const games = page.locator('.cs-scroll section:first-child .cs-game');
    await games.first().waitFor();
    const names = await games.evaluateAll(nodes => nodes.map(n => n.getAttribute('aria-label')));
    const first = names.includes('Hoop Land') ? 'Hoop Land' : names[0];
    const other = names.find(name => name !== first);
    const hero = page.locator('.cs-product-hero');
    for (const [index, name] of [first, first, other, first].entries()) {
      const tile = games.nth(names.indexOf(name));
      await tile.focus();
      await tile.scrollIntoViewIfNeeded();
      const top = await tile.evaluate(n => n.closest('.cs-scroll').scrollTop);
      await tile.click();
      await page.locator('.cs-store[data-product]').waitFor();
      if (index !== 1) {
        await hero.locator('.cs-actions .cs-control').first().waitFor();
        await page.waitForFunction(name => document.querySelector('.cs-store header')?.innerText === name, name);
        if (index === 0) {
          await hero.locator('[aria-label="More options"]').click();
          await page.locator('.cs-gift-panel .cs-control').first().press('Escape');
          await page.locator('.cs-gift-panel').waitFor({state:'detached'});
          assert.equal(await hero.count(), 1);
          if (process.env.GH_CAPTURE) await page.screenshot({path:process.env.GH_CAPTURE+'-product.jpg'});
        }
      }
      await page.keyboard.press('Escape');
      await nav.waitFor();
      await page.waitForFunction(name => document.activeElement?.getAttribute('aria-label') === name, name);
      if (index === 1) await page.waitForTimeout(5000);
      assert.equal(await page.locator('.cs-product-hero,.cs-product-backdrop,[data-product-id],.cs-product-facts,.cs-gift-panel').count(), 0);
      assert.equal(await tile.evaluate(n => n.closest('.cs-scroll').scrollTop), top);
      assert.equal(await page.locator('.cs-scroll h2').first().innerText(), "New games");
      if (index === 0 && process.env.GH_CAPTURE) await page.screenshot({path:process.env.GH_CAPTURE+'-back.jpg'});
      console.log('Returned to', name, 'with catalogue focus and scroll restored');
    }
    for (const tab of ['Collections','Deals','Free to Play','Browse','Latest']) {
      await nav.locator('[aria-label="'+tab+'"]').click();
      assert.equal(await nav.locator('.active').innerText(), tab);
      assert.equal(await hero.count(), 0);
    }
    await games.first().click();
    await hero.waitFor();
    await navigate('/game-hub/home');
    await page.locator('.cs-store').waitFor({state:'detached'});
    assert.equal(await hero.count(), 0);
    console.log('All five tabs and direct Home exit passed');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
