import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import GameIcon from '../forge/GameIcon.jsx';
import box from '../forge/strongbox.webp';
import jack from '../forge/scout.webp';
import { ChapterScene } from '../premium/StoryInterlude.jsx';
import { FinishSample } from '../premium/Finishes.jsx';
import { CHAPTERS } from '../premium/story.js';
import { builds } from '../premium/codex.js';
import { catalog } from './catalog.js';
import { ease, draw } from './motion.js';
import { drawIgnition, ignitionCues } from './ignition.js';
import { createDawn } from './dawn.js';
import './cinema.css';

export function Emblem({ scene: s }) {
  if (s.id === 'dawn' || s.id === 'styles')
    return <FinishSample id={s.id === 'dawn' ? 'dawn' : 'imperial'} />;
  if (s.group === 'Heroes') return <span className={'hallPortrait ' + s.id} />;
  if (s.icon === 'chest' || s.id === 'J') return <img alt="" src={s.id === 'J' ? jack : box} />;
  return <GameIcon kind={s.icon} />;
}
function satellites(s) {
  if (s.group === 'Seals') return builds[+s.id.slice(4)].ids;
  if (s.group === 'Chapters' || s.id === 'codex') return ['page', 'page', 'page'];
  return (
    {
      oracle: ['deck', 'deck', 'deck'],
      warden: ['shield'],
      reaper: ['twin_blades'],
      J: ['chest'],
      Q: ['−12', '+12'],
      K: ['eternal_crown'],
      shuffle: ['deck', 'deck', 'deck'],
      polarity: ['−', '+'],
      daily: ['ash_gate', 'the_furnace', 'ember_keeper'],
      endless: ['ash_gate', 'the_furnace', 'ember_keeper', 'deck', 'K', 'J'],
      sets: ['vault_seal', 'merchants_coin', '?'],
      crown: ['I', 'II', 'III', 'IV', 'V'],
      styles: ['deck', 'deck'],
      market: ['gold', 'gold', 'gold'],
      shield: ['shield'],
    }[s.id] || []
  );
}
function frame(root, ctx, s, t, options, budget) {
  const { id, group } = s;
  const enter = ease(0.16, 0.48, t),
    settle = ease(0.42, 0.68, t),
    flash = Math.sin(Math.PI * ease(0.35, 0.61, t));
  const hero = group === 'Heroes',
    cut = id === 'reaper',
    card = group === 'Royals';
  const art = root.querySelector('.cineArt'),
    caption = root.querySelector('.cineText');
  const fold = ease(0.78, 1, t);
  root.style.setProperty('--heat', options.light ? String(flash) : '0');
  const x = cut ? -65 * (1 - enter) : id === 'polarity' ? 30 * Math.sin(t * 12) * (1 - settle) : 0;
  const y =
    (id === 'warden' || id === 'market' ? -95 : 48) * (1 - enter) +
    (id === 'warden' ? flash * 8 : 0);
  const spin = card || id === 'polarity' ? 360 : group === 'Relics' ? -38 : 0;
  art.style.transform =
    'translate(' +
    x +
    '%,' +
    y +
    '%) rotateY(' +
    spin * (1 - enter) +
    'deg) scale(' +
    (0.42 + 0.68 * enter - 0.1 * settle + flash * 0.04) +
    ')';
  if (id === 'codex' || id === 'market') {
    art.style.transform += ' translateY(' + fold * 155 + '%) scale(' + (1 - 0.72 * fold) + ')';
  }
  if (id === 'crown') {
    root.querySelectorAll('.cineChain').forEach((node, i) => {
      node.style.transform = 'rotate(' + (i ? 30 : -30) + 'deg)';
      node.style.opacity = ease(0, 0.09, t);
    });
  }
  art.style.opacity = ease(0.1, 0.45, t);
  art.style.filter = options.light
    ? 'brightness(' +
      (1 + flash * 1.4) +
      ') drop-shadow(0 0 ' +
      (5 + flash * 16) +
      'px ' +
      s.tint +
      '88)'
    : 'none';
  caption.style.opacity = ease(0.39, 0.65, t) * (['codex', 'market'].includes(id) ? 1 - fold : 1);
  caption.style.transform = 'translateY(' + (1 - ease(0.39, 0.66, t)) * 22 + 'px)';
  root.querySelectorAll('.cineOrbit').forEach((node, i, list) => {
    const n = list.length,
      p = i - (n - 1) / 2,
      u = ease(0.08 + i * 0.036, 0.58 + i * 0.04, t);
    let dx = p * 118,
      dy = 132 * (1 - u) + 98,
      turn = p * 18 * u,
      scale = 1,
      alpha = ease(0.04, 0.25, t);
    if (id === 'shield') {
      scale = 1 + 2 * u;
      alpha *= 1 - u;
      dy = 0;
    } else if (id === 'endless' || id === 'market' || group === 'Seals' || id === 'sets') {
      const r = id === 'endless' ? 310 * (1 - u) : 195 - 60 * u,
        a = (i * 2 * Math.PI) / n + u * 4.7;
      dx = Math.cos(a) * r;
      dy = Math.sin(a) * r;
      turn = 360 * u;
      scale = id === 'endless' ? 1.6 * (1 - u) : 1;
    } else if (node.dataset.item === 'page') {
      dx = 0;
      dy = 0;
      turn = 0;
      alpha *= 1 - ease(0.55, 0.84, t);
      node.style.transform =
        'perspective(400px) rotateY(' + -175 * ease(0.08 + i * 0.12, 0.53 + i * 0.11, t) + 'deg)';
      node.style.opacity = alpha;
      return;
    } else if (id === 'oracle' || id === 'shuffle') {
      const a = (i * 2 * Math.PI) / 3 + u * 5;
      dx = Math.cos(a) * 146;
      dy = Math.sin(a) * 138;
      turn = 360 * u;
      alpha *= 1 - settle;
    } else if (id === 'K') {
      dy = -260 + 142 * u;
      scale = 1.35;
    } else if (id === 'J') {
      dy = -200 + 330 * ease(0, 0.2, t);
      scale = 2.3 - u;
      alpha *= 1 - settle;
    } else if (id === 'Q' || id === 'polarity') {
      dx = p * 340 * u;
      dy = 0;
      turn = 0;
    } else if (id === 'crown') {
      dx = p * 64;
      dy = 115;
      turn = 0;
      alpha = i === 4 ? 0.24 : u;
    } else if (hero) {
      dy = 90;
      scale = 1.3;
      alpha *= settle;
    }
    node.style.opacity = alpha;
    node.style.transform =
      'translate(' + dx + '%,' + dy + '%) rotate(' + turn + 'deg) scale(' + scale + ')';
  });
  root.dataset.sparks = ctx ? draw(ctx, s, t, options, budget) : 0;
  root.dataset.frame = (s.seconds * t).toFixed(2);
}

export function Cinematic({ id, done, sound, inspect = false, label, choose }) {
  const ignition = id === 'ignition',
    dawn = id === 'dawn',
    illustrated = ignition || dawn;
  const s = catalog[id],
    root = useRef(),
    complete = useRef(done),
    control = useRef({ time: 0, speed: 1, loop: false, sparks: true, light: true });
  const c = control.current,
    slider = useRef(),
    stamp = useRef();
  const [, update] = useState(0),
    refresh = () => update((n) => n + 1);
  const [clean, hide] = useState(false),
    [bg, background] = useState('forge'),
    [ready, enable] = useState(false);
  const reduced = !inspect && matchMedia('(prefers-reduced-motion: reduce)').matches;
  complete.current = done;
  useLayoutEffect(() => {
    const el = root.current,
      ctx = el.querySelector('canvas').getContext('2d');
    const duration = s.seconds * 1000;
    const finale = dawn ? createDawn() : null;
    const cues = dawn
      ? [
          [0.25, 'homecoming'],
          [0.79, 'discovery'],
        ]
      : ignition
        ? ignitionCues.map(([seconds, type]) => [seconds / s.seconds, type])
        : [
            [0.12, s.group === 'Heroes' || id === 'endless' ? 'gateRumble' : 'dealCard'],
            [0.42, s.cue],
            [0.54, 'discovery'],
          ];
    let last,
      raf,
      budget = 100,
      slow = 0,
      old = -1,
      dirty = true;
    const render = () => {
      if (dawn) finale.draw(el, ctx, c.time / 1000, c, budget);
      else if (ignition) drawIgnition(el, ctx, c.time / 1000, c, budget);
      else frame(el, ctx, s, c.time / duration, c, budget);
      if (slider.current) slider.current.value = Math.min(c.time, duration);
      if (stamp.current)
        stamp.current.textContent =
          dawn && c.time > duration ? 'Idle' : (c.time / 1000).toFixed(2) + 's';
    };
    c.seek = (ms) => {
      c.time = Math.max(0, Math.min(duration, ms));
      old = c.time;
      render();
    };
    c.paint = render;
    if (reduced) c.time = dawn ? duration : duration * 0.77;
    const resize = dawn ? new ResizeObserver(render) : null;
    resize?.observe(el);
    if (finale) finale.image.onload = render;
    let lastPaint = -Infinity;
    render();
    const tick = (now) => {
      const dt = last === undefined ? 0 : now - last;
      last = now;
      if (!c.paused && !document.hidden) {
        if (dt > 26 && ++slow > 6) budget = 48;
        if (finale && !finale.image.complete && !reduced) {
          raf = requestAnimationFrame(tick);
          return;
        }
        const idle = dawn && !reduced && !c.loop;
        c.time = reduced
          ? duration
          : Math.min(idle ? Infinity : duration, c.time + Math.min(dt, 80) * c.speed);
        if (!reduced)
          for (const [at, type] of cues) {
            if (type && old < duration * at && c.time >= duration * at)
              sound.play({ type, gate: 3, id });
          }
        old = c.time;
        if (!reduced && (!dawn || now - lastPaint >= (c.time >= duration ? 40 : 30))) {
          render();
          lastPaint = now;
        }
        if (
          c.time >=
            (dawn ? duration : choose || label ? duration * 0.56 : Math.min(450, duration * 0.4)) &&
          dirty
        ) {
          dirty = false;
          enable(true);
        }
        if (c.time >= duration && !idle) {
          if (inspect && c.loop) {
            c.time = 0;
            old = -1;
          } else if (dawn || inspect || choose || label) {
            c.paused = true;
            refresh();
          } else {
            complete.current();
            return;
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      resize?.disconnect();
      if (finale) finale.image.onload = null;
    };
  }, [id]);
  const restart = () => {
    c.seek(0);
    c.paused = false;
    refresh();
  };
  const toggle = (k) => {
    c[k] = !c[k];
    if (k === 'loop' && c.loop && c.time >= s.seconds * 1000) restart();
    c.paint();
    refresh();
  };
  const content = (
    <div
      className={'cineWrap ' + (inspect && !clean ? 'inspecting ' : '') + 'back-' + bg}
      data-id={id}
      style={{ '--aura': s.tint }}
      onPointerDown={sound.unlock}
      onClick={() => clean && hide(false)}
    >
      <section
        ref={root}
        className="cineStage"
        data-cinema={id}
        role="dialog"
        aria-label={s.title}
        aria-modal="true"
      >
        <canvas
          width={illustrated ? 941 : 540}
          height={illustrated ? 1672 : 900}
          aria-hidden="true"
        />
        {illustrated ? (
          <span className="flameDescription">
            {s.group}. {s.title}. {s.copy}
          </span>
        ) : (
          <>
            <div className={'cineArt ' + s.group}>
              {s.group === 'Chapters' ? (
                <ChapterScene chapter={CHAPTERS[+id.slice(7) - 1]} />
              ) : (
                <Emblem scene={s} />
              )}
            </div>
            {id === 'crown' && (
              <>
                <div className="cineChain" />
                <div className="cineChain" />
              </>
            )}
            {satellites(s).map((item, i) => (
              <div className="cineOrbit" key={i} data-item={item}>
                {item === 'page' ? null : (item.length < 3 && !['J', 'K'].includes(item)) ||
                  ['III', '−12', '+12'].includes(item) ? (
                  item
                ) : (
                  <Emblem scene={catalog[item] || { icon: item }} />
                )}
              </div>
            ))}
            <div className="cineText">
              <small>◆　{s.group}　◆</small>
              <h1>{s.title}</h1>
              <p>{s.copy}</p>
            </div>
          </>
        )}
        {!inspect && ready && (
          <div className="cineButtons">
            {choose && (
              <button onClick={() => choose(id === 'oracle' ? 'warden' : null)}>
                {id === 'oracle' ? 'Keep Warden' : 'Keep hero'}
              </button>
            )}
            <button
              aria-label={dawn ? 'Return Home' : ignition ? 'Skip' : undefined}
              onClick={() => (choose ? choose(id) : done())}
            >
              {dawn
                ? 'Return Home »'
                : choose
                  ? 'Try ' + id
                  : label || (ignition ? 'Skip »' : 'Skip')}
            </button>
          </div>
        )}
      </section>
      {inspect && !clean && (
        <div className="devDeck">
          <div>
            <output ref={stamp} />
            <input
              aria-label="Timeline"
              type="range"
              min="0"
              max={s.seconds * 1000}
              step="any"
              ref={slider}
              onChange={(e) => {
                c.paused = true;
                c.seek(+e.target.value);
                refresh();
              }}
            />
            <button onClick={done}>Close</button>
          </div>
          <div>
            <button
              onClick={() =>
                c.time >= s.seconds * 1000 && (!dawn || c.paused) ? restart() : toggle('paused')
              }
            >
              {c.paused ? 'Play' : 'Pause'}
            </button>
            <button onClick={restart}>Replay</button>
            {[-1, 1].map((d) => (
              <button
                key={d}
                onClick={() => {
                  c.paused = true;
                  c.seek(Math.min(c.time, s.seconds * 1000) + (d * 1000) / 60);
                  refresh();
                }}
              >
                {d < 0 ? '−1f' : '+1f'}
              </button>
            ))}
            <select
              aria-label="Speed"
              onChange={(e) => (c.speed = +e.target.value)}
              defaultValue="1"
            >
              {[0.1, 0.25, 0.5, 1, 2].map((n) => (
                <option key={n} value={n}>
                  {n}×
                </option>
              ))}
            </select>
            <button onClick={() => hide(true)}>Clean</button>
          </div>
          <div>
            {['loop', 'sparks', 'light'].map((k) => (
              <button key={k} aria-pressed={!!c[k]} onClick={() => toggle(k)}>
                {k}
              </button>
            ))}
            <button
              aria-pressed={!!sound.musicVolume}
              onClick={() => sound.setMusicVolume(sound.musicVolume ? 0 : 0.45)}
            >
              Music
            </button>
            <button
              aria-pressed={!!sound.sfxVolume}
              onClick={() => sound.setSfxVolume(sound.sfxVolume ? 0 : 0.8)}
            >
              SFX
            </button>
            <select aria-label="Background" value={bg} onChange={(e) => background(e.target.value)}>
              {['forge', 'check', 'black', 'white', 'magenta'].map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  );
  return createPortal(content, document.body);
}
