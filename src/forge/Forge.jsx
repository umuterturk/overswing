import GameIcon from './GameIcon.jsx';
import {GateChoice} from './GateChoice.jsx';
import {GateTrack} from './Gates.jsx';
import {bossPenalty} from '../external/overswingCampaign.js';
import { EnemyPortrait } from '../external/OverswingEnemy.jsx';
import atlas from './atlas.webp';
import { opponentForLevel } from '../external/overswingEnemies.js';
import { royalRank } from '../external/overswingRoyals.js';
import { LAST_FLAME_RELICS } from '../external/overswingJourneyContent.js';
import AbilityIcon from '../external/OverswingAbilityIcon.jsx';
import React, { useState } from 'react';
import Sound from '../external/OverswingSoundControls.jsx';
import { label, signed, suit, applySwing, overswingMultiplier } from '../external/engines.js';
import './forge.css';
import { Finger, Weld, useArrival, useHint, useDeal } from './Effects.jsx';
import './effects.css';
import { Score } from './Scoring.jsx';
import { steeringStep } from './lesson.js';

import './lesson.css';

const sign = (n) => (n > 0 ? '+' + n : String(n).replace('-', '−'));
function Sparks() {
  return (
    <div className="embers" aria-hidden="true">
      {Array.from({ length: 17 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 41) % 99) + '%',
            animationDelay: -i * 0.71 + 's',
            animationDuration: 3 + (i % 4) + 's',
          }}
        />
      ))}
    </div>
  );
}

export function ForgeHome({ sound, onPlay }) {
  return (
    <main className="forge cover" aria-label="Overswing — The Last Flame">
      <div
        className="portrait"
        role="img"
        aria-label="The Ash Butcher. No one leaves the furnace whole."
      />
      <div className="hot" aria-hidden="true" />
      <div className="butcher" aria-hidden="true" />
      <div className="pendant" aria-hidden="true">
        <b />
        {Array.from({ length: 9 }, (_, i) => (
          <i key={i} style={{ '--delay': -i * 0.11 + 's', '--dx': ((i * 29) % 13) - 6 + 'cqw' }} />
        ))}
      </div>
      <Sparks />
      <Sound sound={sound} />
      <button type="button" className="play" aria-label="Play" onClick={onPlay} />
    </main>
  );
}

export function GateResult({ run, sound, onContinue }) {
  const lost = run.phase === 'retry_offer';
  return (
    <main className="forge result">
      <Sparks />
      <Sound sound={sound} />
      <div>THE ASH BUTCHER</div>
      <strong>
        GATE {run.encounterIndex + 1} {lost ? 'FAILED' : 'CLEARED'}
      </strong>
      <span>
        <Coin /> {run.encounter.engineState.deal.T} / {run.encounter.effectiveTarget}
      </span>
      <small>
        {lost
          ? 'Cross zero to build your multiplier'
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

function arc(from, to) {
  const point = (a) =>
    [470 + 281 * Math.sin((a * Math.PI) / 180), 550 - 281 * Math.cos((a * Math.PI) / 180)].join(' ');
  return 'M' + point(from) + ' A281 281 0 0 ' + (from < to ? 1 : 0) + ' ' + point(to);
}
export function Furnace({ position, limit = 10, guide = false, preview, reaction, level }) {
  const angle = (85 * position) / limit;
  const danger = Math.abs(position) >= limit - 2;
  return (
    <div
      className={'furnace' + (danger ? ' danger' : '')}
      role="img"
      aria-label={'Pendulum ' + sign(position) + ' of ±' + limit}
    >
      <Sparks />
      {reaction && (
        <div key={position} className={'watcher ' + reaction} aria-hidden="true">
          <EnemyPortrait level={level} alt="" />
        </div>
      )}
      <svg viewBox="0 0 941 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="spark">
            <stop stopColor="#fff" />
            <stop offset=".23" stopColor="#fff58b" />
            <stop offset=".5" stopColor="#ff9400" />
            <stop offset="1" stopColor="#ff3000" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="face">
            <stop stopColor="#201f2d" />
            <stop offset=".499" stopColor="#110e19" />
            <stop offset=".5" stopColor="#300815" />
            <stop offset="1" stopColor="#730713" />
          </linearGradient>
        </defs>
        <path d="M63 550 A407 407 0 0 1 877 550Z" fill="url(#face)" />
        <defs>
          <clipPath id="patina">
            <path d="M63 550 A407 407 0 0 1 877 550Z" />
          </clipPath>
        </defs>
        <g clipPath="url(#patina)" opacity=".55">
          <svg
            x="63"
            y="143"
            width="407"
            height="407"
            viewBox="100 186 65 74"
            preserveAspectRatio="none"
          >
            <image href={atlas} width="370" height="657" />
          </svg>
          <svg
            x="470"
            y="143"
            width="407"
            height="407"
            viewBox="201 181 49 70"
            preserveAspectRatio="none"
          >
            <image href={atlas} width="370" height="657" />
          </svg>
        </g>
        {[-1, 1].map((n) => (
          <path
            key={n}
            d="M470 550 L64 550 A406 406 0 0 1 85 422Z"
            fill="#fa1a17"
            opacity=".27"
            transform={'translate(470 0) scale(' + n + ' 1) translate(-470 0)'}
          />
        ))}
        <path
          d="M470 158V550"
          className={guide ? 'lessonCenter' : ''}
          stroke={guide ? '#ffcc46' : '#873625'}
          strokeWidth={guide ? 6 : 3}
          strokeDasharray={guide ? '20 13' : 'none'}
        />
        {Array.from({ length: limit * 2 + 1 }, (_, i) => {
          const n = i - limit,
            a = (n * 85) / limit;
          return (
            <g
              key={n}
              transform={'rotate(' + a + ' 470 550)'}
              fill={Math.abs(n) >= limit - 1 ? '#ff9560' : '#ffedc6'}
            >
              <path d="M466 146h8v20h-8z" />
              {n < limit && <path d="M493 147h4v9h-4z M513 149h4v9h-4z" opacity=".5" />}
              {
                <text
                  x="470"
                  y="207"
                  textAnchor="middle"
                  transform={'rotate(' + -a + ' 470 193)'}
                  fontSize="42"
                >
                  {sign(n)}
                </text>
              }
            </g>
          );
        })}
        {preview != null && (
          <path
            className="route"
            d={arc(angle, (85 * preview) / limit)}
            stroke="#ffdb5c"
            strokeWidth="7"
            strokeDasharray="13 12"
            fill="none"
          />
        )}
        <g className="needle" style={{ transform: 'rotate(' + angle + 'deg)' }}>
          {Array.from({ length: 14 }, (_, i) => (
            <g key={i}>
              <rect
                x={i % 2 ? 464 : 459}
                y={266 + i * 20}
                width={i % 2 ? 12 : 22}
                height="29"
                rx="6"
                fill="#3f160c"
                stroke="#b35216"
                strokeWidth="5"
              />
              <path
                d={'M' + (i % 2 ? 466 : 461) + ' ' + (287 + i * 20) + 'v-16h9'}
                stroke="#ffdf79"
                strokeWidth="5"
                fill="none"
              />
            </g>
          ))}
          <g className="fireball">
            <circle cx="470" cy="263" r="58" fill="url(#spark)" />
            <circle cx="470" cy="263" r="23" stroke="#ffbd32" strokeWidth="5" fill="#fff79c" />
            <path
              d="M448 271L432 249L451 259L462 218L479 258L501 234L490 273Z"
              fill="#ffdf64"
              className="lick"
            />
            <circle cx="470" cy="263" r="13" fill="#fff" />
          </g>
          <g transform={'rotate(' + -angle + ' 470 338)'}>
            <rect
              x="436"
              y="316"
              width="68"
              height="44"
              fill="#320d0b"
              stroke="#ffb334"
              strokeWidth="4"
            />
            <text x="470" y="352" textAnchor="middle" fontSize="43" fill="#fff2bf">
              {sign(position)}
            </text>
          </g>
        </g>
      </svg>
      <div className="pivot" />
    </div>
  );
}

function PlayingCard({ id, mini = false, cue, style, hidden, kind = '', ...props }) {
  const queen = royalRank(id) === 'Q';
  const face = queen ? 'Q' : label(id),
    value = signed(id);
  const Tag = mini ? 'span' : 'button';
  return (
    <Tag
      {...props}
      style={style}
      className={'paper ' + kind + (!queen && suit(id) < 2 ? ' red' : '') + (hidden ? ' flying' : '')}
    >
      <span className="cardCorner">{face}</span>
      <b>{mini ? face.slice(-1) : queen ? '±12' : sign(value)}</b>
      <span className="cardCorner lower">{face}</span>
      {cue && <Finger />}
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
  flight,
  legal,
  idle,
  children,
  impact,

  campaignControls,
  rules,
  carry,
  help,
  summoning,
}) {
  const [detail, setDetail] = useState('');
  const gate = run.opening ? run.encounterIndex + 1 : 3,
    limit = rules.snapLimit || 10,
    level = run.levelNumber || 1,
    relic = run.relicIds[0],
    opponent = opponentForLevel(level),
    { engineState: s, effectiveTarget: goal } = run.encounter;
  const { deal: d, lastAction: last } = s;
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
  const arrival = useArrival((gate === 1 && ready) || swingIntro, sound);
  const locked = arrival === 'zoom' || arrival === 'land';
  const tier = run.encounter.recoveryTier || 0;
  const elapsed = useHint([d.pos, d.hand.join(','), d.T, run.wildUsedIds].join('/'), !!(run.opening || tier));
  const move = a => a.direction ? 12 * a.direction : signed(d.hand[a.index]);
  const crosses = legal.filter(
    a => a.type === 'steer' && applySwing(d.S, d.W, move(a), limit).swung,
  );
  const hint = tier && !flight && run.phase === 'playing' && d.T < goal &&
    elapsed >= (tier === 4 ? 2000 : 3000);
  const protect = hint && canBank && (d.T + payout >= goal || payout >= 740 ||
    (!crosses.length && Math.abs(d.S) >= 7 && payout >= 140));
  const tip = hint && !protect && !run.wildShieldArmed && crosses.slice().sort(
    (a,b) => Math.abs(d.S + move(b)) - Math.abs(d.S + move(a))
  )[0];
  const path = tip && tier >= 2 && applySwing(d.S, d.W, move(tip), limit);
  const lesson = guided && gate === 2 && !ready && crosses.length > 0 && d.flips >= 2;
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
    if (run.wildShieldArmed) return 'SHIELD ACTIVE';
    if (last?.shielded) return 'POT SAVED · ×' + multiplier;
    if (protect) return 'BANK +' + payout;
    if (path) return 'CROSS → ×' + overswingMultiplier({...d, W:path.W + (rules.steerCrossSwingBonus || 0)});
    if (tip) return 'CROSS ZERO';
    if (last?.modifiersApplied?.includes('vault_seal')) return 'HAND SLOT SAVED';
    if (last?.modifiersApplied?.includes('swing_coil')) return 'COIL · +1 SWING';
    if (last?.modifiersApplied?.includes('steady_hand')) return 'SWING SAVED';
    if (level === 6 && run.encounterIndex === 0 && run.equippedRoyals.includes('J')) {
      if (last?.scouted != null) return 'NEXT FLIP REVEALED';
      if (last?.type === 'summon' && royalRank(last.card) === 'J') return 'JACK · PLAY SAFELY';
      if (legal.some(a => a.type === 'summon') && !last?.snap && royalRank(d.royalQueue[0]) === 'J') return 'SUMMON THE SCOUT';
      if (!d.summonedRoyals?.length && d.hand.length === d.handCap && !last?.snap)
        return 'FREE A SLOT TO SUMMON';
    }
    if (ready) return 'BANK TO WIN';
    if (last?.snap) return 'SNAP · POT LOST';
    if (last?.zeroBreak) return 'ZERO · MULTIPLIERS RESET';
    if (last?.type === 'bank') return '+' + last.points + ' BANKED';
    if (gate === 1) return !d.plays ? 'TAP FLIP' : d.S === 9 ? 'DON’T PASS +10' : 'STAY INSIDE ±10';
    if (guided && gate === 2 && d.flips < 2) return 'TAP FLIP';
    if (dealing) return 'YOUR HAND';
    if (swingIntro && locked) return 'CROSSING BUILDS SWING';
    if (lesson && !first && elapsed < 3000) return 'CROSS AGAIN';
    if (crossing) return d.S > 0 ? '← CROSS THE CENTER' : 'CROSS THE CENTER →';
    if (guided && gate === 3) {
      if (elapsed >= 5000 && crosses.length) return 'STEER ACROSS ZERO';
      if (!d.flips && !d.plays) return 'FLIP ACROSS ZERO';
      if (!canFlip) return 'PLAY YOUR HAND';
    }
    if (jackpot) return 'JACKPOT ×' + d.jackpotFactor;
    if (Math.abs(d.S) >= limit - 2) return '» NEAR THE LIMIT «';
    if (last?.swung) return 'SWING +' + last.gain;
    if (last?.destination === 'discard') return 'DISCARDED';
    return d.plays ? 'STAY INSIDE ±' + limit : 'FLIP TO START';
  }
  const cards = d.pot.slice(-3);
  return (
    <main
      className={
        'forge board gate' +
        gate +
        (run.opening ? '' : ' campaign') +
        ' ' +
        arrival +
        (beforeHand ? ' beforeHand' : '') +
        (dealing ? ' dealing' : '') +
        (swingIntro ? ' firstSwing' : '') +
        (protect ? ' protect' : '') +
        (lesson ? ' lesson' : '') +
        (ready ? ' ready' : '') +
        (d.T >= goal && run.opening ? ' brokenGate' : '')
      }
      onClick={() => setDetail('')}
    >
      <header>
        <button aria-label="Exit level" onClick={onBack}>
          <span className="leaveLabel">EXIT</span>
        </button>
        <div className="nameplate">
          {opponent.name}
          <GateTrack level={level} gate={run.encounterIndex+1} />
        </div>
        <Sound sound={sound} />
      </header>
      <div className="goal" ref={refs.gold}>
        <i style={{ width: Math.min(100, (100 * d.T) / goal) + '%' }} />
        <span>
          <Score value={d.T} delay={335} emphasis={level === 1} gold /> / {goal}
        </span>
      </div>
      {!run.opening && (
        <div className="conditions">
          <span>
            LIMIT ±{limit}
          </span>
          {rules.bankTax > 0 && <span>TAX {rules.bankTax}%</span>}
          {!cleared && run.encounterIndex === 2 && <span>SNAP +{bossPenalty(level)}</span>}
          {relic && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setDetail(detail ? '' : LAST_FLAME_RELICS[relic].description);
              }}
            >
              <GameIcon kind={relic}/> {run.encounter.relicUses[relic] ? 'USED' : 'RELIC'}
            </button>
          )}
          <button onClick={help} aria-label="How to play">
            HELP
          </button>
        </div>
      )}
      <section className="instrument" ref={refs.meter}>
        <Furnace
          preview={preview}
          level={level}
          reaction={last?.snap && !last.shielded ? 'rage' : last?.swung ? 'hurt' : 'idle'}
          position={d.S}
          guide={crossing}
          limit={limit}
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
        aria-label={'Pot ' + pot + ', multiplier ' + multiplier + ', payout ' + payout}
      >
        <Score value={pot} emphasis={level === 1}>
          <small>{run.wildShieldArmed&&<AbilityIcon kind="shield"/>}POT</small>
        </Score>
        ×
        <Score
          value={multiplier}
          emphasis={level === 1}
          delay={swingIntro ? 720 : level === 1 ? 110 : 50}
        >
          <small>MULTIPLIER</small>
        </Score>
        {payout === pot * multiplier ? '=' : '→'}
        <Score value={payout} emphasis={level === 1} delay={swingIntro ? 845 : level === 1 ? 220 : 100}>
          <small>PAYOUT</small>
          <Coin />
        </Score>
      </div>
      <div className="tiers">
        {factors.map(
          ([title, n, help], i) =>
            (i === 1 ||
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
        <div className="pile" ref={refs.cards}>
          {gate > 1 && !beforeHand && 'POT'}
          {cards.map((id, i) => (
            <PlayingCard
              key={id}
              mini
              id={id}
              data-pot-card={id}
              hidden={flight?.destination === 'pot' && flight.card === id}
              style={{ '--angle': (i - (cards.length - 1) / 2) * 11 + 'deg' }}
            />
          ))}
          {!cards.length && (gate === 1 || beforeHand) && (
            <div className="backs" aria-label="Face-down deck" />
          )}
        </div>
        <div className={'prompt' + (jackpot ? ' bigHit' : '')} role="status">
          {cleared ? <GateChoice run={run} finish={finishGate} /> : prompt()}
        </div>
        <div className="stack" ref={run.opening ? refs.discard : null}>
          DECK
          <br />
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
                HAND {d.hand.length}/{d.handCap} {d.crownBonus > 0 && ' · CROWN +' + d.crownBonus + '%'}
              </>
            )}
          </div>
          <div className="fan" ref={refs.hand}>
            {d.hand.map((id, index) => {
              const mirror = royalRank(id) === 'Q';
              const value = mirror ? (d.S > 0 ? -12 : 12) : signed(id);
              const o = applySwing(d.S, d.W, value, limit);

              const kind = o.snap
                  ? 'unsafe'
                  : o.swung && (gate === 3 || (lesson ? first || elapsed >= 5000 : idle))
                    ? 'good'
                    : '';
              const enabled = legal.some((a) =>
                a.type === 'steer' && a.index === index,
              );
              return (
                <PlayingCard
                  key={id}
                  cue={point === index}
                  style={dealing ? { '--card-index': index } : undefined}
                  id={id}
                  kind={kind + (tip && tip.index === index ? ' recovery' : '') + (royalRank(id) ? ' royal' : '')}
                  hidden={summoning === id}
                  data-hand-card={id}
                  aria-label={
                    label(id) +
                    ' ' +
                    (mirror ? '±12' : sign(signed(id))) +
                    (o.snap ? ' SNAP' : o.swung ? ' crossing' : '')
                  }
                  disabled={!enabled || dealing || locked}
                  onClick={(e) => steer(index, e.currentTarget)}
                />
              );
            })}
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
          <button
            className="metal flip"
            aria-label={flipsLeft == null ? "FLIP" : "Flip, " + flipsLeft + " remaining"}
            ref={refs.flip}
            disabled={!canFlip}
            onClick={flip}
          >
            {flipsLeft != null && <>FLIP <span className="flipCount">{flipsLeft}</span></>}
            {flipCue && <Finger />}
          </button>
          {(gate !== 1 || canBank || last?.type === 'bank') && (
            <button
              className="metal bank"
              ref={refs.bank}
              disabled={!canBank || locked}
              onClick={bank}
            >
              BANK
              <span>
                <Coin />+{payout}
              </span>
              {gate === 3 && d.handCap > 2 && <small>−1 HAND SLOT</small>}
              {ready && !locked && <Finger />}
            </button>
          )}
        </footer>
      )}
      {arrival === 'land' && <Weld swing={swingIntro} />}
      {children}
    </main>
  );
}
