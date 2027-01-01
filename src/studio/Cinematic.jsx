import {lightEffects} from '../forge/visualEffects.js';
import HeroRite from './HeroRite.jsx';
import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import GameIcon from '../forge/GameIcon.jsx';
import box from '../forge/strongbox.webp';
import jack from '../forge/scout.webp';
import { hasPainting, createReveal } from './reveals.js';
import { FinishSample } from '../premium/Finishes.jsx';
import { CHAPTERS } from '../premium/story.js';
import { builds } from '../premium/codex.js';
import { catalog } from './catalog.js';
import { ease, draw } from './motion.js';
import { drawIgnition, ignitionCues } from './ignition.js';
import { createDawn } from './dawn.js';
import { createCrown, crownCues } from './crown.js';
import { brand } from './brand.js';
import './cinema.css';

export function Emblem({ scene: s }) {
  if (s.id === 'dawn' || s.id === 'styles')
    return <FinishSample id={s.id === 'dawn' ? 'dawn' : 'imperial'} />;
  if (s.group === 'Heroes') return <span className={'hallPortrait ' + s.id} />;
  if (s.icon === 'chest' || s.id === 'J') return <img alt="" src={s.id === 'J' ? jack : box} />;
  return <GameIcon kind={s.icon} />;
}
function RevealText({ scene: s }) {
  const chapter = s.group === 'Chapters' && CHAPTERS[+s.id.slice(7) - 1];
  const set = s.group === 'Seals' && builds[+s.id.slice(4)];
  const heading = chapter ? 'Chapter ' + chapter.numeral : set ? 'Seal earned' : s.group;
  return (
    <>
      {set && (
        <div className="sealTrio" aria-hidden="true">
          {set.ids.map((id) => (
            <GameIcon key={id} kind={id} />
          ))}
        </div>
      )}
      <div className="revealText">
        <small>{heading}</small>
        <h1 style={{ fontSize: Math.min(12, 155 / s.title.length) + 'cqw' }}>{s.title}</h1>
        <p>{s.copy}</p>
      </div>
    </>
  );
}
function frame(root, ctx, s, t, options, budget) {
  const { id, group } = s;
  const enter = ease(0.16, 0.48, t),
    settle = ease(0.42, 0.68, t),
    flash = Math.sin(Math.PI * ease(0.35, 0.61, t));
  const hero = group === 'Heroes',
    cut = id === 'reaper';
  const art = root.querySelector('.cineArt'),
    caption = root.querySelector('.cineText');
  root.style.setProperty('--heat', options.light ? String(flash) : '0');
  const x = cut ? -65 * (1 - enter) : 0;
  const y = (id === 'warden' ? -95 : 48) * (1 - enter) + (id === 'warden' ? flash * 8 : 0);
  const spin = group === 'Relics' ? -38 : 0;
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
  caption.style.opacity = ease(0.39, 0.65, t);
  caption.style.transform = 'translateY(' + (1 - ease(0.39, 0.66, t)) * 22 + 'px)';
  if (hero)
    root.querySelectorAll('.cineOrbit').forEach((node, i) => {
      const u = ease(0.08 + i * 0.036, 0.58 + i * 0.04, t);
      const drift = Math.max(0, t - 1) * s.seconds;
      const angle = (i * 2 * Math.PI) / 3 + u * 5 + drift * 0.44;
      const orbit = id === 'oracle';
      node.style.opacity =
        ease(0.04, 0.25, t) * (orbit ? 1 - settle : 1 - ease(0.42, 0.61, t));
      node.style.transform =
        'translate(' +
        (orbit ? Math.cos(angle) * 146 : 0) +
        '%,' +
        (orbit ? Math.sin(angle) * 138 : id === 'warden' ? -260 * (1 - u) : 0) +
        '%) rotate(' +
        (orbit ? 360 * u : 0) +
        'deg) scale(' +
        (id === 'warden' ? 2.7 - 1.55 * u : orbit ? 1 : 2.4) +
        ')';
    });
  root.dataset.sparks = ctx ? draw(ctx, s, t, options, budget) : 0;
  if (group === 'Relics') brand(root, art, (t - 0.54) * s.seconds, options, budget);
  root.dataset.frame = (s.seconds * t).toFixed(2);
}

export function Cinematic({ id, done, sound, inspect = false, label, profile, hire }) {
  const ignition = id === 'ignition',
    dawn = id === 'dawn',
    crown = id === 'crown',
    painting = hasPainting(id),
    illustrated = ignition || dawn || crown || painting;
  const s = catalog[id],
    root = useRef(),
    complete = useRef(done),
    control = useRef({
      time: 0,
      speed: 1,
      loop: false,
      sparks: true,
      light: true,
    });
  const hero = s.group === 'Heroes';
  const c = control.current,
    slider = useRef(),
    stamp = useRef();
  const [, update] = useState(0),
    refresh = () => update((n) => n + 1);
  const [clean, hide] = useState(false),
    [bg, background] = useState('forge'),
    [ready, enable] = useState(false);
  const light = !inspect && lightEffects();
  const reduced = !inspect && matchMedia('(prefers-reduced-motion: reduce)').matches;
  complete.current = done;
  useLayoutEffect(() => {
    const el = root.current,
      ctx = el.querySelector('canvas').getContext('2d');
    const duration = s.seconds * 1000;
    const sceneArt = dawn
      ? createDawn()
      : crown
        ? createCrown()
        : painting
          ? createReveal(s)
          : null;
    const cues = crown
      ? crownCues.map(([seconds, type]) => [seconds / s.seconds, type])
      : dawn
        ? [
            [0.25, 'homecoming'],
            [0.79, 'discovery'],
          ]
        : ignition
          ? ignitionCues.map(([seconds, type]) => [seconds / s.seconds, type])
          : [
              [0.12, s.group === 'Heroes' || id === 'endless' ? 'gateRumble' : 'dealCard'],
              [0.42, s.group === 'Relics' ? 'discovery' : s.cue],
              [0.54, s.group === 'Relics' ? s.cue : 'discovery'],
            ];
    let last,
      raf,
      budget = light ? 36 : 100,
      slow = 0,
      old = -1,
      dirty = true;
    const render = () => {
      if (sceneArt) sceneArt.draw(el, ctx, c.time / 1000, c, budget);
      else if (ignition) drawIgnition(el, ctx, c.time / 1000, c, budget);
      else frame(el, ctx, s, c.time / duration, c, budget);
      if (slider.current) slider.current.value = Math.min(c.time, duration);
      if (stamp.current)
        stamp.current.textContent =
          c.time > duration ? 'Idle' : (c.time / 1000).toFixed(2) + 's';
    };
    c.seek = (ms) => {
      c.time = Math.max(0, Math.min(duration, ms));
      old = c.time;
      render();
    };
    c.paint = render;
    if (reduced) c.time = sceneArt || s.group === 'Relics' ? duration : duration * 0.77;
    const resize = sceneArt ? new ResizeObserver(render) : null;
    resize?.observe(el);
    if (sceneArt) sceneArt.image.onload = render;
    // A static unlock should still be readable before an automatic transition.
    let hold = reduced && ['Relics', 'Seals'].includes(s.group) && !label ? 1400 : 0;
    let lastPaint = -Infinity;
    render();
    const tick = (now) => {
      const dt = last === undefined ? 0 : now - last;
      last = now;
      if (!c.paused && !document.hidden) {
        if (!light && dt > 26 && ++slow > 6) budget = 48;
        if (sceneArt && !sceneArt.image.complete && !reduced) {
          raf = requestAnimationFrame(tick);
          return;
        }
        // Keep sampling ambient effects while a player or the gallery holds the scene.
        // Only an explicit loop rewinds the entrance and its sound cues.
        const idle = (dawn || inspect || hero || label) && !light && !reduced && !c.loop;
        c.time = reduced
          ? duration
          : Math.min(idle ? Infinity : duration, c.time + Math.min(dt, 80) * c.speed);
        if (!reduced)
          for (const [at, type] of cues) {
            if (type && old < duration * at && c.time >= duration * at)
              sound.play({ type, gate: 3, id });
          }
        old = c.time;
        const interval = light || (c.time >= duration && idle) ? 40 : sceneArt ? 30 : 0;
        if (!reduced && (now - lastPaint >= interval || (light && c.time === duration))) {
          render();
          lastPaint = now;
        }
        if (
          c.time >=
            (dawn ? duration : hero || label ? duration * 0.56 : Math.min(450, duration * 0.4)) &&
          dirty
        ) {
          dirty = false;
          enable(true);
        }
        hold = Math.max(0, hold - Math.min(dt, 80));
        if (c.time >= duration && !idle && !hold) {
          if (inspect && c.loop) {
            c.time = 0;
            old = -1;
          } else if (dawn || inspect || hero || label) {
            c.paused = true;
            refresh();
            if (light) return;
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
      if (sceneArt) sceneArt.image.onload = null;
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
      className={
        'cineWrap ' +
        (illustrated ? 'painted ' : '') +
        (inspect && !clean ? 'inspecting ' : '') +
        'back-' +
        bg
      }
      data-id={id}
      style={{ '--aura': s.tint }}
      onPointerDown={sound.unlock}
      onClick={() => clean && hide(false)}
    >
      <section
        ref={root}
        className={hero ? 'cineStage heroStage' : illustrated ? 'cineStage illustrated' : 'cineStage'}
        data-reveal={painting ? s.group : undefined}
        data-cinema={id}
        role="dialog"
        aria-label={s.title}
        aria-modal="true"
      >
        <canvas
          width={painting ? 720 : illustrated ? 941 : 540}
          height={illustrated ? 1672 : 900}
          aria-hidden="true"
        />
        {painting ? (
          <RevealText scene={s} />
        ) : illustrated ? (
          <span className="flameDescription">
            {s.group}. {s.title}. {s.copy}
          </span>
        ) : (
          <>
            <div className={'cineArt ' + s.group}>
              <Emblem scene={s} />
            </div>
            {(
              {
                oracle: ['deck', 'deck', 'deck'],
                warden: ['shield'],
                reaper: [],
              }[id] || []
            ).map((item, i) => (
              <div className="cineOrbit" key={i}>
                <GameIcon kind={item} />
              </div>
            ))}
            {s.group === 'Relics' && (
              <>
                <canvas className="brandFire" width="540" height="900" aria-hidden="true" />
                <div className="relicBrand">
                  UNLOCKED
                  <i />
                </div>
              </>
            )}
            {hero ? <HeroRite scene={s} profile={profile} hire={hire} done={done}
              ready={ready} inspect={inspect} sound={sound}/> : <div className="cineText">
              <small>◆　{s.group}　◆</small>
              <h1>{s.title}</h1>
              <p>{s.copy}</p>
            </div>}
          </>
        )}
        {!hero && !inspect && ready && (
          <div className="cineButtons">
            <button
              aria-label={dawn ? 'Return Home' : label || (illustrated ? 'Skip' : undefined)}
              onClick={() => done()}
            >
              {dawn ? 'Return Home »' : label || (illustrated ? 'Skip »' : 'Skip')}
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
              onClick={() => toggle('paused')}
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
