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
  // Use the same gate soundtrack after the first Burn lesson. On slower
  // devices its dialog can intercept the restart tap. checkLesson covers it.
  await check(browser,'?showcase=3&gate=2',25,50,'fetch');
  await check(browser,'',25,0,'startup');
  await check(browser,'?showcase=3&gate=2',25,50,'decode');
  await checkLesson(browser);
} finally {
  await browser?.close();
  await server.close();
}

async function check(browser,search,musicVolume,sfxVolume,fault){
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await page.evaluateOnNewDocument((prefs,fault)=>{
    localStorage.setItem('overswing_sound_v2',JSON.stringify(prefs));
    const outputs=window.outputs=[];
    if(fault==='startup'){
      window.attempts=0;
      window.AudioContext=class extends AudioContext {
        constructor(...args){
          if(++window.attempts===1)throw new DOMException('Device busy','NotSupportedError');
          super(...args);
        }
      };
    }
    if(fault==='decode'){
      let first;
      const decode=OfflineAudioContext.prototype.decodeAudioData;
      OfflineAudioContext.prototype.decodeAudioData=function(...args){
        first??=this;
        if(first===this){
          window.decoderStuck=true;
          return new Promise(()=>{});
        }
        return decode.apply(this,args);
      };
    }
    if(fault==='fetch'){
      const original=window.fetch.bind(window);
      window.block=true;
      window.stalled=[];
      window.fetch=(url,options)=>{
        if(!window.block||!String(url).endsWith('.mp3'))return original(url,options);
        window.stalled.push(String(url));
        return new Promise((_,reject)=>options?.signal?.addEventListener('abort',()=>reject(Error('aborted'))));
      };
    }
    if(fault){
      window.loops=0;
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
  },{musicVolume,sfxVolume},fault);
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
  const restart=fault==='fetch'||fault==='decode';
  if(restart){
    await page.waitForFunction(()=>window.decoderStuck||['rooms','furnace-theme'].every(name=>
      window.stalled?.some(url=>url.endsWith('/'+name+'.mp3'))));
    await page.tap('.os-audio-settings-trigger');
    await page.evaluate(()=>{window.block=false;});
    await page.tap('.os-audio-restart');
    await page.waitForFunction(()=>window.loops===4,{timeout:8000});
    assert.equal(await page.evaluate(()=>window.outputs[0].context.state),'closed');
  }
  if(fault==='startup'){
    assert.equal(await page.evaluate(()=>window.attempts),2);
    await page.waitForFunction(()=>window.loops===3,{timeout:8000});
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
  assert.equal(await page.evaluate(()=>window.outputs.length),restart?2:1);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(fault?'Recovered from simulated '+fault+' failure.':
    'First touch and visible focus change passed for '+(musicVolume?'music':'effects'),search);
}

async function checkLesson(browser){
  const page=await browser.newPage();
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await page.goto(server.resolvedUrls.local[0]+'?showcase=2&gate=1',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('.machine .os-audio-settings-trigger',{visible:true});
  await page.tap('.machine .os-audio-settings-trigger');
  await page.waitForSelector('.os-audio-modal');
  // Stay in settings past the initial gate animation and the delayed Burn lesson.
  await new Promise(resolve=>setTimeout(resolve,3500));
  const slider=await page.$('.os-audio-modal input[type=range]');
  const {x,y,width,height}=await slider.boundingBox();
  await page.touchscreen.tap(x+.65*width,y+height/2);
  assert.ok(await slider.evaluate(el=>el.valueAsNumber>60),'a lesson intercepted the volume tap');
  await page.tap('.os-audio-done');
  await page.waitForSelector('[data-lesson=burn] .lessonPause[open]',{timeout:7000});
  await page.close();
  console.log('Volume controls stayed usable and the deferred lesson opened after closing settings.');
}
