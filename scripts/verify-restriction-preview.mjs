// Serve dist, then pass its URL as the first argument.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  args: process.env.CHROME_NO_SANDBOX ? ['--no-sandbox','--disable-dev-shm-usage'] : [],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const saved = () => page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.includes('journey')));
  await page.evaluateOnNewDocument(() => {
    if (window !== top || !location.protocol.startsWith("http")) return;
    for (const suffix of ['journey','journey-profile'])
      localStorage.setItem('card-game-lab.overswing.'+suffix+'.v1','{"sentinel":true}');
  });
  const url = new URL('?showcase=restrictions',process.argv[2] || 'http://127.0.0.1:4173/');
  const marks = ['.loadout-limit span','.flipCount','.bankLevy','.tray .pile','.fan .paper'];
  for (const [width,height] of [[320,568],[390,844]]) {
    await page.setViewport({width,height,isMobile:true,hasTouch:true});
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    const before = await saved();
    assert.equal(before.length,2);
    await page.waitForSelector('.slotStage');
    const replay = '.restrictionPreview nav button';
    await page.tap(replay);
    // Inspect the real animation schedule, including backwards fill. Two
    // impacts may appear in one sampled frame on a busy emulated phone.
    const delays = await page.evaluate(marks=>marks.map(s=>{
      const el = document.querySelector(s);
      return el.getAnimations().find(a=>a.effect.getKeyframes()[0].opacity==='0')
        ?.effect.getTiming().delay;
    }),marks);
    assert.ok(delays.every((d,i)=> d>0 && (!i || d>delays[i-1])), JSON.stringify(delays));
    await page.waitForSelector('.slotStage,.curseFlight',{hidden:true});
    assert.ok(await page.evaluate(marks=>marks.every(s=>getComputedStyle(document.querySelector(s)).opacity==='1'),marks));
    assert.equal(await page.$$eval('.fan .paper',els=>els.length),6);
    assert.deepEqual(await page.evaluate(marks=>marks.slice(0,4).map(s=>document.querySelector(s).textContent),marks),
      ['LIMIT ←8→','18','−10%','HAND 6/6']);
    await page.tap(replay);
    await page.waitForSelector('.slotStage');
    assert.equal(await page.$$eval('.slotStage',els=>els.length),1);
    assert.deepEqual(await saved(),before);
    assert.deepEqual(errors,[]);
    console.log(width,height,'sequence, replay, storage passed');
  }
} finally {
  await browser.close();
}
