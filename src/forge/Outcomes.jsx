import React, { useRef } from 'react';
import { LAST_FLAME_RELICS } from '../external/overswingJourneyContent.js';
import { journeyEarnedGold, journeyRunScore } from '../external/overswingJourney.js';
import { heroFor } from '../external/overswingEncounters.js';
import GoldAmount from '../external/GoldCoin.jsx';
import { victoryLine } from '../premium/story.js';
import GameIcon from './GameIcon.jsx';
import { resultFacts } from './results.js';

export function OutcomeArt({ scene, ignite = false, wave = 1, extinguish = true, children }) {
  const depth = Math.min(1, (wave - 1) / 8);
  return (
    <div
      className="outcomeArt"
      data-scene={scene}
      data-ignite={ignite || undefined}
      style={{ '--depth': depth }}
      aria-hidden="true"
    >
      <div className="painting">
        {scene === 'broken' && extinguish && (
          <svg className="lastSpark" viewBox="0 0 48 72">
            <path
              fill="#ff6200"
              d="M22 71C1 67 0 50 10 34Q8 46 16 47C7 27 35 24 28 0C49 23 23 32 34 43Q41 37 39 29C55 54 41 71 22 71Z"
            />
            <path
              fill="#ffca32"
              d="M22 71Q4 64 11 48L18 54C15 37 31 36 31 22C35 41 23 43 33 54L39 46Q44 68 22 71Z"
            />
            <path fill="#fffbd1" d="M23 72Q11 67 23 48Q22 56 31 60Q33 70 23 72Z" />
          </svg>
        )}
      </div>
      {ignite && <div className="painting rekindle" />}
      {scene === 'abyss' && <div className="vortex" />}
      <div className="motes">
        {Array.from({ length: scene === 'abyss' ? 24 + Math.round(depth * 16) : 26 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 37) % 99) + '%',
              animationDelay: -i * 0.73 + 's',
              animationDuration: 2.7 + (i % 7) * 0.52 + 's',
              '--drift': (i % 2 ? 1 : -1) * (4 + (i % 13)) + 'cqw',
            }}
          />
        ))}
      </div>
      {children}
    </div>
  );
}

export function Honors({ run }) {
  const { tier, margin, clean, cleared } = resultFacts(run);
  if (!tier) return null;
  return (
    <div className="honors" data-tier={tier}>
      <div className="medals" aria-label={tier + ' of 3 flames'}>
        {[1, 2, 3].map((i) => (
          <i
            key={i}
            data-lit={i <= tier || undefined}
            style={{ '--delay': i * 0.13 + 0.74 + 's' }}
          />
        ))}
      </div>
      <span>
        {margin ? '+' + margin.toLocaleString('en-US') + ' ABOVE TARGET' : 'TARGET MET'}
        {clean === cleared && run.retryGoldSpent === 0 ? ' · NO SNAPS' : ''}
      </span>
    </div>
  );
}

export function RunDetails({ run, compact = false }) {
  const box = useRef(null);
  const { moment, clean, fees, cleared, tier } = resultFacts(run);
  const hero = heroFor(run.heroId);
  return (
    <>
      <button
        type="button"
        className="runDetails"
        aria-haspopup="dialog"
        aria-label={compact ? 'Run summary · Level ' + run.levelNumber : undefined}
        onClick={() => {
          box.current.showModal();
          box.current.scrollTop = 0;
        }}
      >
        {compact ? (
          <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M8 24V7a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v3h-6M25 4a3 3 0 0 0-3 3v18a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-2h12v2a3 3 0 0 0 3 3M11 10h8m-8 4h8m-8 4h5"/>
          </svg>
        ) : 'RUN SUMMARY'}
      </button>
      <dialog
        className="runSheet"
        ref={box}
        aria-label="Run summary"
        onClick={(e) => {
          if (e.target === box.current) box.current.close();
        }}
      >
        <article tabIndex={-1}>
          <small>
            {run.mode === 'endless'
              ? 'WAVE ' + run.wave
              : run.mode === 'daily'
                ? 'DAILY TRIAL'
                : 'LEVEL ' + run.levelNumber}
          </small>
          <h2>RUN SUMMARY</h2>
          {compact && <>
            <p>{victoryLine(run.levelNumber)}</p>
            <small>{journeyEarnedGold(run).toLocaleString('en-US')} GOLD EARNED</small>
          </>}
          {moment && <p>{moment}</p>}
          {run.completedEncounters.map((row, i) => (
            <div key={row.id} className="gateLine" data-pass={row.passed}>
              <span>GATE {i + 1}</span>
              <b>{row.passed ? 'CLEARED' : 'MISSED'}</b>
              <span>
                {row.finalScore.toLocaleString('en-US')} / {row.target.toLocaleString('en-US')}
              </span>
            </div>
          ))}
          {!!clean && (
            <p>
              {clean} {clean === 1 ? 'gate' : 'gates'} cleared without a SNAP.
            </p>
          )}
          {tier > 0 && run.phase === 'won' && run.mode !== 'daily' && run.mode !== 'endless' && (
            <p>One flame for victory. Beat the combined target by 25% for two or 50% for three.</p>
          )}
          {!run.opening && (
            <section className="buildSummary">
              <small>
                {hero.name}
                {run.equippedRoyals?.length ? ' · ' + run.equippedRoyals.join(' · ') : ''}
              </small>
              {run.relicIds.map((id) => (
                <div key={id}>
                  <GameIcon kind={id} />
                  {LAST_FLAME_RELICS[id].title}
                </div>
              ))}
            </section>
          )}
          {(fees > 0 || run.goldSpent > 0) && (
            <p>
              Spent {run.goldSpent.toLocaleString('en-US')} · Summon fees{' '}
              {fees.toLocaleString('en-US')}
            </p>
          )}
          <div className="netLine">
            {run.mode === 'endless' ? 'TOTAL SCORE' : 'NET GOLD'}{' '}
            <GoldAmount value={journeyRunScore(run)} />
          </div>
          <button type="button" className="hallAction" onClick={() => box.current.close()}>
            RETURN
          </button>
        </article>
      </dialog>
    </>
  );
}
