import {useBossRite} from './BossRite.jsx';
import Atmosphere from '../premium/Atmosphere.jsx';
import {storyChapter} from '../premium/story.js';
import Insignia from '../forge/Insignia.jsx';
import {OutcomeArt} from './Outcomes.jsx';
import {useBoardMotion} from './BoardMotion.js';
import {CardFace} from './CardFace.jsx';
import GameIcon from './GameIcon.jsx';
import {GateChoice} from './GateChoice.jsx';
import {GateTrack} from './Gates.jsx';
import Loadout from '../premium/Loadout.jsx';
import {mirrorAutoDirection} from '../external/overswingRoyals.js';
import {Slot,CardMark} from './CurseArt.jsx';
import { Dial } from './Dial.jsx';
import { opponentForLevel } from '../external/overswingEnemies.js';
import { royalRank } from '../external/overswingRoyals.js';
import AbilityIcon from '../external/OverswingAbilityIcon.jsx';
import {curseView,dialExtent,forecast,nearEdge,rangeLabel} from '../external/overswingCurses.js';
import React, { useState } from 'react';
import Sound from '../external/OverswingSoundControls.jsx';
import { label, signed, stepOverswing, overswingMultiplier } from '../external/engines.js';
import './forge.css';
import { Finger, Weld, useArrival, useHint, useDeal } from './Effects.jsx';
import './effects.css';
import { Score } from './Scoring.jsx';
import { steeringStep, bankLesson } from './lesson.js';

import './lesson.css';
import './combos.css';

const sign = (n) => (n > 0 ? '+' + n : String(n).replace('-', '−'));
export function GateResult({ run, sound, onContinue }) {
  const lost = run.phase === 'retry_offer';
  return (
    <main className="forge result outcome">
      <OutcomeArt scene={lost?'broken':'fire'}/>
      <Sound sound={sound} />
      <div className="resultName">THE ASH BUTCHER</div>
      <strong>
        GATE {run.encounterIndex + 1} {lost ? 'FAILED' : 'CLEARED'}
      </strong>
      <span>
        <Coin /> {run.encounter.engineState.deal.T} / {run.encounter.effectiveTarget}
      </span>
      <small>
        {lost
          ? (run.encounterIndex===0?'Bank before you pass the limit.':'Cross zero to build your multiplier.')
          : run.encounterIndex === 0
            ? 'Next · Steer with your hand'
            : 'Next · Flip across zero for Jackpot'}
      </small>
      <button className="metal" onClick={onContinue}>
        {lost ? 'TRY AGAIN' : 'ENTER GATE ' + (run.encounterIndex + 2)}
      </button>
    </main>
  );
}

function Coin() {
  return <GameIcon kind="gold" className="mint"/>;
}

export function Furnace({position, limit=10, guide=false, preview, reaction, level, view={left:-limit,right:limit}}) {
  return <div className={'furnace' + (nearEdge(view,position)?' danger':'')}
    role="img" aria-label={'Pendulum '+sign(position)+' of '+rangeLabel(view)+". Landing on zero resets multipliers."+(view.id==="four" ? ". Landing on minus four or plus four clears multipliers." : "")}>
    <Dial {...{position,limit,guide,preview,reaction,level,view}}/>
    <Atmosphere chapter={storyChapter(level||1).index} board/>
  </div>;
}

function PlayingCard({ id, mini = false, compact, cue, style, hidden, mark, kind = '', ...props }) {
  const Tag = mini ? 'span' : 'button';
  return (
    <Tag
      {...props}
      style={style}
      className={'paper ' + kind + (hidden ? ' flying' : '')}
    >
      <CardFace id={id} compact={compact}/>
      {mark && <CardMark kind={mark}/>}{cue && <Finger />}
    </Tag>
  );
}

export function ForgeBoard({
  run,
  sound,
  onBack,
  refs,
  canFlip,
  canBank,
  flip,
  bank,
  steer,
  finishGate,
  pot,
  multiplier,
  payout,
  quote,
  flight,
  legal,
  idle,
  children,
  impact,

  campaignControls,
  abilityStage,
  welcomeHero,
  rules,
  carry,
  help,
  mirror,
  summoning,
}) {
  const [detail, setDetail] = useState('');
  const gate = run.opening ? run.encounterIndex + 1 : 3,
    limit = rules.snapLimit || 10,
    level = run.levelNumber || 1,
    opponent = opponentForLevel(level),
    { engineState: s, effectiveTarget: goal } = run.encounter;
  const { deal: d, lastAction: last } = s;
  const view = curseView(d,rules);
  const extent = dialExtent(view,limit);
  const sealed = (view.locked || 0) + (view.scars || 0);
  const board = useBoardMotion(run, extent, refs.steer, sound, canBank && !!rules.wardenGuard);
  useBossRite(board,run,sound);
  const factors = [
    ['SWING', d.W + 1, 'Cross zero without landing on it.'],
    ['FLIP', d.flipFactor, 'Chain safe flips on the same side.'],
    ['JACKPOT', d.jackpotFactor, 'Flip across zero to raise Jackpot.'],
  ];
  const flipsLeft = rules.maxFlips == null ? null : Math.max(0, rules.maxFlips - d.flips);
  const cleared = d.T >= goal && run.phase === 'playing';
  const guided = !cleared && run.opening && run.encounter.guided;
  const ready = !cleared && run.opening && canBank && d.T + payout >= goal;
  const step = steeringStep(run);
  const beforeHand = step === 'flip';
  const dealing = useDeal(step === 'hand', sound);
  const swingIntro = step === 'swing';
  const choosing = guided && gate === 1 && !d.flips && !!d.hand.length;
  const flipArrival = useArrival(guided && gate === 1 && !d.hand.length && !d.flips && last?.type === 'steer', sound);
  const revealing = flipArrival === 'zoom' || flipArrival === 'land';
  const arrival = useArrival((gate === 1 && ready) || swingIntro, sound);
  const locked = arrival === 'zoom' || arrival === 'land';
  const tier = run.encounter.recoveryTier || 0;
  const elapsed = useHint([d.pos, d.hand.join(','), d.T, run.wildUsedIds].join('/'), !!(run.opening || tier));
  const move = a => a.direction ? 12 * a.direction : signed(d.hand[a.index]);
  const crosses = legal.filter(
    a => {
      if(a.type!=='steer')return false;
      const result=forecast(view,d.S,move(a));
      return result.earnsSwing && !result.resetsFour;
    },
  );
  const hint = tier && !flight && run.phase === 'playing' && d.T < goal &&
    elapsed >= (tier === 4 ? 2000 : 3000);
  const protect = hint && canBank && (d.T + payout >= goal || payout >= 740 ||
    (!crosses.length && Math.abs(d.S) >= 7 && payout >= 140));
  const tip = hint && !protect && !run.wildShieldArmed && crosses.slice().sort(
    (a,b) => Math.abs(d.S + move(b)) - Math.abs(d.S + move(a))
  )[0];
  const path = tip && tier >= 2 && forecast(view,d.S,move(tip));
  const lesson = guided && gate === 2 && !ready && crosses.length > 0 && d.flips >= 2;
  const coach = !flight && !locked && !hint && !dealing &&
    bankLesson(run, crosses, payout, canBank, multiplier, rules);
  const first = lesson && d.plays === 2;
  const guide = lesson && !dealing && !locked && (first || elapsed >= 3000);
  const suggest = guide && (first || elapsed >= 8000);
  const crossing = !!path || guide || (!guided && gate === 2 && crosses.length > 0);
  const point = suggest || (!ready && gate === 3 && run.opening && elapsed >= 8000)
      ? crosses[0]?.index
      : tier >= 3 && tip && level !== 12 ? tip.index : null;
  const preview = path ? path.S : suggest ? d.S + signed(d.hand[crosses[0].index]) : null;
  const flipCue =
    guided &&
    canFlip &&
    !ready &&
    ((gate < 3 && (!d.flips || elapsed >= 2000)) ||
      (gate === 3 && !d.flips && elapsed >= 3000 && point == null));
  const jackpot = gate === 3 && last?.swung && last.type === 'flip';
  function handLesson() {
    if (dealing) return 'DEALING';
    if (first && point != null) return 'TAP ' + sign(signed(d.hand[point]));
    if (swingIntro && elapsed < 3000)
      return 'SWING ' + (d.W + 1) + ' × FLIP ' + d.flipFactor + ' = ×' + multiplier;
    return 'TAP A CARD';
  }
  function prompt() {
    if (ready || (canBank && !cleared && d.T + payout >= goal)) return 'BANK TO WIN';
    if (last?.resetFour) return sign(last.to)+' · RESET TO ×1';
    if (run.wildShieldArmed) return 'SHIELD ACTIVE';
    if (last?.shielded) return 'POT SAVED · ×' + multiplier;
    if (canBank && quote.hits?.length) return <span className="comboChain" key={quote.hits.join('.')}>
      {quote.hits.includes('trio')&&<i aria-label="Relic set">◆</i>}
      {['Jack','Queen','King'].map(rank=>quote.hits.includes(rank)&&<i key={rank}>{rank[0]}</i>)}
      {quote.amp>1&&' ×'+Number(quote.amp.toFixed(2))}
      {quote.extra>0&&' +'+quote.extra}
    </span>;
    if (protect) return 'BANK +' + payout;
    if (path) return 'CROSS → ×' + overswingMultiplier(stepOverswing(s, tip, rules).deal);
    if (tip) return 'CROSS ZERO';
    if (last?.modifiersApplied?.includes('vault_seal')) return 'HAND SLOT SAVED';
    if (last?.modifiersApplied?.includes('swing_coil')) return 'COIL · +1 SWING';
    if (last?.modifiersApplied?.includes('steady_hand')) return 'SWING SAVED';
    if (level === (run.balance71?7:6) && run.encounterIndex === 0 && run.equippedRoyals.includes('J')) {
      if (last?.scouted != null) return 'NEXT FLIP REVEALED';
      if (last?.type === 'summon' && royalRank(last.card) === 'J') return 'JACK · PLAY SAFELY';
      if (legal.some(a => a.type === 'summon') && !last?.snap && royalRank(d.royalQueue[0]) === 'J') return 'SUMMON THE SCOUT';
      if (!d.summonedRoyals?.length && d.hand.length === d.handCap && !last?.snap)
        return 'FREE A SLOT TO SUMMON';
    }
    if (last?.snap) {
      if (last.recoveredBase) return 'SAVED ' + last.recoveredBase + ' POT';
      if (last.recoveredCard != null) return 'RECOVERED ' + label(last.recoveredCard);
      return last.lost ? 'SNAP · POT LOST' : 'SNAP · RESET';
    }
    if (last?.zeroBreak && last?.modifiersApplied?.includes('philosophers_stone')) return 'STONE · ×' + multiplier;
    if (d.relicState?.sun && !d.relicState?.sunUsed) return 'CROSS FOR +2 JACKPOT';
    if (last?.zeroBreak) return 'ZERO · MULTIPLIERS RESET';
    if (last?.type === 'bank') return '+' + last.points + ' BANKED' +
      (last.multiplier > 1 && level <= 5 && gate > 1 ? ' · ×1' : '');
    if (choosing) return !d.plays ? 'TAP A RED CARD' : d.S > 0 ? 'PLAY −6 TO SWING LEFT' : 'PLAY YOUR LAST CARD';
    if (revealing) return 'HAND EMPTY';
    if (guided && gate === 1 && !d.flips && d.plays) return 'FLIP TO DRAW';
    if (gate === 1) return !d.plays ? 'TAP FLIP' : d.S >= 9 ? 'DON’T PASS +10' : 'STAY INSIDE ±10';
    if (guided && gate === 2 && d.flips < 2) return 'TAP FLIP';
    if (dealing) return 'YOUR HAND';
    if (swingIntro && locked) return 'CROSSING BUILDS SWING';
    if (coach) return <span className="bankLesson">
      <b>CROSS {sign(coach.value)} · ×{multiplier} <i className="coachArrow" aria-label="to"/> ×{coach.factor}</b>
      {!canBank && <small>BUILD YOUR SWING</small>}
    </span>;
    if (lesson && !first && elapsed < 3000) return 'CROSS AGAIN';
    if (crossing) return d.S > 0 ? '← CROSS THE CENTER' : 'CROSS THE CENTER →';
    if (guided && gate === 3) {
      if (elapsed >= 5000 && crosses.length) return 'STEER ACROSS ZERO';
      if (!d.flips && !d.plays) return 'FLIP ACROSS ZERO';
      if (!canFlip) return 'PLAY YOUR HAND';
    }
    if (jackpot) return 'JACKPOT ×' + d.jackpotFactor;
    if (nearEdge(view,d.S)) return '» NEAR THE LIMIT «';
    if (last?.swung && last.gain) return 'SWING +' + last.gain;
    if (last?.destination === 'discard') return 'DISCARDED';
    return d.plays ? 'STAY INSIDE ' + rangeLabel(view) : canFlip ? 'FLIP TO START' : 'PLAY YOUR HAND';
  }
  const cards = d.pot.slice(-3);
  return (
    <main
      className={
        'forge board machine gate' +
        gate +
        (run.opening ? '' : ' campaign') +
        ' ' +
        (arrival || (abilityStage==='zoom'||abilityStage==='land' ? abilityStage : '')) +
        (revealing ? ' flipIntro ' + flipArrival : '') +
        (beforeHand ? ' beforeHand' : '') +
        (dealing ? ' dealing' : '') +
        (swingIntro ? ' firstSwing' : '') +
        (protect ? ' protect' : '') +
        (lesson ? ' lesson' : '') +
        (ready ? ' ready' : '') +
        (d.T >= goal && run.opening ? ' brokenGate' : '')
      }
      ref={board} data-curse={view.id} data-shallow={view.id==="heavy" && Math.abs(d.S)<3 || undefined}
      data-level={level}
      data-guard={canBank && rules.wardenGuard || undefined}
      data-welcome={welcomeHero||undefined}
      onClick={() => setDetail('')}
    >
      <header>
        <button aria-label="Exit level" onClick={onBack}>
          <Insignia kind="exit"/>
        </button>
        <div className="nameplate">
          <strong style={{fontSize:Math.min(6.85,108/opponent.name.length)+"cqw"}}>{opponent.name}</strong>
          <GateTrack level={level} gate={run.encounterIndex+1} mode={run.mode} wave={run.wave} />
        </div>
        <Sound sound={sound} />
      </header>
      <div className="goal" ref={refs.gold}>
        <i style={{ width: Math.min(100, (100 * d.T) / goal) + '%' }} />
        <span>
          {(rules.balance71||!!rules.comboLevel)&&'✦ '}<Score value={d.T} delay={335} emphasis={level === 1} gold={!rules.comboLevel&&!rules.balance71} format /> / <Score value={goal} countdown format/>
        </span>
      </div>
      {!run.opening && <Loadout quote={quote} run={run} rules={rules} mirror={mirror} help={help}/>}
      <section className="instrument" ref={refs.meter}>
        <Furnace
          preview={preview}
          level={level}
          reaction={last?.snap && !last.shielded ? 'rage' : last?.swung ? 'hurt' : 'idle'}
          position={d.S}
          guide={crossing}
          limit={extent} view={view}
        />
        {!last?.snap && impact}
        {last?.shielded && (
          <strong className="broken shieldBlock" role="status">
            <AbilityIcon kind="shield"/> SNAP BLOCKED
          </strong>
        )}
        {last?.snap && !last.shielded && !run.wildShieldArmed && (
          <strong className="broken" key={d.pos + '-' + d.hand.length}>
            SNAP · {sign(last.to)}
          </strong>
        )}
      </section>
      <div
        className="math"
        data-shield={run.wildShieldArmed?'active':last?.shielded?'saved':undefined}
        role="group"
        aria-label={'Pot ' + pot + ', multiplier ' + multiplier + ', gross payout ' + pot * multiplier + ', bank ' + payout}
      >
        <Score value={pot} emphasis={level === 1}>
          <small ref={run.opening ? null : refs.cards}>{run.wildShieldArmed&&<AbilityIcon kind="shield"/>}POT</small>
        </Score>
        ×
        <Score
          value={multiplier}
          emphasis={level === 1}
          delay={swingIntro ? 720 : level === 1 ? 110 : 50}
        >
          <small>MULTIPLIER</small>
        </Score>
        {rules.comboLevel?'›':'='}
        <Score value={rules.balance71?payout:rules.comboLevel?(quote.plain??0):pot * multiplier} emphasis={level === 1} delay={swingIntro ? 845 : level === 1 ? 220 : 100}>
          <small>{rules.balance71?'POINTS':rules.comboLevel?<><Coin/> GOLD</>:'PAYOUT'}</small>
        </Score>
      </div>
      <div className="tiers">
        {factors.map(
          ([title, n, help], i) =>
            ((i === 1 && !choosing) ||
              (i === 0 && gate >= 2 && !beforeHand && step !== 'hand') ||
              (i === 2 && gate === 3)) && (
              <button
                key={title + n}
                className={title + (n > 1 ? ' gained' : '')}
                onClick={(e) => {
                  e.stopPropagation();
                  setDetail(detail === help ? '' : help);
                }}
              >
                {title} <span>×{n}</span>
              </button>
            ),
        )}
        {detail && <aside role="status">{detail}</aside>}
      </div>
      <section className="tray" ref={refs.pot}>
        <div className="pile" ref={run.opening ? refs.cards : null}>
          {!run.opening ? 'HAND '+d.hand.length+'/'+d.handCap : gate > 1 && !beforeHand && 'POT'}
          {run.opening && !choosing && cards.map((id, i) => (
            <PlayingCard
              key={id}
              mini
              compact={gate !== 1 && !beforeHand}
              id={id}
              data-pot-card={id}
              hidden={flight?.destination === 'pot' && flight.card === id}
              style={{ '--angle': (i - (cards.length - 1) / 2) * 7 + 'deg' }}
            />
          ))}
          {choosing && <div className="fan openingHand" ref={refs.hand}>
            {d.hand.map((id,index) => {
              const enabled = legal.some(a => a.type === 'steer' && a.index === index);
              return <PlayingCard key={id} id={id} data-hand-card={id}
                style={{gridColumn:d.deck.indexOf(id) + 1}}
                aria-label={label(id)+' '+sign(signed(id))}
                cue={enabled && !flight && (d.plays > 0 || (elapsed >= 2000 && index === 0))}
                disabled={!enabled || !!flight} onClick={e => steer(index,e.currentTarget)} />;
            })}
          </div>}
          {!choosing && !cards.length && (gate === 1 || beforeHand) && (
            <div className="backs" aria-label="Face-down deck" />
          )}
        </div>
        <div className={'prompt' + (jackpot ? ' bigHit' : '')} role="status">
          {cleared ? <GateChoice run={run} finish={finishGate} /> : prompt()}
        </div>
        <div className="stack" ref={run.opening ? refs.discard : null}>
          DECK
          {run.opening ? <br/> : ' '}
          {d.deck.length - d.pos}
        </div>
      </section>
      {gate > 1 && !beforeHand && (
        <section className="holding">
          <div>
            {run.opening ? (
              gate !== 3 && lesson ? handLesson() : 'YOUR HAND'
            ) : (
              <>
                {d.crownBonus > 0 && <span className="bankCrown" style={{'--charge':d.crownBonus+'%'}}>CROWN +{d.crownBonus}%</span>}
              </>
            )}
          </div>
          <div className="fan" style={{"--capacity":Math.max(6,d.handCap+sealed)}} ref={refs.hand}>
            {d.hand.map((id, index) => {
              const mirror = royalRank(id) === 'Q';
              const value = mirror ? 12*(mirrorAutoDirection(d.S,limit,id,view) ?? 1) : signed(id);
              const o = forecast(view,d.S,value);
              const mark = o.resetsFour ? 'four' : view.id==='crown' && royalRank(id)==='K' ? 'crown' :
                view.zero && o.S===0 ? 'abyss' :
                view.id==='scar' && index>=d.handCap-(2-view.scars) ? 'scar' : null;

              const kind = o.snap
                  ? 'unsafe'
                  : !o.resetsFour && o.earnsSwing && (gate === 3 || (lesson ? first || elapsed >= 5000 : idle))
                    ? 'good'
                    : '';
              const enabled = legal.some((a) =>
                a.type === 'steer' && a.index === index,
              );
              return (
                <PlayingCard
                  key={id}
                  mark={mark} cue={point === index}
                  style={dealing ? { '--card-index': index } : undefined}
                  id={id}
                  kind={kind + ((tip || coach)?.index === index ? ' recovery' : '') + (royalRank(id) ? ' royal' : '')}
                  hidden={summoning === id}
                  data-hand-card={id}
                  data-return={(d.chain?.queen&&!d.chain.returned||
                    (run.relicIds.includes('executioners_rhythm')&&d.relicState?.crosses===2&&!d.relicState.rhythmUsed))
                    &&o.earnsSwing&&!o.snap||undefined}
                  aria-label={
                    label(id) +
                    ' ' +
                    (mirror ? '±12' : sign(signed(id))) +
                    (o.snap ? ' SNAP' : o.resetsFour ? ' resets multipliers' : o.earnsSwing ? ' crossing' : mark==='abyss' ? ' zero' : '')
                  }
                  disabled={!enabled || dealing || locked}
                  onClick={(e) => steer(index, e.currentTarget)}
                />
              );
            })}
            {!run.opening && Array.from({length:d.handCap-d.hand.length},(_,i)=>
              <span className="emptySocket" key={'empty'+i} aria-hidden="true">+</span>)}
            {Array.from({length:sealed},(_,i)=><Slot key={i} kind={view.id}/>)}
          </div>
          {legal.some((a) => a.type === 'carry') && (
            <div className="keep-royal">
              {legal
                .filter((a) => a.type === 'carry')
                .map((a) => (
                  <button key={a.index} onClick={() => carry(a.index)}>
                    KEEP {label(d.hand[a.index])}
                  </button>
                ))}
            </div>
          )}
        </section>
      )}
      {campaignControls || (
        <footer className={gate === 1 && !canBank && last?.type !== 'bank' ? 'solo' : ''}>
          {!choosing && <button
            className="metal flip"
            aria-label={flipsLeft == null ? "FLIP" : "Flip, " + flipsLeft + " remaining"}
            ref={refs.flip}
            disabled={!canFlip || revealing}
            onClick={flip}
          >
            <b>FLIP</b><span className="openingCount">{flipsLeft != null ? flipsLeft+' LEFT' : 'DRAW'}</span>
            {flipCue && !revealing && <Finger />}
          </button>}
          {(gate !== 1 || canBank || last?.type === 'bank') && (
            <button
              className="metal bank"
              ref={refs.bank}
              disabled={!canBank || locked}
              onClick={bank}
            >
              <b>BANK{coach && multiplier > 1 && <span className="bankReset"> <i className="coachArrow" aria-hidden="true"/> ×1</span>}</b>
              <span>
                <Coin />+{payout}
              </span>
              {gate === 3 && d.handCap > 2 && <small>−1 HAND SLOT</small>}
              {ready && !locked && <Finger />}
            </button>
          )}
        </footer>
      )}
      {flipArrival === 'land' && <Weld flip />}
      {arrival === 'land' && <Weld swing={swingIntro} />}
      {abilityStage === 'land' && <Weld ability />}
      {children}
    </main>
  );
}
