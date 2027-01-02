// Serve two builds on one origin. Only the HTML changes. The live window
// should retain its original entry until closed, including while offline.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {preview} from 'vite';
import puppeteer from 'puppeteer-core';

const outDir=resolve(process.argv[2]||'dist');
const html=readFileSync(resolve(outDir,'index.html'),'utf8');
const next=html.replace('<html ', '<html data-release="next" ');
const hash=text=>createHash('sha256').update(text).digest('base64');
const worker=readFileSync(resolve(outDir,'sw.js'),'utf8').replace(hash(html),hash(next));
const requests=[];
let updating=false,browser;
const server=await preview({
  base:'/overswing/',build:{outDir},preview:{host:'127.0.0.1',port:0},
  plugins:[{
    name:'serve-next-release',
    configurePreviewServer(server){
      server.middlewares.use((req,res,pass)=>{
        if(req.url==='/observer')return res.writeHead(200,{'Content-Type':'text/html'}).end('<title>Observer</title>');
        if(!updating)return pass();
        if(req.url==='/overswing/sw.js')return res.writeHead(200,{'Content-Type':'text/javascript'}).end(worker);
        requests.push(req.url);
        if(req.url==='/overswing/index.html')return res.writeHead(200,{'Content-Type':'text/html'}).end(next);
        pass();
      });
    }
  }]
});
const base=server.resolvedUrls.local[0];
try{
  browser=await puppeteer.launch({
    executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
    args:process.env.CHROME_NO_SANDBOX?['--no-sandbox','--disable-dev-shm-usage']:[]
  });
  const observer=await browser.newPage();
  await observer.goto(new URL('/observer',base).href);
  const sibling='last-flame-cache-1234567890abcdef';
  await observer.evaluate(async key=>{
    const cache=await caches.open(key);
    await cache.put('/another-game/index.html',new Response('Sibling'));
  },sibling);
  const page=await browser.newPage();
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await page.goto(base);
  await page.waitForSelector('.cover .os-audio-settings-trigger');
  await page.tap('.cover .os-audio-settings-trigger');
  await page.waitForSelector('[data-offline=ready]');
  await page.setCacheEnabled(false);
  // Model a single lost cache entry. Never advertise readiness until it returns.
  const missing=await page.evaluate(async()=>{
    const cache=await caches.open('overswing-assets:'+(await navigator.serviceWorker.ready).scope);
    const lost=(await cache.keys()).find(req=>req.url.includes('/score/iron-theme.mp3'));
    await cache.delete(lost);
    window.dispatchEvent(new Event('online'));
    return lost.url;
  });
  await page.waitForFunction(async url=>!!await caches.match(url),{},missing);
  await page.waitForSelector('[data-offline=ready]');
  updating=true;
  await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update();});
  await page.waitForSelector('[data-offline=update]');
  assert.deepEqual(requests,['/overswing/index.html'],'Downloaded unchanged files during update');
  await page.setOfflineMode(true);
  await page.reload();
  await page.waitForSelector('.cover .play');
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.release),undefined);
  await page.close();
  await observer.waitForFunction(async url=>{
    const r=await navigator.serviceWorker.getRegistration(url);
    return !r.waiting && r.active?.state==='activated';
  },{},base);
  assert.equal(await observer.evaluate(async key=>await caches.has(key),sibling),true);
  await server.close();
  await observer.setCacheEnabled(false);
  await observer.setOfflineMode(true);
  await observer.goto(base+'?showcase=5');
  await observer.waitForSelector('html[data-release=next] .trailPlay');
  console.log('Cache repair, one-file update, active run isolation, scope and offline upgrade passed.');
}finally{
  await browser?.close();
  if(server.httpServer.listening)await server.close();
}
