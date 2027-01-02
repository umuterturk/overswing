// Run after npm run build. A failed first download must be recoverable, and
// a fresh tab must launch from the installed game with the origin shut down.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {preview} from 'vite';
import clips from '../src/external/foleyIndex.js';
import {opponentForLevel} from '../src/external/overswingEnemies.js';

const key='card-game-lab.overswing.journey.v1';
const errors=[];
let interrupt=true,failDownload,retried=false;
const pending=new Promise(resolve=>{failDownload=resolve;});
const server=await preview({
  base:'/overswing/',
  build:{outDir:process.argv[2]||'dist'},
  preview:{host:'127.0.0.1',port:0},
  plugins:[{
    name:'interrupt-install',
    configurePreviewServer(server){
      server.middlewares.use((req,res,next)=>{
        if(!req.url.includes('/score/iron-theme.mp3'))return next();
        if(!interrupt){retried=true;return next();}
        // Keep the first installation observable even on a fast loopback server.
        pending.then(()=>res.writeHead(503).end());
      });
    }
  }]
});
const base=server.resolvedUrls.local[0];
let browser;

async function phone(offline=false){
  const page=await browser.newPage();
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2});
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',req=>{
    if(/^https?:/.test(req.url())&&!req.url().startsWith(base))errors.push('Out of scope: '+req.url());
  });
  if(offline){
    await page.setCacheEnabled(false);
    await page.setOfflineMode(true);
    page.on('response',res=>{
      if(res.url().startsWith(base)&&(!res.ok()||!res.fromServiceWorker()))
        errors.push(res.status()+' outside offline cache: '+res.url());
    });
    page.on('requestfailed',req=>{
      // Switching from title to gate cancels any in-flight title music.
      if(req.failure()?.errorText!=='net::ERR_ABORTED')errors.push(req.url());
    });
  }
  return page;
}
async function tap(page,selector){
  await page.waitForSelector(selector,{visible:true});
  await page.waitForFunction(selector=>{
    const element=document.querySelector(selector);
    if(!element)return false;
    const {x,y,width,height}=element.getBoundingClientRect();
    return element.contains(document.elementFromPoint(x+width/2,y+height/2));
  },{},selector);
  await page.tap(selector);
}
async function save(page,plays){
  if(plays)await page.waitForFunction((key,count)=>
    JSON.parse(localStorage.getItem(key))?.encounter.engineState.deal.plays===count,{},key,plays);
  return page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
}

try{
  browser=await puppeteer.launch({
    executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
    args:process.env.CHROME_NO_SANDBOX?['--no-sandbox','--disable-dev-shm-usage']:[]
  });
  const install=await phone();
  await install.goto(base);
  await tap(install,'.cover .os-audio-settings-trigger');
  await install.waitForSelector('[data-offline=checking]',{visible:true});
  failDownload();
  await install.waitForSelector('[data-offline=failed]',{visible:true});
  assert.equal(await install.evaluate(()=>!!navigator.serviceWorker.controller),false,'partial cache took control');
  interrupt=false;
  await tap(install,'[data-offline=failed] button');
  await install.waitForSelector('[data-offline=ready]',{visible:true});
  assert.ok(retried,'Ready without retrying the missing music');
  await install.waitForFunction(()=>!!navigator.serviceWorker.controller);
  const {manifest,url,scope}=await install.evaluate(async()=>{
    const url=document.querySelector('link[rel="manifest"]').href;
    return {manifest:await (await fetch(url)).json(),url,scope:(await navigator.serviceWorker.ready).scope};
  });
  assert.equal(scope,base);
  assert.equal(new URL(manifest.scope,url).href,base);
  assert.equal(manifest.display,'standalone');
  const start=new URL(manifest.start_url,url).href;
  assert.ok(start.startsWith(base));
  assert.deepEqual(errors,[]);
  await install.close();
  // CDP's offline emulation alone may not cover fetches initiated in the worker.
  await server.close();

  const game=await phone(true);
  await game.evaluateOnNewDocument(()=>{
    window.voices=[];
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      start.apply(this,args);
      window.voices.push({loop:this.loop,seconds:this.buffer?.duration,clip:args[2]});
    };
  });
  await game.goto(start);
  // Vite sends Vary: Origin. A request for the module or stylesheet can
  // differ from the install request even for the same release URL.
  assert.deepEqual(errors,[],'Failed to launch from the offline cache: '+errors.join(', '));
  const icons=await game.evaluate(async(manifest,url)=>Promise.all(manifest.icons.map(async icon=>{
    const image=new Image();
    image.src=new URL(icon.src,url);
    await image.decode();
    return [image.naturalWidth,image.naturalHeight];
  })),manifest,url);
  for(const size of [192,512])assert.ok(icons.some(([w,h])=>w===size&&h===size),'missing icon '+size);
  await tap(game,'.cover .play');
  await game.waitForSelector('.cover',{hidden:true});
  await game.waitForFunction(()=>window.voices.filter(v=>v.loop&&v.seconds>59).length>=4);
  await tap(game,'.gate1 [data-hand-card="25"]:enabled');
  await game.waitForFunction(({seconds,steer})=>window.voices.some(v=>
    !v.loop&&Math.abs(v.seconds-seconds)<.1&&v.clip===steer[1]),{},clips);
  const first=await save(game,1);
  await game.close();

  const resumed=await phone(true);
  await resumed.goto(base);
  await resumed.waitForSelector('.machine.gate1');
  assert.deepEqual(await save(resumed),first);
  await tap(resumed,'.machine .os-audio-settings-trigger');
  await resumed.waitForSelector('[data-offline=ready]',{visible:true});
  await tap(resumed,'.os-audio-close');
  await tap(resumed,'.gate1 [data-hand-card="31"]:enabled');
  const second=await save(resumed,2);
  await resumed.goto(base+'?showcase=30&boss=1');
  const portrait=await resumed.waitForSelector('dialog.bossCard[data-level="30"][open] .bossPortrait .oe-paint');
  await portrait.evaluate(image=>image.decode());
  assert.equal(await portrait.evaluate(image=>image.currentSrc),new URL(opponentForLevel(30).art,base).href);
  assert.deepEqual(await save(resumed),second,'preview changed the campaign');
  assert.deepEqual(errors,[]);
  console.log('Interrupted install, retry, offline app launch, music, effects, save, resume and final boss passed.');
}finally{
  failDownload();
  await browser?.close();
  if(server.httpServer.listening)await server.close();
}
