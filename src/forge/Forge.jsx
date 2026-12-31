import {useRestrictions} from './Restrictions.jsx';
import {useBossRite} from './BossRite.jsx';
import Atmosphere from '../premium/Atmosphere.jsx';
import {storyChapter} from '../premium/story.js';
import Insignia from '../forge/Insignia.jsx';
import {OutcomeArt} from './Outcomes.jsx';
import {useBoardMotion} from './BoardMotion.js';
import {CardFace} from './CardFace.jsx';
import {arrowPath, moveLabel, sayDirection} from './direction.js';
import GameIcon from './GameIcon.jsx';
import {GateChoice} from './GateChoice.jsx';
import {GateTrack} from './Gates.jsx';
import Loadout from '../premium/Loadout.jsx';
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
import { Finger, Weld, useHint } from './Effects.jsx';
import './effects.css';
import { Score } from './Scoring.jsx';
import { steeringStep, bankLesson } from './lesson.js';
import {SnapFracture, SnapLesson, SnapRoute} from './SnapLesson.jsx';
import {forecastHand, handGuidance, snapExample} from './handGuidance.js';

import { DirectionCue, DirectionText, JackpotLesson, LessonPause, lessonMessages, useOpeningLesson, useOpeningDeal } from './Lesson.jsx';
import './lesson.css';
import './combos.css';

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
        ✦ {run.encounter.engineState.deal.T} / {run.encounter.effectiveTarget}
        {run.encounter.pairedOpening && !lost && <> · <Coin /> +{run.completedEncounters.at(-1).coin}</>}
      </span>
      <small>
        {lost
          ? (run.encounterIndex===0?'Bank before you pass the limit.':'Cross zero to build your multiplier.')
          : run.encounterIndex === 0
            ? 'Next · Draw from the deck'
            : 'Next · A chance at Jackpot'}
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

export function Furnace({position, limit=10, guide=false, preview, swingPreview, ghost, reaction, level, view={left:-limit,right:limit}}) {
  return <div className={'furnace' + (nearEdge(view,position)?' danger':'')}
    role="img" aria-label={'Pendulum at ' + sayDirection(position) + '. Limits ' +
      sayDirection(view.left) + ' and ' + sayDirection(view.right) +
      '. Landing on zero resets multipliers.' + (view.id === 'four' ? ' Landing on either four also resets multipliers.' : '') +
      (swingPreview ? ' The red four crosses zero and lands ' + sayDirection(preview) + '.' : '')}>
    <Dial {...{position,limit,guide,preview,swingPreview,ghost,reaction,level,view}}/>
    <Atmosphere chapter={storyChapter(level||1).index} board/>
  </div>;
}

function PlayingCard({ id, mini = false, compact, cue, fracture, style, hidden, mark, kind = '', ...props }) {
  const Tag = mini ? 'span' : 'button';
  return (
    <Tag
      {...props}
      style={style}
      className={'paper ' + kind + (hidden ? ' flying' : '')}
    >
      <CardFace id={id} compact={compact}/>
      {fracture && <SnapFracture/>}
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
  covered,
  burning,
  abilityLesson,
  onSnapLearned,
  lessonPending,
  welcomeHero,
  rules,
  carry,
  help,
  mirror,
  summoning,
}) {
  const [detail, setDetail] = useState('');
  const [pendingCard, setPendingCard] = useState(null);
  const gate = run.opening ? run.encounterIndex + 1 : 3,
    limit = rules.snapLimit || 10,
    level = run.levelNumber || 1,
    opponent = opponentForLevel(level),
    { engineState: s, effectiveTarget: goal } = run.encounter;
  const { deal: d, lastAction: last } = s;
  const view = curseView(d,rules);
  const extent = dialExtent(view,limit);
  const hand = forecastHand(d, view, legal, run.wildShieldArmed);
  const atRisk = onSnapLearned && snapExample(d, view, hand);
  const ghost = lessonPending ? null : atRisk;
  const inFlight = !!flight || summoning != null;
  const sealed = (view.locked || 0) + (view.scars || 0);
  const board = useBoardMotion(run, extent, refs.steer, sound, canBank && !!rules.wardenGuard);
  useBossRite(board,run,sound,covered);
  useRestrictions(board,run,rules,covered,sound);
  const factors = [
    ['SWING', d.W + 1, 'Cross zero without landing on it.', gate > 1 || d.W > 0],
    ['FLIP', d.flipFactor, lessonMessages.factor, gate === 3 || d.flips > 0],
    ['JACKPOT', d.jackpotFactor, lessonMessages.jackpot,
      gate === 3 && (d.jackpotFactor > 1 || d.flips > 2 || d.bankCount > 0)],
  ].filter(([, , , revealed]) => !run.opening || revealed);
  const flipsLeft = rules.maxFlips == null ? null : Math.max(0, rules.maxFlips - d.flips);
  const cleared = d.T >= goal && run.phase === 'playing';
  const guided = !cleared && run.opening && run.encounter.guided;
  const ready = !cleared && run.opening && canBank && d.T + payout >= goal;
  const step = steeringStep(run);
  const decision = guided && !!run.encounter.decisionOpening;
  const paired = !!run.encounter.pairedOpening;
  const returnSwing = paired && run.encounter.returnSwing;
  const slots = run.opening && run.encounter.guided;
  const equation = slots && factors.length > 1
    ? factors.map(([title, n]) => title+' '+n).join(' times ')+' equals '+multiplier
    : undefined;
  const teachingFlip = guided && run.encounter.twoFlipOpening && !d.bankCount;
  const fixedHand = teachingFlip && d.startingCapacity > 2;
  const beforeHand = gate === 2 && d.startingCapacity === 2;
  const choosing = guided && !ready && (teachingFlip
    ? d.plays < 2 && (!decision || !d.flips) : (gate === 1 || beforeHand) && !d.flips && !!d.hand.length);
  const firstDeal = guided && gate === 1 && !d.plays && !d.bankCount;
  const lastAceInFlight = teachingFlip && step === 'draw' && flight?.kind === 'steer';
  const lesson = useOpeningLesson(lastAceInFlight ? null : step, gate === 1 && ready, firstDeal, covered, sound);
  const pair = choosing && !lesson.goal && d.hand.length === 2 && (paired || beforeHand) ? d.pos / 2 : 0;
  const dealing = useOpeningDeal(refs.hand, fixedHand && !d.plays ? 1 : pair, covered, sound);
  const reveal = abilityLesson || lesson;
  const arrival = reveal.stage;
  const bankIntro = lesson.id === 'bank';
  // In the two-draw lesson each tap on Flip should actually play a card.
  const directFlip = (teachingFlip || (decision && gate === 2)) && (lesson.id === 'draw' || lesson.id === 'factor');
  const pause = lesson.id && !bankIntro && !directFlip;
  const resolvingFlip = teachingFlip && flight?.kind === 'flip';
  const locked = !!(lesson.goal || pause || pendingCard || dealing ||
    (slots && (flight || run.phase !== 'playing')));
  const swingIntro = lesson.id === 'swing';
  const flipIntro = step === 'draw';
  const factorIntro = step === 'factor';
  const jackpotIntro = step === 'jackpot';
  const showingProduct = lesson.id === 'jackpot';
  const revealingFactor = (swingIntro || factorIntro || jackpotIntro) && locked;
  const multiplierDelay = showingProduct ? 1290 : revealingFactor ? 720 : level === 1 ? 110 : 50;
  const pointsDelay = showingProduct ? 1700 : revealingFactor ? 845 : level === 1 ? 220 : 100;
  const impactTarget = swingIntro ? '.tiers .SWING' : flipIntro ? 'footer .flip' :
    factorIntro ? '.tiers .FLIP' : jackpotIntro ? '.tiers .JACKPOT' : 'footer .bank';
  const potOnly = choosing && gate === 1 && !d.W;
  const teachingPosition = paired && potOnly;
  function playCard(index, button) {
    if (teachingPosition && (!decision || d.pos <= 4) && (d.plays === 0 || d.plays === 2)) {
      sound?.unlock();
      setPendingCard({index, button, id:d.hand[index]});
    } else steer(index, button);
  }
  function finishDirection() {
    const {index, button, id} = pendingCard;
    setPendingCard(null);
    if (teachingPosition && d.hand[index] === id && button.isConnected) steer(index, button);
  }
  const showFlip = !choosing && !lastAceInFlight && (gate !== 1 || (!ready && !cleared && canFlip));
  const showBank = !resolvingFlip && !swingIntro && !lesson.settling && (gate === 3 || canBank || last?.type === 'bank');
  const smallHand = slots && gate > 1 && d.startingCapacity === 4;
  const capacity = smallHand ? d.handCap : Math.max(6, d.handCap + sealed);
  const inset = slots && !lesson.goal && (paired || beforeHand) && d.hand.length
    ? 2 + d.deck.indexOf(d.hand[0]) % 2 : 0;
  // A played ace leaves a hole in the original deal. Look up legal actions
  // by current hand index even when the displayed slot is different.
  const displayedHand = fixedHand ? d.deck.slice(0, d.startingCapacity) : d.hand;
  const empty = slots ? capacity - displayedHand.length - inset : d.handCap - d.hand.length;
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
  const coach = (!decision || elapsed >= 8000) && !flight && !locked && !hint && !jackpotIntro &&
    bankLesson(run, crosses, payout, canBank, multiplier, rules);
  const crossing = !!path || (choosing && !teachingFlip && (paired ? d.plays >= 4 : d.plays > 0));
  const escape = decision && gate === 3 && canFlip && d.plays === 1 && !d.flips && !d.bankCount &&
    d.hand.length > 0 && d.hand.every(id => forecast(view, d.S, signed(id)).snap);
  const independent = decision && ((gate === 1 && d.pos > 4) || (gate === 2 && (d.plays < 2 || d.flips > 0)) || gate === 3);
  const point = !ready && (decision && independent || gate === 3 && run.opening) && elapsed >= 8000
      ? crosses[0]?.index : tier >= 3 && tip && level !== 12 ? tip.index : null;
  const swingPreview = !decision && returnSwing && choosing && d.plays === 4 && !locked && crosses.length === 1;
  const preview = swingPreview ? forecast(view,d.S,move(crosses[0])).S : path ? path.S : null;
  const delayedFlip = (!independent || elapsed >= 8000) &&
    (flipIntro || (teachingFlip && factorIntro) || (elapsed >= 3000 && (gate < 3 || (d.flips < 2 && !crosses.length))));
  const flipCue = guided && canFlip && !ready && !locked && (escape || delayedFlip);
  const jackpot = gate === 3 && last?.swung && last.type === 'flip';
  function prompt() {
    if (paired && d.T >= goal) return 'Gate opened!';
    if (lesson.goal || pause || pendingCard || resolvingFlip || lastAceInFlight) return null;
    if (lesson.settling) return 'Swing ×' + (d.W + 1);
    if (bankIntro || ((paired || teachingFlip) && ready)) return <>
      <strong className="goalReached">Goal reached!</strong>
      <span>Tap Bank to open the next gate.</span>
    </>;
    if (decision) {
      if (gate === 1 && d.pos <= 4 && d.plays < 4 && !d.flips && !last?.snap)
        return <DirectionText black={d.plays < 2} decision/>;
      if (last?.snap) return 'Snap! Your pot is lost. Try staying inside the limits.';
      if (last?.zeroBreak) return 'Exactly zero resets multipliers. Cross to the other side.';
      if (gate === 1 && choosing) return last?.swung
        ? 'Swing ×' + (d.W + 1) + ' · Can you cross back?'
        : 'Can you swing to the other side?';
      if (gate === 2 && teachingFlip) {
        if (choosing) return 'Play two cards to set up a Flip.';
        if (!d.flips) return 'Flip draws an unknown card. Try it.';
        if (factorIntro) return <> <strong className="flipHint">Same side · Flip ×{d.flipFactor}</strong><span>Draw again, steer or Bank.</span></>;
        if (last?.type === 'flip' && last.swung) return 'Flip crossed zero! Draw again, steer or Bank.';
      }
      if (escape) return <><strong className="flipHint escapeHint">Every card will snap.</strong><span>No safe moves? Try Flip.</span></>;
      if (gate === 3 && d.swingNo === 1 && !d.plays) return 'Play any black card.';
      if (gate === 3 && canBank && !ready)
        return 'Bank ' + payout + ' safely, or risk it to build more.';
    }
    if (teachingFlip) {
      if (choosing) return d.plays ? 'Play your last ace.' : 'Play either ace.';
      if (flipIntro) return <strong className="drawHint">{lessonMessages.draw}</strong>;
      if (factorIntro) return <>
        <strong className="flipHint">Same side · Flip ×2</strong>
        <span>Tap Flip to try for ×3.</span>
      </>;
    }
    if (paired && choosing) {
      if (d.plays < 4) return <DirectionText black={d.plays < 2}/>;
      if (returnSwing) return d.plays === 4
        ? 'Play the red 4 to cross zero.'
        : 'Cross back with the black 4 for ×3.';
      return 'Play either card to cross zero.';
    }
    if (jackpotIntro && (locked || elapsed < 3000)) return 'JACKPOT ×' + d.jackpotFactor;
    if (ready && gate === 2 && Math.abs(d.S) >= 9) return 'AT THE LIMIT · BANK';
    if (ready || (canBank && !cleared && d.T + payout >= goal)) return 'BANK TO WIN';
    if (last?.type === 'burn') return last.refilled.length ? 'HAND REFILLED · ×' + multiplier : 'BURNED ' + label(last.card) + ' · ×' + multiplier;
    if (last?.resetFour) return moveLabel(last.to)+' · RESET TO ×1';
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
    if (choosing) return !d.plays ? 'TAP A RED CARD' : d.S > 0 ? 'CROSS ZERO' : 'CROSS AGAIN';
    if (flipIntro) return locked ? 'HAND EMPTY' : 'FLIP TO DRAW';
    if (factorIntro) return locked ? 'FLIP ×2' : 'FLIP AGAIN FOR A CHANCE AT ×3';
    if (guided && gate === 2) return 'STAY INSIDE ' + rangeLabel(view);
    if (guided && gate === 3 && d.flips < 2 && !d.bankCount)
      return d.flips ? 'Tap Flip again. It may cross zero.' : 'Tap Flip to draw a card.';
    if (jackpotIntro && crosses.length) return 'CROSS WITH A CARD';
    if (coach) return <span className="bankLesson">
      <b>CROSS {moveLabel(coach.value)} · ×{multiplier} <i className="coachArrow" aria-label="to"/> ×{coach.factor}</b>
      {!canBank && <small>BUILD YOUR SWING</small>}
    </span>;

    if (crossing) return d.S > 0 ? '← CROSS THE CENTER' : 'CROSS THE CENTER →';
    if (guided && gate === 3) {
      if (elapsed >= 5000 && crosses.length) return 'STEER ACROSS ZERO';

      if (!canFlip) return 'PLAY YOUR HAND';
    }
    if (jackpot && !jackpotIntro) return 'JACKPOT ×' + d.jackpotFactor;
    const advice = !guided && handGuidance(d, view, legal, hand);
    if (advice) return <span className="handGuidance" key={advice}>{advice}</span>;
    if (nearEdge(view,d.S)) return '» NEAR THE LIMIT «';
    if (last?.swung && last.gain) return 'SWING +' + last.gain;
    if (last?.destination === 'discard') return 'DISCARDED';
    return d.plays ? 'STAY INSIDE ' + rangeLabel(view) : 'PLAY YOUR HAND';
  }
  const cards = d.pot.slice(-3);
  return (
    <main
      className={
        'forge board machine gate' +
        gate +
        (run.opening ? '' : ' campaign') +
        ' ' +
        (arrival || '') +
        (slots ? ' guidedSlots' : '') +
        (teachingFlip ? ' teachingFlip' : '') +
        (flipIntro ? ' flipIntro' : '') +
        (factorIntro ? ' firstFactor' : '') +
        (swingIntro ? ' firstSwing' : '') +
        (protect ? ' protect' : '') +
        (jackpotIntro ? ' firstJackpot' : '') +
        (ready ? ' ready' : '') +
        (d.T >= goal && run.opening ? ' brokenGate' : '')
      }
      ref={board} inert={burning} data-burning={burning||undefined} data-curse={view.id} data-shallow={view.id==="heavy" && Math.abs(d.S)<3 || undefined}
      data-level={level} data-bell-warning={view.flipsUntilBell===1||undefined}
      data-lesson={ghost ? 'snap' : lesson.goal && !covered ? 'goal' : reveal.id || undefined}
      data-snap-wait={ghost && inFlight || undefined}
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
      {lesson.goal && !covered && <div className="goalCaption" role="status">
        Reach <strong>{goal}</strong> points to open the gate.
      </div>}
      <div className="goal" ref={refs.gold}>
        <i style={{ width: Math.min(100, (100 * d.T) / goal) + '%' }} />
        <span>
          {(run.opening||rules.balance71||!!rules.comboLevel)&&'✦ '}<Score value={d.T} delay={335} emphasis={level === 1} gold={!run.opening&&!rules.comboLevel&&!rules.balance71} format /> / <Score value={goal} countdown format/>
        </span>
      </div>
      {!run.opening && <Loadout quote={quote} run={run} rules={rules} mirror={mirror} help={help}/>}
      <section className="instrument" ref={refs.meter}>
        <Furnace
          ghost={ghost}
          preview={ghost ? null : preview}
          swingPreview={swingPreview}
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
            SNAP · {moveLabel(last.to)}
          </strong>
        )}
      </section>
      <div
        className={potOnly ? 'math potOnly' : 'math'}
        data-shield={run.wildShieldArmed?'active':last?.shielded?'saved':undefined}
        role="group"
        aria-label={teachingPosition ? 'Position ' + sayDirection(d.S) : potOnly ? 'Pot ' + pot : 'Pot ' + pot + ', multiplier ' + multiplier + ', gross payout ' + pot * multiplier + ', bank ' + payout}
      >
        {teachingPosition ? <span className="pinPosition">
          <small>POSITION</small>
          <b key={d.S} aria-hidden="true">
            {d.S !== 0 && <svg viewBox="-20 -16 40 32" style={{order:Math.sign(d.S)}}>
              <path d={arrowPath} transform={'scale('+Math.sign(d.S)+' 1)'}/>
            </svg>}
            {Math.abs(d.S)}
          </b>
        </span> : <Score value={pot} emphasis={level === 1}>
          <small ref={run.opening && !slots ? null : refs.cards}>{run.wildShieldArmed&&<AbilityIcon kind="shield"/>}POT</small>
        </Score>}
        ×
        <Score
          value={multiplier}
          emphasis={level === 1}
          delay={multiplierDelay}
        >
          <small>MULTIPLIER</small>
        </Score>
        {rules.comboLevel?'›':'='}
        <Score value={rules.balance71?payout:rules.comboLevel?(quote.plain??0):pot * multiplier} emphasis={level === 1}
          delay={pointsDelay}>
          <small>{rules.balance71||slots?'POINTS':rules.comboLevel?<><Coin/> GOLD</>:'PAYOUT'}</small>
        </Score>
      </div>
      <div className="tiers" data-equation={equation && true}
        role={equation ? 'group' : undefined} aria-label={equation}>
        {teachingPosition && last?.type === 'steer' &&
          <div className="moveResult" key={last.card} role="status">
            <b ref={refs.cards} data-red={signed(last.card)>0 || undefined}>{label(last.card)}</b>
            {last.destination === 'pot' ? ' starts your pot.' : ' moves the pin only.'}
          </div>}
        {factors.map(([title, n, help], i) => (
          <React.Fragment key={title}>
            {equation && i > 0 && <i aria-hidden="true">×</i>}
            <button
              key={title + n}
              className={title + (n > 1 ? ' gained' : '')}
              onClick={(e) => {
                e.stopPropagation();
                setDetail(detail === help ? '' : help);
              }}
            >
              {title} <span>{equation ? null : '×'}{n}</span>
            </button>
          </React.Fragment>
        ))}
        {detail && !reveal.id && <aside role="status">{detail}</aside>}
      </div>
      <section className="tray" ref={refs.pot}>
        {ghost && <SnapRoute example={ghost}/>}
        {!slots && <div className="pile" ref={run.opening ? refs.cards : null}>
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
          {!choosing && !cards.length && (gate === 1 || beforeHand) && (
            <div className="backs" aria-label="Face-down deck" />
          )}
        </div>}
        <div className={'prompt' + (jackpot ? ' bigHit' : '')} role="status">
          {cleared ? <GateChoice run={run} finish={finishGate} /> : prompt()}
        </div>
        <div className="stack" ref={refs.discard}>
          {(!slots || (gate > 1 && !choosing && !teachingFlip)) && <>DECK {d.deck.length - d.pos}</>}
        </div>
      </section>
      {(slots || gate > 1) && (
        <section className="holding" data-dealing={dealing || undefined}>
          <div>
            {run.opening ? (!lesson.goal && (teachingFlip && !d.hand.length
              ? 'DECK · ' + (d.deck.length - d.pos) : 'YOUR HAND')) : (
              <>
                {d.crownBonus > 0 && <span className="bankCrown" style={{'--charge':d.crownBonus+'%'}}>CROWN +{d.crownBonus}%</span>}
              </>
            )}
          </div>
          <div className="fan" data-small-hand={smallHand || undefined} style={{"--capacity":capacity}} ref={refs.hand}>
            {Array.from({length:inset},(_,i)=><span className="emptySocket" key={'left'+i} aria-hidden="true"/>)}
            {!lesson.goal && displayedHand.map((id, slot) => {
              const index = fixedHand ? d.hand.indexOf(id) : slot;
              if (index < 0) return <span className="emptySocket" key={'played'+id} aria-hidden="true"/>;
              const o = hand[index];
              const {mirror, value, enabled} = o;
              const mark = o.resetsFour ? 'four' : view.id==='crown' && royalRank(id)==='K' ? 'crown' :
                view.zero && o.S===0 ? 'abyss' :
                view.id==='scar' && index>=d.handCap-(2-view.scars) ? 'scar' : null;

              const kind = o.snap
                  ? 'unsafe'
                  : enabled && !o.resetsFour && o.earnsSwing && (gate === 3 || idle) && (!independent || elapsed >= 8000)
                    ? 'good'
                    : '';
              return (
                <PlayingCard
                  key={id}
                  fracture={ghost && o.danger}
                  mark={mark} cue={point === index || (!independent && choosing && !locked && enabled &&
                    (fixedHand ? index === legal[0]?.index :
                      index === 0 && (!d.plays || (returnSwing && crossing) || elapsed >= 5000)))}
                  id={id}
                  kind={kind + (ghost?.index === index ? ' snapExample' : '') + ((tip || coach)?.index === index ? ' recovery' : '') + (royalRank(id) ? ' royal' : '')}
                  hidden={summoning === id}
                  data-hand-card={id}
                  data-return={(d.chain?.queen&&!d.chain.returned||
                    (run.relicIds.includes('executioners_rhythm')&&d.relicState?.crosses===2&&!d.relicState.rhythmUsed))
                    &&o.earnsSwing&&!o.snap||undefined}
                  aria-label={
                    (mirror ? 'Queen, 12 left or right' : label(id) + ', ' + sayDirection(value)) +
                    (o.snap ? ' SNAP' : o.resetsFour ? ' resets multipliers' : o.earnsSwing ? ' crossing' : mark==='abyss' ? ' zero' : '')
                  }
                  disabled={!enabled || locked || (atRisk && lessonPending && o.danger)}
                  onClick={(e) => playCard(index, e.currentTarget)}
                />
              );
            })}
            {Array.from({length:lesson.goal ? capacity : empty},(_,i)=>
              <span className="emptySocket" key={'empty'+i} aria-hidden="true"></span>)}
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
        <footer className={gate === 1 || ((beforeHand || teachingFlip) && !showBank) ? 'solo' : ''}>
          {showFlip && <button
            className="metal flip"
            aria-label={flipsLeft == null ? "FLIP" : "Flip, " + flipsLeft + " remaining"}
            ref={refs.flip}
            disabled={!canFlip || locked}
            onClick={flip}
          >
            <b>FLIP</b><span className="openingCount">{flipsLeft != null ? flipsLeft+' LEFT' : fixedHand ? 'DECK '+(d.deck.length-d.pos) : 'DRAW'}</span>
            {flipCue && <Finger />}
          </button>}
          {showBank && (
            <button
              className="metal bank"
              ref={refs.bank}
              disabled={!canBank || locked}
              onClick={() => {
                if (bankIntro) lesson.advance();
                bank();
              }}
            >
              <b>BANK{coach && multiplier > 1 && <span className="bankReset"> <i className="coachArrow" aria-hidden="true"/> ×1</span>}</b>
              <span>
                {slots ? '✦ ' : <Coin />}+{payout}
              </span>
              {gate === 3 && d.handCap > 2 && <small>−1 HAND SLOT</small>}
              {ready && !locked && (!bankIntro || arrival === 'done') && <Finger />}
            </button>
          )}
        </footer>
      )}
      {arrival === 'land' && <Weld target={abilityLesson ? null : impactTarget} ability={!!abilityLesson} />}
      {ghost && <SnapLesson example={ghost} view={view} advance={onSnapLearned} inFlight={inFlight}/>}
      {pendingCard && <DirectionCue black={signed(pendingCard.id) < 0} play={finishDirection} decision={decision}/>}
      {showingProduct ? <JackpotLesson lesson={lesson} factors={factors} equation={equation}
        multiplier={multiplier} pot={pot} payout={payout} decision={decision} /> :
      (abilityLesson?.id || pause) && <LessonPause key={reveal.id} {...reveal} message={decision && swingIntro ? 'You crossed zero! Swing multiplies your pot. Cross back to grow it again.' : undefined}>
        {paired && swingIntro && <span className="potBreakdown">
          {d.pot.map(id => label(id)).join(' + ')} = {pot} in the pot
        </span>}
      </LessonPause>}
      {children}
    </main>
  );
}
