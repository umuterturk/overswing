// Run against a locally served standalone build in a disposable Chromium profile.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const base=process.argv[2]||'http://127.0.0.1:4173/';
const key='card-game-lab.overswing.journey.v1';
const browser=await puppeteer.launch({
  executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
  args:process.env.CHROME_NO_SANDBOX?['--no-sandbox','--disable-dev-shm-usage']:[]
});
try {
  for (const [width,height,reduced] of [[320,568,false],[390,844,false],[430,932,true]]) {
    const context=await browser.createBrowserContext();
    const page=await context.newPage();
    const errors=[];

    page.on('pageerror',e=>{console.error(e.message);errors.push(e.message);});
    page.setDefaultTimeout(15000);
    await page.setViewport({width,height,isMobile:true,hasTouch:true,deviceScaleFactor:2});
    await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:reduced?'reduce':'no-preference'}]);
    const save=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    const shot = async name=>{
      if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+name+width+'.jpg'});
    };
    const altar='.cover button.altarCard[data-delta]';
    const checkTargets=async()=>{
      const targets=await page.$$eval('.cover button:is(.play,.altarCard[data-delta]):enabled',buttons=>buttons.map(el=>{
        const r=el.getBoundingClientRect(), x=r.left+r.width/2, y=r.top+r.height/2;
        return {delta:Number(el.dataset.delta)||0, name:el.getAttribute('aria-label')||el.textContent,
          accessible:el.tabIndex>=0&&!el.closest('[inert],[aria-hidden=true]'),
          tappable:r.width>=44&&r.height>=44&&r.top>=-1&&r.bottom<=innerHeight+1&&
            r.left>=-1&&r.right<=innerWidth+1&&el.contains(document.elementFromPoint(x,y))};
      }));
      assert.equal(targets.length,4);
      for(const {delta,name,accessible,tappable} of targets){
        assert.ok(accessible&&tappable,'Unavailable title control: '+name);
        assert.match(name,delta<0?/left/i:delta>0?/right/i:/play/i);
        if(delta)assert.ok(name.includes(String(Math.abs(delta))));
      }
      return targets.map(t=>t.delta).filter(Boolean);
    };
    const checkCover=async()=>{
      await page.waitForSelector('.cover .play',{visible:true});
      await page.$eval('.sanctuary img',el=>el.decode());
      await page.waitForSelector(altar+':enabled',{visible:true});
      assert.deepEqual(await checkTargets(),[-2,6,-3]);
      assert.equal(await page.$eval('.cathedralDial',el=>Number(el.dataset.position)),0);
      const still=await page.$eval('.cathedralDial [data-needle]',async el=>{
        for(let n=0;n<6;n++){
          await new Promise(requestAnimationFrame);
          if(el.style.transform!=='rotate(0deg)'||Math.abs(window.altarAngle())>.001)return false;
        }
        return true;
      });
      assert.ok(still,'The title pin must rest at zero before the first tap');
    };
    await page.evaluateOnNewDocument(()=>{
      window.altarAngle=()=>{
        const needle=document.querySelector('.cathedralDial [data-needle]');
        const matrix=new DOMMatrixReadOnly(getComputedStyle(needle).transform);
        return Math.atan2(matrix.b,matrix.a)*180/Math.PI;
      };
      window.impacts=[];
      document.addEventListener('click',event=>{
        if(event.target.closest('[data-hand-card]')) window.cardTap=performance.now();
        // Measure at the instant of activation, including the button's press travel.
        const flip=event.target.closest('.gate2 .flip');
        if(flip){
          const r=flip.getBoundingClientRect();
          window.flipOrigin=[r.x+r.width/2,r.y+r.height/2];
        }
      },true);
      new MutationObserver(()=>{
        const id=document.querySelector('.machine.land[data-lesson]:has(.weld)')?.dataset.lesson;
        if(id && !window.impacts.includes(id))window.impacts.push(id);
        if(window.cardTap && !document.querySelector('.directionCue[open]')){
          window.playDelay=performance.now()-window.cardTap;
          window.cardTap=0;
        }
      }).observe(document,{childList:true,subtree:true});
    });
    await page.goto(base);
    try {
    await checkCover();
    assert.equal(await save(),null);
    if(width===390){
      await page.tap('.cover .os-audio-settings-trigger');
      await page.waitForSelector('.os-audio-modal');
      await page.tap('.os-audio-close');
      await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
      await page.setOfflineMode(true);
      await page.reload();
      await checkCover();
    }
    await shot('cover');
    const initialPlay=await page.$eval('.cover .play',button=>{
      const {left,right,width,top,height}=button.getBoundingClientRect();
      window.invitations=0;
      new MutationObserver(changes=>{window.invitations+=changes.length;})
        .observe(button,{attributes:true,attributeFilter:['data-invited']});
      return {left,right,width,centerY:top+height/2};
    });
    const checkInvitation=async remaining=>{
      const invited=remaining===0;
      const state=await page.$eval('.cover .play', (button,initial)=>{
        const rect=button.getBoundingClientRect(), y=rect.top+rect.height/2;
        const shade=getComputedStyle(document.querySelector('.cover .titleShade'));
        const cards=[...document.querySelectorAll('.cover .altarCard')];
        const extra=initial.width*.035;
        // These points lie inside the enlarged plaque but outside the original.
        const edges=[initial.left-extra,initial.right+extra];
        return {
          opacity:Number(shade.opacity),pointerEvents:shade.pointerEvents,
          soundOpacity:Number(getComputedStyle(document.querySelector('.cover .os-sound-controls')).opacity),
          invitations:window.invitations, invited:button.hasAttribute('data-invited'),
          beat:getComputedStyle(button).animationName.includes('playHeartbeat'),
          shine:getComputedStyle(button,'::after').animationName.includes('playShine'),
          size:rect.width/initial.width, lift:(initial.centerY-y)/innerHeight,
          edges:edges.every(x=>button.contains(document.elementFromPoint(x,y))),
          remaining:cards.length, clear:cards.every(card=>card.getBoundingClientRect().bottom<=rect.top),
          tap:[edges[0],y]
        };
      },initialPlay);
      assert.equal(state.remaining,remaining);
      assert.equal(state.invitations,Number(invited),'Play should grow only once');
      assert.equal(state.invited,invited);
      assert.equal(state.pointerEvents,'none');
      if(invited){
        assert.ok(state.opacity>=.5,'The scene should dim around Play');
        assert.ok(state.soundOpacity<=.5,'The sound icon should dim too');
      }else{
        assert.equal(state.opacity,0);
        assert.equal(state.soundOpacity,1);
      }
      assert.equal(state.beat,invited&&!reduced);
      assert.equal(state.shine,!reduced);
      assert.ok(state.clear,'Play overlaps a title card');
      if(invited){
        assert.ok(state.size>=1.20&&state.size<=1.30,'Unexpected Play scale '+state.size);
        assert.ok(state.lift>.05&&state.lift<.09,'Play should rise into the empty hand area');
        assert.ok(state.edges,'The enlarged area must be tappable on both sides');
      }else assert.ok(Math.abs(state.size-1)<.002&&Math.abs(state.lift)<.002);
      return state.tap;
    };
    await checkInvitation(3);
    // Follow the rendered pin, not just its intended target. A settled pin
    // stays on the engraved tick; reduced motion skips all intermediate angles.
    let from=0,lastSpot;
    for(const [delta,target,remaining] of [[-2,-2,2],[6,4,1],[-3,1,0]]){
      const card=await page.waitForSelector(altar+'[data-delta="'+delta+'"]:enabled');
      await page.evaluate(()=>{window.altarSamples=[];});
      const firstSpot=delta===-2&&await card.boundingBox();
      if(!remaining)lastSpot=await card.boundingBox();
      await card.tap();
      assert.equal(await page.$$eval(altar,els=>els.length),remaining,'A spent card must leave the hand immediately');
      // A repeat touch on the first shattering card cannot count as a new play.
      if(firstSpot)await page.touchscreen.tap(firstSpot.x+firstSpot.width/2,firstSpot.y+firstSpot.height/2);
      const swing=page.waitForFunction((goal,used)=>{
        const samples=window.altarSamples, angle=window.altarAngle();
        samples.push(angle);
        return Number(document.querySelector('.cathedralDial').dataset.position)===goal&&
          (!used.isConnected||used.disabled)&&Math.abs(angle-goal*6.85)<.8&&
          samples.length>=3&&samples.slice(-3).every(a=>Math.abs(a-angle)<.001);
      },{timeout:900,polling:'raf'},target,card);
      const invite=!remaining&&page.waitForFunction(w=>
        document.querySelector('.cover .play[data-invited]')?.getBoundingClientRect().width>=w*1.20&&
        Number(getComputedStyle(document.querySelector('.cover .titleShade')).opacity)>=.5,
        {timeout:1250},initialPlay.width);
      const cleared=!remaining&&page.waitForFunction(()=>!document.querySelector('.cover .altarDeck'),
        {timeout:reduced?200:900});
      await Promise.all([swing,invite,cleared]);
      await checkInvitation(remaining);
      const samples=await page.evaluate(()=>window.altarSamples);
      const end=samples.at(-1);
      assert.equal(samples.some(a=>Math.abs(a-from)>.01&&Math.abs(a-end)>.01),!reduced,
        'Unexpected title motion for '+delta);
      assert.equal(await save(),null);
      from=end;
    }
    // Watch a full heartbeat past the old 1750 ms refill, including transient deals.
    const emptyAltar='.cover .altarDeck,.cover .altarCard';
    const pulse=await page.$eval('.cover .play',async (button,selector)=>{
      const end=performance.now()+2800, widths=[];
      do {
        await new Promise(requestAnimationFrame);
        if(document.querySelector(selector))throw Error('The title dealt another card');
        const rect=button.getBoundingClientRect();
        if(rect.bottom>innerHeight*.9)throw Error('Play is too close to the bottom during the heartbeat');
        widths.push(rect.width);
      } while(performance.now()<end);
      return Math.max(...widths)/Math.min(...widths);
    },emptyAltar);
    assert.ok(reduced?pulse<1.001:pulse>1.035,'Unexpected heartbeat amplitude '+pulse);
    assert.equal(await page.$(emptyAltar),null,'Title should deal only one hand');
    await page.touchscreen.tap(lastSpot.x+lastSpot.width/2,lastSpot.y+lastSpot.height/2);
    assert.equal(await page.$(emptyAltar),null);
    assert.equal(await page.$eval('.cathedralDial',el=>Number(el.dataset.position)),1);
    assert.ok(Math.abs(await page.evaluate(()=>window.altarAngle())-from)<.01);
    assert.equal(await save(),null);
    await shot('invited');
    const play=await checkInvitation(0);
    if(width===390){
      // A phone can restore a discarded tab from the offline cache.
      await page.reload();
      await page.waitForSelector('.cover .play[data-invited]');
      assert.equal(await page.$(emptyAltar),null);
      await page.waitForFunction(w=>document.querySelector('.cover .play').getBoundingClientRect().width>=w*1.2,
        {},initialPlay.width);
      assert.equal(await page.$('.cover .altarCard'),null);
      assert.equal(await save(),null);
    }
    await page.touchscreen.tap(...play);
    await page.waitForSelector('.machine.gate1');
    if(!reduced){
      assert.ok(await page.$('.cover.entering'));
      assert.ok(await page.$eval('.machine',el=>el.inert));
      // A second rapid tap must not consume the tutorial's first card.
      await page.touchscreen.tap(width/2,play[1]);
    }
    await page.waitForSelector('.cover',{hidden:true});
    assert.equal(await page.$eval('.machine',el=>el.inert),false);
    const first=await save();
    assert.ok(first.opening);
    assert.equal(first.encounter.engineState.deal.flips,0);
    assert.equal(first.encounter.engineState.deal.S,0);
    assert.equal(first.encounter.engineState.deal.plays,0);
    assert.equal(await page.$('.machine .flip'),null);
    const tap = async selector=>{
      await page.waitForSelector(selector,{visible:true});
      await page.waitForFunction(s=>{const e=document.querySelector(s);if(!e)return false;const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));},{},selector);
      if(selector.includes('claimGate'))await page.evaluate(()=>Promise.all(document.querySelector('.gateChoice').getAnimations().map(a=>a.finished)));
      await page.tap(selector);
    };
    const checkEquation = async (values, multiplier)=>{
      const actual=await page.$eval('.tiers[data-equation]',row=>({
        factors:[...row.querySelectorAll('button')].map(button=>[
          button.childNodes[0].textContent.trim(), Number(button.querySelector('span').textContent),
          getComputedStyle(button).opacity, button.scrollWidth<=button.clientWidth+1,
        ]),
        operators:[...row.querySelectorAll(':scope > i')].map(el=>el.textContent),
        label:row.getAttribute('aria-label'),
      }));
      const names=['SWING','FLIP','JACKPOT'];
      assert.deepEqual(actual.factors,values.map((v,i)=>[names[i],v,'1',true]));
      assert.deepEqual(actual.operators,values.slice(1).map(()=>'×'));
      assert.equal(actual.label,values.map((v,i)=>names[i]+' '+v).join(' times ')+' equals '+multiplier);
    };
    const dismiss = async (id,words)=>{
      const host='.board[data-lesson="'+id+'"]';
      const button=host+' .lessonPause[open] button[aria-disabled=false]';
      await page.waitForSelector(button);
      assert.match(await page.$eval(button,el=>el.innerText),words);
      if(!reduced)assert.ok(await page.evaluate(key=>window.impacts.includes(key),id));
      assert.equal(await page.$eval(host,el=>getComputedStyle(el).opacity),'1','Board must stay visible after impact');
      const before=await save();
      if(id==='jackpot'){
        await checkEquation([2,2,2],8);
        const recap=await page.$eval('.openingProduct',row=>{
          const panel=row.closest('.lessonCaption').getBoundingClientRect();
          const tiers=document.querySelector('.tiers').getBoundingClientRect();
          const bank=document.querySelector('footer .bank');
          return {
            equation:row.textContent, spoken:row.getAttribute('aria-label'),
            values:[...document.querySelectorAll('.math > span')].map(el=>Number(el.lastChild.textContent)),
            bank:bank.querySelector('span').textContent.trim(), locked:bank.disabled,
            clear:panel.top>=tiers.bottom && panel.bottom<=bank.getBoundingClientRect().top &&
              panel.left>=0 && panel.right<=innerWidth,
          };
        });
        assert.deepEqual(recap,{equation:'MULTIPLIER2×2×2=8',
          spoken:'SWING 2 times FLIP 2 times JACKPOT 2 equals 8. Pot 10 times 8 equals 80 points to bank.',
          values:[10,8,80],bank:'✦ +80',locked:true,clear:true});
      }
      await shot(id+'-pause');
      // Dismiss over a real control to catch click-through and double actions.
      await page.touchscreen.tap(width/2,Math.floor(height*.9));
      await page.waitForSelector(host,{hidden:true});
      assert.deepEqual(await save(),before);
    };
    await page.waitForSelector('.board[data-lesson=goal] .goalCaption');
    assert.match(await page.$eval('.goalCaption',el=>el.innerText),/Reach 22 points/);
    assert.equal(await page.$('.fan button,.tiers button,.bank'),null);
    if(process.env.SHOTS&&!reduced)await new Promise(resolve=>setTimeout(resolve,420));
    await shot('objective');
    assert.deepEqual(await page.$$eval('.dial > g > g > text',ticks=>ticks.map(t=>t.textContent)),
      ['10','8','6','4','2','0','2','4','6','8','10']);
    const deal=width===390?[31,25,11,2,3]:[25,31,2,11,3];
    const moves=width===390?[-2,-8,-6,-3,1]:[-6,-8,-5,-3,1];
    const blackFour='.holding .fan [data-hand-card="23"]';
    for(const [i,id] of deal.entries()){
      const card='.holding .fan [data-hand-card="'+id+'"]:enabled';
      await page.waitForSelector(card);
      // A non-scoring hand card still changes the readout. The first and
      // crossing cards alone must supply the subsequent scoring equation.
      const position = i ? moves[i-1] : 0;
      assert.equal(await page.$eval('.pinPosition b',el=>Number(el.textContent)),Math.abs(position));
      assert.equal(await page.$eval('.math',el=>el.getAttribute('aria-label')),
        i ? 'Position '+Math.abs(position)+' left' : 'Position zero');
      if (i) {
        const played = deal[i-1];
        const rank = played%10 + 1;
        const text = await page.$eval('.moveResult',el=>el.textContent);
        assert.equal(text,rank+'♥♦♠♣'[Math.floor(played/10)]+(i===1?' starts your pot.':' moves the pin only.'));
        assert.deepEqual((await save()).encounter.engineState.deal.pot,[deal[0]]);
      }
      assert.equal(await page.$('.machine .flip,.tiers button,.bank'),null);
      assert.equal(await page.$$eval('.holding .fan > *',els=>els.length),6);
      const direction=await page.$eval(card,el=>({
        arrow:Math.sign(el.querySelector('.moveArrow').getCTM().a),
        label:el.getAttribute('aria-label'),
        value:el.querySelector('.cardFace > text').textContent
      }));
      assert.equal(direction.arrow,id<20?1:-1);
      assert.equal(direction.value,String(id%10+1));
      assert.match(direction.label,id<20?/right/:/left/);
      assert.equal(await page.$$eval('.fan button:enabled',els=>els.length),i===4?1:2-i%2);
      assert.match(await page.$eval('.prompt',el=>el.innerText),i<2?/Black cards.*left/:i<4?/Red cards.*right/:/cross zero/);
      if(!i)assert.ok(await page.$('.fan .finger'));
      if(i===2)assert.equal(await page.$('.fan .finger'),null);
      assert.ok(await page.$eval('.instrument',el=>getComputedStyle(el).opacity==='1'));
      assert.equal(!!await page.$('.swingPreview'),i===4);
      await shot('pair'+i+'-');
      const before = await save();
      if(i===4) {
        const preview=await page.$eval('.swingPreview',el=>{
          const path=el.querySelector('.swingDashes');
          const destination=el.querySelector('.swingLanding').transform.baseVal.getItem(0).angle;
          return {destination, curve:path.getAttribute('d'), dashes:getComputedStyle(path).strokeDasharray,
            motion:el.getAnimations({subtree:true}).map(a=>a.animationName).sort()};
        });
        assert.match(preview.curve,/A\d+/);
        assert.notEqual(preview.dashes,'none');
        assert.ok(Math.abs(preview.destination-7.8)<.01,'Target the first tick right of zero');
        assert.deepEqual(preview.motion,reduced?[]:['swingPulse','swingTravel']);
        assert.match(await page.$eval('.furnace',el=>el.getAttribute('aria-label')),/lands 1 right/);
        assert.ok(await page.$(blackFour+':disabled'));
        await page.tap(blackFour);
        await new Promise(r=>setTimeout(r,150));
        assert.deepEqual(await save(),before,'An early tap on the black 4 must never consume a move');
        assert.equal(await page.$('.bank,.lessonPause,.directionCue,.os8-steer-flight'),null);
        assert.ok(await page.$(card+' .finger'));
        assert.ok(await page.$('.swingPreview'));
      }
      await tap(card);
      const teaching = i===0 || i===2;
      if(teaching){
        const cue='.directionCue[open]';
        await page.waitForSelector(cue,{visible:true});
        const info=await page.$eval(cue,el=>({
          text:el.textContent, modal:el.matches(':modal'),
          scale:parseFloat(getComputedStyle(el).fontSize)/parseFloat(getComputedStyle(document.querySelector('.prompt')).fontSize),
          shade:getComputedStyle(el,'::backdrop').backgroundColor,
          fits:el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1
        }));
        assert.equal(info.text,i===0?'Black cards move the pendulum left.':'Red cards move the pendulum right.');
        assert.ok(info.modal && info.fits && info.scale>1.4);
        assert.notEqual(info.shade,'rgba(0, 0, 0, 0)');
        assert.equal(await page.$('.fan button:enabled,.os8-steer-flight'),null);
        // Repeated touches on the opposite card cannot change the selection or skip the cue.
        await page.tap('.fan [data-hand-card="'+deal[i+1]+'"]');
        await new Promise(r=>setTimeout(r,500));
        await shot(i===0?'black-cue':'red-cue');
        assert.deepEqual(await save(),before);
        assert.equal(await page.$eval('.dial .needle text',el=>Number(el.textContent)),Math.abs(position));
      }
      await page.waitForFunction((k,n)=>JSON.parse(localStorage.getItem(k)).encounter.engineState.deal.plays===n,{},key,i+1);
      const delay=await page.evaluate(()=>window.playDelay);
      assert.ok(teaching ? delay>=1950 && delay<3000 : delay<1000,'Play '+(i+1)+' took '+delay+' ms');
      assert.equal(await page.$('.directionCue'),null);
      if(i===4)assert.equal(await page.$('.swingPreview'),null);
      const after=await save();
      assert.equal(after.encounter.engineState.deal.S,moves[i]);
      assert.equal(await page.$eval('.dial .needle text',el=>el.textContent),String(Math.abs(moves[i])));
      assert.match(await page.$eval('.furnace',el=>el.getAttribute('aria-label')),
        moves[i]<0?/Pendulum at \d+ left/:/Pendulum at \d+ right/);
      if(i===0 && width===390){
        await page.reload();
        await page.waitForSelector('.machine.gate1');
        assert.equal(await page.$('.goalCaption'),null);
        assert.deepEqual(await save(),after);
      }
    }
    await page.waitForSelector('.firstSwing .lessonPause');
    assert.equal(await page.$('.tiers[data-equation],.openingProduct'),null);
    assert.equal(await page.$('.bank'),null);
    assert.equal((await save()).encounter.engineState.deal.W,1);
    assert.equal(await page.$('.pinPosition,.moveResult'),null);
    assert.equal(await page.$eval('.potBreakdown',el=>el.textContent),
      width===390?'2♣ + 4♥ = 6 in the pot':'6♠ + 4♥ = 10 in the pot');
    assert.deepEqual((await save()).encounter.engineState.deal.pot,[deal[0],deal[4]]);
    await dismiss('swing',/Cross zero/);
    await page.waitForSelector(blackFour+':enabled');
    assert.equal(await page.$('.gate1 .bank,.gate1 .flip,.swingPreview,.goalReached'),null);
    assert.match(await page.$eval('.gate1 .prompt',el=>el.textContent),/Cross back.*black 4.*×3/);
    assert.match(await page.$eval('.gate1 .math',el=>el.getAttribute('aria-label')),
      width===390?/multiplier 2, gross payout 12,/:/multiplier 2, gross payout 20,/);
    if(width===390) {
      const afterSwing = await save();
      await page.reload();
      await page.waitForSelector(blackFour+':enabled');
      assert.deepEqual(await save(),afterSwing);
      assert.equal(await page.$('.directionCue,.lessonPause,.bank'),null);
    }
    await shot('return');
    await tap(blackFour+':enabled');
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).encounter.engineState.deal.plays===6,{},key);
    if(!reduced)assert.equal(await page.$('.gate1 .bank'),null);
    const secondCross=(await save()).encounter.engineState.deal;
    assert.deepEqual([secondCross.S,secondCross.W+1,secondCross.pot],[-3,3,[deal[0],3,23]]);
    await page.waitForSelector('.gate1.done[data-lesson=bank] .bank:enabled');
    assert.equal(await page.$('.lessonPause'),null);
    const checkCue=async (selector,heading,instruction)=>{
      const message=await page.$eval(selector,el=>{
        const line=el.nextElementSibling;
        const title=el.getBoundingClientRect(),action=line.getBoundingClientRect();
        const tray=el.closest('.tray').getBoundingClientRect();
        const fits=(node,box)=>box.left>=tray.left && box.right<=tray.right &&
          box.height<=parseFloat(getComputedStyle(node).lineHeight)+1 &&
          parseFloat(getComputedStyle(node).fontSize)>=tray.width*.05;
        return [el.textContent,line.textContent,title.bottom<=action.top,
          title.top>=tray.top-1 && action.bottom<=tray.bottom+1, fits(el,title), fits(line,action)];
      });
      assert.deepEqual(message,[heading,instruction,true,true,true,true]);
    };
    const checkBank=()=>checkCue('.goalReached','Goal reached!','Tap Bank to open the next gate.');
    await checkBank();
    if(!reduced)assert.ok(await page.evaluate(()=>window.impacts.includes('bank')));
    assert.equal(await page.$('.machine .flip,.tiers .FLIP,.JACKPOT'),null);
    await shot('bank');
    await tap('.bank:enabled');
    await page.waitForSelector('.brokenGate');
    assert.equal(await page.$('.goalReached'),null);
    assert.equal((await save()).encounter.engineState.deal.T,width===390?30:42);
    assert.equal((await save()).completedEncounters[0].coin,60);
    if(!reduced){
      await page.waitForSelector('.passage button');
      await tap('.passage button');
    }
    await tap('.result button.metal');
    await page.waitForSelector('.machine.gate2');
    assert.equal((await save()).encounter.effectiveTarget,24);
    const kept=[25,31];
    const slots=()=>page.$$eval('.gate2 .fan > *',els=>els.map(el=>
      el.hasAttribute('data-hand-card') ? Number(el.dataset.handCard) : null));
    const checkKept=async ()=>{
      assert.deepEqual(await slots(),[25,null,null,31]);
      assert.equal(await page.$$eval('.gate2 .fan button:disabled',els=>els.length),kept.length);
      assert.deepEqual((await save()).encounter.engineState.deal.hand,kept);
      const before=await save();
      await page.tap('.gate2 .fan button:disabled');
      assert.deepEqual(await save(),before,'Dimmed hand cards cannot interrupt Flip or Bank');
    };
    const aces=width===390?[10,0]:[0,10];
    for(const [i,id] of aces.entries()){
      const card='.holding .fan [data-hand-card="'+id+'"]:enabled';
      await page.waitForSelector(card);
      assert.equal(await page.$$eval('.fan button:enabled',els=>els.length),2-i);
      assert.equal(await page.$('.machine .flip,.bank,.tiers .FLIP,.JACKPOT,.lessonPause,.goalReached'),null);
      assert.match(await page.$eval('.prompt',el=>el.textContent),i?/last ace/:/either ace/);
      const layout=[25,0,10,31];
      if(i)layout[layout.indexOf(aces[0])]=null;
      assert.deepEqual(await slots(),layout);
      assert.equal(await page.$('.directionCue'),null);
      if(!i){
        await shot('aces');
        const before=await save();
        await page.tap('.gate2 .fan button:disabled');
        assert.deepEqual(await save(),before);
      }
      await tap(card);
    }
    for(const [i,step] of ['draw','factor'].entries()){
      await page.waitForSelector('.gate2.done[data-lesson='+step+'] .flip:enabled');
      assert.equal(await page.$('.lessonPause,.bank,.goalReached,.tiers .JACKPOT'),null);
      await checkKept();
      assert.equal(await page.$eval('.flip .openingCount',el=>el.textContent),'DECK '+(36-i));
      if(!reduced)assert.ok(await page.evaluate(id=>window.impacts.includes(id),step));
      if(!i){
        const cue=await page.$eval('.gate2 .prompt',el=>{
          const box=el.getBoundingClientRect(),tray=el.closest('.tray').getBoundingClientRect();
          return [el.textContent,box.left>=tray.left && box.right<=tray.right,
            box.height<=parseFloat(getComputedStyle(el).lineHeight)+1 && el.scrollWidth<=el.clientWidth+1];
        });
        assert.deepEqual(cue,['Tap Flip to draw a card from the deck.',true,true]);
        assert.equal(await page.$('.tiers .FLIP'),null);
      }else{
        await checkCue('.flipHint','Same side · Flip ×2','Tap Flip to try for ×3.');
        await checkEquation([1,2],2);
        assert.match(await page.$eval('.math',el=>el.getAttribute('aria-label')),/Pot 4, multiplier 2, gross payout 8,/);
      }
      await shot(step);
      if(i && width===390){
        const started=await save();
        await page.reload();
        await page.waitForSelector('.gate2.firstFactor .flip:enabled');
        assert.deepEqual(await save(),started);
        await checkKept();
        assert.equal(await page.$('.firstFactor.zoom,.lessonPause'),null);
        await checkCue('.flipHint','Same side · Flip ×2','Tap Flip to try for ×3.');
      }
      await tap('.gate2 .flip:enabled');
      if(!reduced){
        await page.waitForSelector('.os8-flip-flight-pot');
        const origin=await page.evaluate(()=>window.flipOrigin);
        const from=await page.$eval('.os8-flip-flight-pot',el=>[
          parseFloat(el.style.getPropertyValue('--flip-start-x'))+el.offsetWidth/2,
          parseFloat(el.style.getPropertyValue('--flip-start-y'))+el.offsetHeight/2
        ]);
        assert.ok(from.every((v,n)=>Math.abs(v-origin[n])<1),'Draw from the tapped button '+origin+' vs '+from);
        assert.equal(await page.$('.gate2 .bank,.gate2 .goalReached'),null);
      }
      await page.waitForFunction((k,n)=>JSON.parse(localStorage.getItem(k)).encounter.engineState.deal.flips===n,{},key,i+1);
      const state=(await save()).encounter.engineState;
      assert.deepEqual([state.lastAction.card,state.deal.S,state.deal.flipFactor],i?[13,9,3]:[2,5,2]);
    }
    await page.waitForSelector('.gate2 .bank:enabled');
    await checkKept();
    assert.equal(await page.$('.gate2 .flip:enabled,.lessonPause,.tiers .JACKPOT'),null);
    await checkBank();
    await checkEquation([1,3],3);
    assert.match(await page.$eval('.math',el=>el.getAttribute('aria-label')),/Pot 8, multiplier 3, gross payout 24,/);
    await shot('gate2-bank');
    await tap('.bank:enabled');
    await page.waitForSelector('.gateChoice[open]');
    assert.equal((await save()).encounter.engineState.deal.T,24);
    assert.equal(await page.$('.gateChoice .moreGold'),null);
    await page.keyboard.press('Escape');
    assert.ok(await page.$('.gateChoice[open]'));
    await tap('.gateChoice[open] .claimGate');
    await page.waitForSelector('.result button.metal');
    assert.equal(await page.$eval('.result small',el=>el.textContent),'Next · A chance at Jackpot');
    await tap('.result button.metal');
    await page.waitForSelector('.machine.gate3');
    assert.equal((await save()).encounter.effectiveTarget,100);
    const bossHand=()=>page.$$eval('.gate3 .fan > *',els=>els.map(el=>Number(el.dataset.handCard)));
    assert.deepEqual(await bossHand(),[6,23,15,34]);
    await tap('.gate3 .flip:enabled');
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).encounter.engineState.deal.flips===1,{},key);
    assert.equal(await page.$('.tiers .JACKPOT'),null);
    await page.waitForSelector('.gate3 .flip:enabled');
    const chance=await page.$eval('.gate3 .prompt',el=>{
      const line=el.getBoundingClientRect(),tray=el.closest('.tray').getBoundingClientRect();
      const deck=el.nextElementSibling.getBoundingClientRect();
      return [el.textContent,line.top>=tray.top-1 && line.bottom<=tray.bottom+1,line.right<deck.left];
    });
    assert.deepEqual(chance,['Tap Flip again. It may cross zero.',true,true]);
    assert.equal(await page.$('.gate3 .fan .good,.gate3 .fan button:enabled'),null);
    await shot('chance');
    await tap('.gate3 .flip:enabled');
    await page.waitForSelector('.lessonPause[open] .openingProduct');
    if(!reduced){
      await page.waitForFunction(()=>document.querySelector('.openingProduct i').getAnimations().length>0);
      await page.touchscreen.tap(width*.7,height*.92);
      assert.ok(await page.$('.lessonPause[open] .openingProduct'),'A rapid tap skipped the calculation');
    }else assert.equal(await page.$eval('.openingProduct',el=>el.getAnimations({subtree:true}).length),0);
    await dismiss('jackpot',/Your Flip crossed zero\. Swing and Jackpot both grew\./);
    await page.waitForSelector('.firstJackpot .JACKPOT');
    await page.waitForSelector('.gate3 .fan .good:enabled');
    if(width===390){
      const resolved=await save();
      await page.reload();
      await page.waitForSelector('.gate3 .fan .good:enabled');
      assert.deepEqual(await save(),resolved);
      assert.equal(await page.$('.lessonPause,.openingProduct'),null);
      await checkEquation([2,2,2],8);
    }
    await shot('jackpot');
    await tap('.tiers .JACKPOT');
    assert.equal(await page.$eval('.tiers aside',el=>el.textContent),'Crossing zero with Flip boosts Jackpot.');
    await tap('.tiers .JACKPOT');
    assert.deepEqual(await bossHand(),[6,23,15,34]);
    const firstRed=width===390 ? 15 : 6;
    assert.equal(await page.$('.gate3 .bank:enabled,.gate3 .flip:enabled'),null);
    assert.deepEqual(await page.$$eval('.gate3 .fan .good:enabled',
      els=>els.map(el=>Number(el.dataset.handCard))),[6,15]);
    await tap('.fan [data-hand-card="'+firstRed+'"]:enabled');
    await page.waitForSelector('.gate3 .bank:enabled');
    await checkEquation([3,2,2],12);
    assert.equal(await page.$('.lessonPause,.openingProduct'),null);
    assert.equal(await page.$('.gate3 .fan button:enabled,.gate3 .flip:enabled'),null);
    await tap('.gate3 .bank:enabled');
    await page.waitForSelector('.gateChoice[open]');
    const banked=await save();
    assert.equal(await page.$('.gateChoice .moreGold'),null);
    assert.equal(banked.encounter.engineState.deal.T,firstRed===6?204:192);
    assert.equal(banked.encounter.engineState.deal.handCap,3);
    assert.ok(banked.encounter.engineState.deal.T>=banked.encounter.effectiveTarget);
    await tap('.claimGate');
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.phase==='won',{},key);
    const won=await save();
    // The first story moment belongs after the three lessons and their payout.
    await page.waitForSelector('[data-story="1"] .storyNext',{visible:true});
    assert.equal(await page.$('[data-cinema="warden"]'),null);
    assert.deepEqual(await save(),won);
    await page.setOfflineMode(false);
    // Play also works immediately and during a swing, without touching the saved run.
    for(const midSwing of reduced?[false]:[false,true]){
      await page.goto(base+'?opening=1');
      await checkCover();
      if(midSwing){
        await page.tap(altar+'[data-delta="6"]');
        await page.waitForFunction(()=>window.altarAngle()>.05&&window.altarAngle()<6*6.85-1,{timeout:900});
      }
      await page.tap('.cover .play');
      await page.waitForSelector('.machine.gate1 .fan button:enabled');
      assert.equal(await page.$eval('.pinPosition b',el=>el.textContent),'0');
      assert.deepEqual(await save(),won);
    }
    assert.deepEqual(errors,[]);
    console.log(width,height,'all three gates, resume and isolated preview OK');
    } catch(error) {
      console.error(width, await page.evaluate(()=>document.body.innerText.slice(0,500)));
      if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/failed'+width+'.jpg'});
      throw error;
    }
    await context.close();
  }
} finally {await browser.close();}
