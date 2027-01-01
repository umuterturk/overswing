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
  await check(browser,'?showcase=3',25,0);
  await check(browser,'?showcase=2&gate=1',25,50,true);
} finally {
  await browser?.close();
  await server.close();
}

async function check(browser,search,musicVolume,sfxVolume,stall=false){
  const page=await browser.newPage();
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await page.evaluateOnNewDocument((prefs,stall)=>{
    localStorage.setItem('overswing_sound_v2',JSON.stringify(prefs));
    const outputs=window.outputs=[];
    if(stall){
      const original=window.fetch.bind(window);
      window.block=true;
      window.stalled=[];
      window.loops=0;
      window.fetch=(url,options)=>{
        if(!window.block||!String(url).endsWith('.mp3'))return original(url,options);
        window.stalled.push(String(url));
        return new Promise((_,reject)=>options?.signal?.addEventListener('abort',()=>reject(Error('aborted'))));
      };
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){
        if(this.loop)window.loops++;
        return start.apply(this,args);
      };
    }
    const connect=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(destination,...args){
      if(destination instanceof AudioDestinationNode){
        window.activated=navigator.userActivation.isActive;
        const meter=this.context.createAnalyser();
        connect.call(this,meter);
        outputs.push(meter);
      }
      return connect.call(this,destination,...args);
    };
    document.addEventListener('pointerdown',()=>{
      window.beforeTap={outputs:outputs.length,active:navigator.userActivation.isActive};
    },{once:true,capture:true});
  },{musicVolume,sfxVolume},stall);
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
  assert.equal(await page.evaluate(()=>window.activated),true,'audio started on an unactivated press');
  if(stall){
    await page.waitForFunction(()=>['rooms','furnace-theme'].every(name=>
      window.stalled.some(url=>url.endsWith('/'+name+'.mp3'))));
    await page.tap('.os-audio-settings-trigger');
    await page.evaluate(()=>{window.block=false;});
    await page.tap('.os-audio-restart');
    await page.waitForFunction(()=>window.loops===4,{timeout:8000});
    assert.equal(await page.evaluate(()=>window.outputs[0].context.state),'closed');
  }
  const audible=(after=0)=>page.waitForFunction(after=>{
    const meter=window.outputs.at(-1);
    if(meter?.context.state!=='running'||meter.context.currentTime<=after)return false;
    const data=new Float32Array(meter.fftSize);
    meter.getFloatTimeDomainData(data);
    return data.some(sample=>Math.abs(sample)>.001);
  },{timeout:8000},after);
  await audible();
  // Move focus to a child frame without hiding the game. Check the clock
  // advances too, since a closed analyser can retain its last nonzero frame.
  const before=await page.evaluate(()=>{
    const frame=document.body.appendChild(document.createElement('iframe'));
    const time=window.outputs.at(-1).context.currentTime;
    window.addEventListener('blur',()=>{window.blurred=!document.hidden;},{once:true});
    frame.contentWindow.focus();
    frame.remove();
    return time;
  });
  assert.ok(await page.evaluate(()=>window.blurred),'test must cause a visible blur');
  await audible(before+.1);
  assert.equal(await page.evaluate(()=>window.outputs.length),stall?2:1);
  await page.close();
  console.log(stall?'Restart recovered a stalled score and room.':
    'First touch and visible focus change passed for '+(musicVolume?'music':'effects'),search);
}
