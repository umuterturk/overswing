// Run after npm run build. A Puppeteer evaluation before the tap can grant
// transient user activation and hide a blocked AudioContext.resume().
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {preview} from 'vite';

const server=await preview({base:'/overswing/',preview:{host:'127.0.0.1',port:0}});
let browser;
try {
  browser=await puppeteer.launch({
    executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
    args:process.env.CHROME_NO_SANDBOX?['--no-sandbox','--disable-dev-shm-usage']:[],
  });
  await check(browser,'',25,0);
  await check(browser,'?showcase=2&gate=1',0,50);
  await check(browser,'',0,0);
} finally {
  await browser?.close();
  await server.close();
}

async function check(browser,search,musicVolume,sfxVolume){
  const page=await browser.newPage();
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await page.evaluateOnNewDocument(prefs=>{
    localStorage.setItem('overswing_sound_v2',JSON.stringify(prefs));
    const outputs=window.outputs=[];
    const connect=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(destination,...args){
      if(destination instanceof AudioDestinationNode){
        const meter=this.context.createAnalyser();
        connect.call(this,meter);
        outputs.push(meter);
      }
      return connect.call(this,destination,...args);
    };
    document.addEventListener('pointerdown',()=>{
      window.beforeTap={outputs:outputs.length,active:navigator.userActivation.isActive};
    },{once:true,capture:true});
  },{musicVolume,sfxVolume});
  await page.goto(server.resolvedUrls.local[0]+search,{waitUntil:'networkidle0'});
  // Tap the title artwork or gate dial. No Play handler or subsequent tap can
  // rescue a context left suspended by pointerdown and touchstart.
  await page.touchscreen.tap(180,350);
  assert.deepEqual(await page.evaluate(()=>window.beforeTap),{outputs:0,active:false});
  if(!musicVolume&&!sfxVolume){
    assert.equal(await page.evaluate(()=>window.outputs.length),0);
    await page.close();
    console.log('Muted tap remained silent.');
    return;
  }
  await page.waitForFunction(()=>{
    const meter=window.outputs[0];
    if(meter?.context.state!=='running')return false;
    const data=new Float32Array(meter.fftSize);
    meter.getFloatTimeDomainData(data);
    return data.some(sample=>Math.abs(sample)>.001);
  },{timeout:8000});
  assert.equal(await page.evaluate(()=>window.outputs.length),1);
  await page.close();
  console.log('First touch unlocked',musicVolume?'music':'sound effects');
}
