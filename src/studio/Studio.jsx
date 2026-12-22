import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { catalog, victories } from './catalog.js';
import { simulate, sceneFixture } from './simulator.js';
import { opponentForLevel } from '../external/overswingEnemies.js';
import { LAST_FLAME } from '../external/overswingJourneyContent.js';
import { Emblem, Cinematic } from './Cinematic.jsx';
import './studio.css';

function Meter() {
  const ref = useRef(null);
  useEffect(() => {
    let id,
      last = performance.now(),
      since = last,
      drops = 0,
      total = 0;
    function tick(t) {
      const delta = t - last;
      last = t;
      total++;
      if (delta > 25 && delta < 500) drops += Math.round(delta / 16.67) - 1;
      if (t - since > 500) {
        const images = new Map(
          [...document.images].map((i) => [i.src, i.naturalWidth * i.naturalHeight * 4]),
        );
        const bytes = [...images.values()].reduce((a, b) => a + b, 0);
        const scene = document.querySelector('[data-cinema]');
        ref.current.textContent =
          Math.round((total * 1000) / (t - since)) +
          ' fps · ' +
          ((t - since) / total).toFixed(1) +
          ' ms · ~' +
          drops +
          ' drops @60\n' +
          innerWidth +
          '×' +
          innerHeight +
          ' @' +
          devicePixelRatio +
          ' · ' +
          document.getAnimations().length +
          ' animations\n' +
          images.size +
          ' img · ~' +
          (bytes / 1048576).toFixed(1) +
          ' MiB RGBA' +
          (scene
            ? '\n' +
              scene.dataset.cinema +
              ' · ' +
              scene.dataset.frame +
              's · ' +
              scene.dataset.sparks +
              ' sparks'
            : '');
        total = 0;
        since = t;
      }
      id = requestAnimationFrame(tick);
    }
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);
  return <pre className="devMeter" ref={ref} />;
}
const toggle = (arr, id) => (arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]);
export default function Studio({ debug, sound, reset, frontier, progress, setProgress }) {
  const [open, show] = useState(debug.mode !== '1'),
    [tab, select] = useState(debug.mode === 'progression' ? 'progression' : 'animations');
  const [scene, preview] = useState(debug.play),
    [stats, meter] = useState(false);
  const [level, setLevel] = useState(frontier),
    [gate, setGate] = useState(1),
    [heroId, hero] = useState('warden');
  const [gold, money] = useState(''),
    [relics, pick] = useState([]),
    [royals, equip] = useState([]);
  const [flag, choose] = useState('oracle');
  const start = (mode, n = level, g = gate) => {
    const fixture = simulate(
      {
        level: n,
        gate: g,
        heroId,
        gold: gold === '' ? undefined : Math.max(0, Math.min(999999999, Math.trunc(+gold) || 0)),
        relics,
        royals,
      },
      mode,
    );
    reset(fixture, mode);
  };
  const scenes = Object.values(catalog);
  useEffect(() => {
    if (!open) setLevel(frontier);
  }, [frontier]);
  return createPortal(
    <>
      {stats && <Meter />}
      {scene ? (
        <Cinematic
          id={scene}
          sound={sound}
          inspect
          done={() => {
            show(true);
            preview(null);
          }}
        />
      ) : !open ? (
        <button className="devToggle" onClick={() => show(true)}>
          DEV
        </button>
      ) : (
        <section className="devPanel" onPointerDown={sound.unlock}>
          <header>
            <b>Developer Studio</b>
            <button onClick={() => meter(!stats)} aria-pressed={stats}>
              FPS
            </button>
            <button onClick={() => show(false)}>Close</button>
          </header>
          <small>Temporary save · changes disappear on reload</small>
          <div>
            {['animations', 'progression'].map((id) => (
              <button key={id} aria-pressed={tab === id} onClick={() => select(id)}>
                {id}
              </button>
            ))}
          </div>
          {tab === 'animations' ? (
            <>
              <h3>Live gameplay</h3>
              {[1, 2, 3].map((i) => (
                <button key={i} onClick={() => start('gate', Math.max(2, level), i)}>
                  Gate {i}
                </button>
              ))}
              {['won', 'lost', 'bank', 'snap', 'map'].map((m) => (
                <button key={m} onClick={() => start(m, Math.max(2, level))}>
                  {
                    { won: 'Victory', lost: 'Defeat', bank: 'Bank', snap: 'Over-swing', map: 'Ambient' }[
                      m
                    ]
                  }
                </button>
              ))}
              <p>Tap art to inspect. Live starts the campaign at the relevant milestone.</p>
              {[...new Set(scenes.map((s) => s.group))].map((group) => (
                <section key={group}>
                  <h3>{group}</h3>
                  {scenes
                    .filter((s) => s.group === group)
                    .map((s) => {
                      const cleared = Object.keys(victories).find((k) => victories[k] === s.id);
                      return (
                        <div className="devRow" key={s.id}>
                          <button data-preview={s.id} onClick={() => preview(s.id)}>
                            <Emblem scene={s} />
                            <span>
                              {s.title}
                              <small>
                                {s.seconds}s · {s.id} ·{' '}
                                {progress.seenScenes?.includes(s.id) ? 'seen' : 'ready'}
                              </small>
                            </span>
                          </button>
                          <button
                            onClick={() =>
                              cleared ? start('won', +cleared) : reset(sceneFixture(s), 'live')
                            }
                          >
                            Live
                          </button>
                        </div>
                      );
                    })}
                </section>
              ))}
            </>
          ) : (
            <>
              <h3>Campaign</h3>
              <select
                aria-label="Level and opponent"
                value={level}
                onChange={(e) => setLevel(+e.target.value)}
              >
                {Array.from({ length: 30 }, (_, i) => (
                  <option key={i} value={i + 1}>
                    Lv {i + 1} · {opponentForLevel(i + 1).name}
                  </option>
                ))}
              </select>
              <select aria-label="Gate" value={gate} onChange={(e) => setGate(+e.target.value)}>
                {[1, 2, 3].map((n) => (
                  <option key={n} value={n}>
                    Gate {n}
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder="Gold · auto"
                value={gold}
                onChange={(e) => money(e.target.value)}
              />
              <div>
                {['map', 'start', 'gate', 'won', 'lost', 'all'].map((m) => (
                  <button key={m} onClick={() => start(m)}>
                    {
                      {
                        map: 'Map',
                        start: 'Start level',
                        gate: 'Enter gate',
                        won: 'Win level',
                        lost: 'Lose gate',
                        all: 'Unlock all',
                      }[m]
                    }
                  </button>
                ))}
              </div>
              <h3>Presets</h3>
              <button onClick={() => start('start', 1)}>Fresh install</button>
              {Object.entries(victories).map(([n, id]) => (
                <button key={id} onClick={() => start('won', +n)}>
                  {catalog[id].title}
                </button>
              ))}
              <button onClick={() => start('start', 3)}>First relic</button>
              <button onClick={() => start('start', 6)}>First Royal</button>
              <button onClick={() => start('won', 6)}>Chapter II</button>
              <button onClick={() => reset(sceneFixture(catalog.seal6), 'live')}>First set</button>
              <h3>Custom gate · level 2+</h3>
              {['warden', 'oracle', 'reaper'].map((h) => (
                <button key={h} aria-pressed={heroId === h} onClick={() => hero(h)}>
                  {h}
                </button>
              ))}
              <div>
                {['J', 'Q', 'K'].map((id) => (
                  <button
                    key={id}
                    aria-pressed={royals.includes(id)}
                    onClick={() => equip(toggle(royals, id))}
                  >
                    {id}
                  </button>
                ))}
              </div>
              {LAST_FLAME.relics.map((r) => (
                <button
                  key={r.id}
                  disabled={relics.length >= 6 && !relics.includes(r.id)}
                  aria-pressed={relics.includes(r.id)}
                  onClick={() => pick(toggle(relics, r.id))}
                >
                  {r.title}
                </button>
              ))}
              <div>
                <button onClick={() => start('gate')}>Enter gate</button>
              </div>
              <h3>Reveal history</h3>
              <select value={flag} onChange={(e) => choose(e.target.value)}>
                {scenes.map((s) => (
                  <option value={s.id} key={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
              <button
                onClick={() =>
                  setProgress((p) => ({
                    ...p,
                    seenScenes: (p.seenScenes || []).filter((id) => id !== flag),
                  }))
                }
              >
                Reset one
              </button>
              <button onClick={() => setProgress((p) => ({ ...p, seenScenes: [] }))}>Reset all</button>
              <button onClick={() => preview(flag)}>Inspect</button>
              <p>{progress.seenScenes?.includes(flag) ? 'Seen' : 'Ready'} · Does not remove rewards</p>
            </>
          )}
        </section>
      )}
    </>,
    document.body,
  );
}
