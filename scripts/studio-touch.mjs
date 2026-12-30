import assert from 'node:assert/strict';
import { catalog, available } from '../src/studio/catalog.js';

// Use the same mobile context as the offline suite, including an existing save.
export async function studioTouch(page, base, width) {
  const storage = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
  const saved = await storage();
  const visible = (sel) => page.waitForSelector(sel, { visible: true });
  const tap = async (sel) => {
    await visible(sel);
    await page.tap(sel);
  };
  await page.goto(base + '?debug=animations&play=oracle&level=1');
  await visible('.devDeck');
  await tap('.devDeck div:nth-child(2) button');
  await page.select('[aria-label="Background"]', 'check');
  await page.select('[aria-label="Speed"]', '0.25');
  await tap('.devDeck div:nth-child(2) button:nth-child(4)');
  await tap('.devDeck div:first-child button');
  await visible('.devPanel');
  const ids = Object.keys(catalog);
  for (const id of ids) {
    await page.click('[data-preview="' + id + '"]');
    await visible('[data-cinema="' + id + '"]');
    const fits = await page.evaluate((scene) => {
      const range = document.querySelector('.devDeck input');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(
        range,
        range.max * (scene === 'dawn' || scene === 'crown' ? 1 : 0.73),
      );
      range.dispatchEvent(new Event('input', { bubbles: true }));
      const text = document.querySelector('.cineText, .illustrated canvas').getBoundingClientRect();
      return (
        text.bottom <= document.querySelector('.devDeck').getBoundingClientRect().top &&
        text.left >= 0 &&
        text.right <= innerWidth
      );
    }, id);
    assert.ok(fits, id + ' at ' + width);
    const stamp = await page.$eval('.cineStage', (stage) => {
      const brand = stage.querySelector('.relicBrand');
      if (!brand) return false;
      return (
        brand.textContent === 'UNLOCKED' &&
        getComputedStyle(brand).opacity === '1' &&
        brand.getBoundingClientRect().bottom <
          stage.querySelector('.cineText').getBoundingClientRect().top
      );
    });
    assert.equal(stamp, catalog[id].group === 'Relics', id + ' unlock stamp at ' + width);
    if (await page.$('[data-reveal]')) {
      await page.waitForFunction(
        () => document.querySelector('[data-reveal]')?.dataset.sparks !== undefined,
      );
      const readable = await page.$eval('.revealText', (node) => {
        const stage = node.parentElement.getBoundingClientRect(),
          r = node.getBoundingClientRect();
        return (
          r.bottom < stage.top + 0.9 * stage.height &&
          node.scrollWidth <= node.clientWidth + 1 &&
          parseFloat(getComputedStyle(node).opacity) > 0.9
        );
      });
      assert.ok(readable, id + ' caption fits at ' + width);
    }
    if (['ignition', 'dawn', 'crown'].includes(id)) {
      await page.waitForFunction(() => !!document.querySelector('.illustrated')?.dataset.frame);
      const lit = await page.$eval('.cineStage canvas', (canvas) => {
        const ctx = canvas.getContext('2d');
        const pixels = ctx.getImageData(0, canvas.height * 0.72, canvas.width, 90).data;
        return pixels.some((n, i) => i % 4 === 1 && n > 210);
      });
      assert.ok(lit, id + ' title visible after seeking');
    }
    await page.click('.devDeck div:first-child button');
    await visible('.devPanel');
  }
  // The entrance ends at 2.8s. Verify actual pixels keep changing until Equip.
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  await page.goto(base + '?debug=animations');
  await tap('[data-preview="vault_seal"] + button');
  const waitForTime = (seconds) =>
    page.waitForFunction(
      (t) => Number(document.querySelector('[data-cinema="vault_seal"]')?.dataset.frame) > t,
      { timeout: 15000 },
      seconds,
    );
  const sample = () => page.$$eval('.cineStage canvas', (layers) =>
    layers.map((canvas) => canvas.toDataURL()),
  );
  await waitForTime(3.4);
  const before = await sample();
  await waitForTime(4.1);
  const after = await sample();
  assert.ok(before[0] !== after[0], 'ambient rings still moving');
  assert.ok(before[1] !== after[1], 'unlock stamp still burning');
  await tap('.cineButtons button');
  await page.waitForSelector('.relicBrand', { hidden: true });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  // A single pick can unlock both a new relic and its collection seal.
  await page.goto(base + '?debug=animations');
  await tap('[data-preview="seal0"] + button');
  await tap('.draft-pick');
  await visible('.relicBrand');
  await tap('.cineButtons button');
  await visible('[data-cinema="seal0"]');
  await page.goto(base + '?debug=progression');
  await visible('.devPanel');
  await page.evaluate(() =>
    [...document.querySelectorAll('.devPanel button')]
      .find((b) => b.innerText === 'The Oracle')
      .click(),
  );
  await tap('[data-cinema="oracle"] .riteBuy');
  await tap('.rite[data-claimed] .riteBuy');
  await visible('.trail:not([inert]) .trailPlay');
  assert.match(await page.$eval('.trailPlay', (b) => b.textContent), /CONTINUE CAMPAIGN\s*LEVEL 11/);
  await tap('.trailPlay');
  await visible('.oe-intro');
  assert.equal(await storage(), saved);
  for (const n of [2, 3, 5, 6, 7, 9, 12, 13, 19, 25, 30]) {
    await page.goto(base + '?showcase=' + n);
    await visible('.trailPlay');
    const actual = await page.$$eval('[data-tab]', (nodes) =>
      nodes.map((node) => node.dataset.tab),
    );
    assert.deepEqual(
      actual,
      ['heroes', 'daily', 'codex', 'market'].filter((key) => available(n)[key]),
    );
    if (n === 3 || n === 9 || n === 12) {
      await tap('[data-tab=codex]');
      await visible('.hallTabs');
      assert.equal((await page.$$('.hallTabs button')).length, n === 3 ? 1 : n === 9 ? 2 : 3);
      assert.equal(await page.$('.hallShelf .sealed:enabled'), null);
    }
    if (n === 13 || n === 19) {
      await tap('[data-tab=daily]');
      await visible('.hallTrials');
      assert.equal((await page.$$('.hallTrials button')).length, n === 13 ? 1 : 2);
    }
  }
  assert.equal(await storage(), saved);
  console.log(
    width + ' studio OK · reveals, touch controls, Oracle choice, milestones, isolated save',
  );
}
