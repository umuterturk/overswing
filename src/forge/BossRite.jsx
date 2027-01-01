import {lightEffects} from './visualEffects.js';
import {cast} from './Cast.js';
import keyArt from './rite-key.webp';
import crownArt from './rite-crown.webp';
import clockArt from './rite-clock.webp';
import handArt from './rite-hand.webp';
import React, { useLayoutEffect, useRef } from 'react';
import { reduced } from './Effects.jsx';
import './rites.css';

const targets = {
  four: '.scarTick:not([data-reset="0"]) .bone',
  press: '.ratchet',
  bell: '.tiers .FLIP,.tiers .JACKPOT,.os8-flip',
  hunger: '.os8-summon',
  chains: '.sealedSlot',
  clock: '.os8-bank',
};
const each = (count, draw) => Array.from({ length: count }, (_, i) => draw(i));

// The board remounts per gate. Only a fresh deal gets the entrance, never
// a resumed turn. A real action immediately restores unobstructed gameplay.
export function useBossRite(board, run, sound, covered) {
  const { deal, lastAction } = run.encounter.engineState;
  const { id, moves } = deal.curse || {};
  const retry = !!(run.retryCount || run.gateLosses?.[run.encounterIndex]);
  const audio = useRef(sound);
  audio.current = sound;
  const prior = useRef(moves);
  useLayoutEffect(() => {
    const root = board.current;
    if (covered || !root || !Object.hasOwn(targets, id)) return;
    const before = prior.current;
    prior.current = moves;
    const opening = !moves && !lastAction;
    const toll = id === 'bell' && lastAction?.type === 'flip' && deal.bellCount === 0;
    const crush = id === 'press' && moves <= 12 && moves % 3 === 0;
    const tick = id === 'clock' && moves >= 17;
    if (!opening && (before === moves || !(toll || crush || tick))) return;
    const short = retry || !opening;
    const span = short ? 800 : id === 'four' ? 2400 : 1650;
    // A deep link may mount before the first gesture has unlocked Web Audio.
    // Give a fresh entrance a short grace period, without creating a context.
    const deadline = performance.now() + (short ? 180 : 960);
    let timer;
    const cue = () => {
      if (document.hidden || !audio.current?.sfxOn) return;
      if (tick && !opening) {
        audio.current.play({ type: moves % 2 ? 'clockTick' : 'clockTock' });
        return;
      }
      if (!audio.current.play({ type: 'curse', id, short }) && performance.now() < deadline)
        timer = setTimeout(cue, 60);
    };
    const delay = { four: 160, press: 160, bell: 320, hunger: 780, chains: 680, clock: 110 };
    timer = setTimeout(cue, short ? 0 : delay[id]);
    if (lightEffects() || reduced()) return () => clearTimeout(timer);
    const animations = [];
    const play = (selector, frames, delay, duration, fill = 'none') => {
      root.querySelectorAll(selector).forEach((el) =>
        animations.push(
          el.animate(frames, {
            duration: duration * span,
            delay: delay * span,
            easing: 'ease-in-out',
            fill,
          }),
        ),
      );
    };
    let cancelCast;
    const impact = id === 'four' ? span * .43 : short ? 295 : 630;
    const reveal = [{opacity:0},{opacity:1}];
    if (opening) {
      play('[data-boss]',reveal,impact/span,.16,'backwards');
      play('.fan .paper',[{opacity:0,visibility:'hidden'},{opacity:1,visibility:'visible'}],
        impact/span+.09,.16,'backwards');
    }
    if (opening && id !== 'four') {
      const dest = {press:'.ratchet circle', chains:'.sealedSlot', bell:'.tollMarks',
        clock:'.bankDial', hunger:'.os8-summon'}[id];
      let nodes = [...root.querySelectorAll(dest)];
      if (!nodes.length) nodes = [root.querySelector(id==='bell' ? '.os8-flip' : '[data-boss]')];
      cancelCast = cast(root,nodes,impact,{drain:id==='hunger',duration:short ? 210 : 465});
      const brand = [{opacity:0,scale:'1.45'},{opacity:1,scale:'.94',offset:.7},{opacity:1,scale:'1'}];
      play('.bankDial,.tollMarks',brand,impact/span,.16,'backwards');
      const labels = {bell:'.os8-flip > small',hunger:'.os8-summon > small',press:'.fuse'};
      if (labels[id]) play(labels[id],reveal,impact/span,.13,'backwards');
    }
    root.style.setProperty('--rite', span + 'ms');
    root.classList.add('casting');
    const end = setTimeout(() => root.classList.remove('casting'), span);
    play(
      '.watcher .oe-portrait',
      [
        { scale: '1', filter: 'none' },
        { scale: '1.05', filter: 'brightness(.65) contrast(1.2)', offset: 0.38 },
        { scale: '1.025', filter: 'brightness(1.38) saturate(1.45)', offset: 0.56 },
        { scale: '1', filter: 'none' },
      ],
      0,
      0.88,
    );
    const flare = [
      { filter: 'none' },
      { filter: 'brightness(1.55) drop-shadow(0 0 5px #ec2618)', offset: 0.34 },
      { filter: 'none' },
    ];
    play('[data-boss]', flare, 0.52, 0.47);
    play(targets[id], flare, 0.45, 0.41);
    if (id === 'four') {
      const marks = '.scarTick:not([data-reset="0"]) ';
      play(
        marks + '.bone',
        [
          { opacity: 0, scale: '.22' },
          { opacity: 1, scale: '1.32', offset: 0.64 },
          { opacity: 1, scale: '1' },
        ],
        0.43,
        0.22,
        'backwards',
      );
      play(
        marks + '.scarLine',
        [{ clipPath: 'inset(0 0 100% 0) fill-box' }, { clipPath: 'inset(0 0 0% 0) fill-box' }],
        0.5,
        0.26,
        'backwards',
      );
    }
    if (id === 'press')
      play(
        '.ratchet',
        crush && !opening ? [{rotate: '7.8deg'}, {rotate:'-1.2deg',offset:.77}, {rotate:'0deg'}] :
          [{opacity:0,translate:'0 42px'}, {opacity:1,translate:'0 -9px'}, {opacity:1,translate:'0 0'}],
        0.28,
        0.36,
        'backwards',
      );
    if (id === 'chains')
      play(
        '.sealedSlot svg',
        [
          { translate: '0 -92%', opacity: 0 },
          { translate: '0 4%', opacity: 1, offset: 0.8 },
          { translate: '0 0' },
        ],
        0.38,
        0.32,
        'backwards',
      );
    if (id === 'hunger')
      play(
        '.os8-summon',
        [
          { filter: 'brightness(1.4)' },
          { filter: 'brightness(.1) grayscale(1)', scale: '.91' },
          { filter: 'brightness(1)', scale: '1' },
        ],
        0.22,
        0.65,
      );
    if (id === 'bell')
      play(
        '.tiers .FLIP,.tiers .JACKPOT',
        [0, -3, 3, -2, 1, 0].map((x) => ({ translate: x + 'px 0' })),
        0.5,
        0.24,
      );
    return () => {
      clearTimeout(timer);
      clearTimeout(end);
      cancelCast?.();
      root.classList.remove('casting');
      animations.forEach((a) => a.cancel());
    };
  }, [board, covered, id, moves, retry, lastAction?.type, deal.bellCount]);
}

// Quadratic path sampled with a tangent at every link. Origins are local to
// the painted portrait, endpoints for the Tollkeeper come from the dial.
function Lash({ from, via, to }) {
  const count = 26;
  return (
    <g>
      <path
        d={'M' + from + ' Q' + via + ' ' + to}
        className="lashCore"
        pathLength="1"
        fill="none"
        stroke="#ae071e"
        strokeWidth="13"
      />
      {each(count, (i) => {
        const t = (i + 0.5) / count,
          u = 1 - t;
        const coord = (k) => u * u * from[k] + 2 * t * u * via[k] + t * t * to[k];
        const delta = (k) => u * (via[k] - from[k]) + t * (to[k] - via[k]);
        const a = (Math.atan2(delta(1), delta(0)) * 180) / Math.PI;
        return (
          <g key={i} transform={'translate(' + coord(0) + ' ' + coord(1) + ') rotate(' + a + ')'}>
            <ellipse
              className="ironLink"
              style={{ '--lag': 0.14 + t * 0.33 }}
              rx={Math.hypot(delta(0), delta(1)) / count + 3}
              ry={i % 2 ? 3 : 8}
              stroke="url(#bloodIron)"
              strokeWidth="5"
              fill="#1b050b"
            />
          </g>
        );
      })}
    </g>
  );
}

function Echo({ x, y }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ')'}>
      {each(3, (i) => (
        <circle
          key={i}
          className="tollWave"
          style={{ '--lag': 0.1 + i * 0.12 }}
          r="62"
          fill="none"
          stroke="url(#brass)"
          strokeWidth="3"
        />
      ))}
    </g>
  );
}

function Timepiece() {
  return (
    <g transform="translate(450 345)">
      <image href={clockArt} x="-108" y="-98" width="216" height="196" />
      <path
        className="lastHand"
        d="M-5 21L-4 -49 -9 -49 0 -74 9 -49 4 -49 5 21Z"
        fill="#ff2418"
        stroke="#ffbf6c"
        strokeWidth="2"
      />
      <circle r="9" fill="url(#moltenHub)" />
    </g>
  );
}

export function BossRite({ id, step }) {
  if (!Object.hasOwn(targets, id)) return null;
  const a = (4 * step * Math.PI) / 180;
  return (
    <g className={'bossRite ' + id} transform="scale(1 1.28205128) translate(-450 -770)">
      <defs>
        <linearGradient id="bloodIron" x2="0" y2="1">
          {['#ff9b70', '#d4151a', '#42000a', '#f33825'].map((c, i) => (
            <stop key={c} offset={i / 3} stopColor={c} />
          ))}
        </linearGradient>
      </defs>
      {id === 'four' && (
        <>
          <Echo x={242} y={236} />
          {[413, 487].map((x) => (
            <g key={x} transform={'translate(' + x + ' 255)'}>
              <ellipse className="cursedEye" fill="url(#heat)" rx="43" ry="32" />
              <ellipse fill="#ffbea2" rx="9" ry="4" />
            </g>
          ))}
          <g transform="translate(241 234)">
            <g className="turnKey">
              <image href={keyArt} x="-65" y="-57" width="130" height="208" />
              <circle r="17" fill="url(#heat)" />
            </g>
          </g>
          {[-1, 1].map((s) => (
            <Lash
              key={s}
              from={[242, 236]}
              via={[450 + s * 320, 110]}
              to={[450 + s * 334 * Math.sin(a), 770 - 0.78 * 334 * Math.cos(a)]}
            />
          ))}
        </>
      )}
      {id === 'press' &&
        [-1, 1].map((s) => (
          <g key={s} transform={'translate(450 369) scale(' + s + ' 1)'}>
            <g className="crusher">
              <image href={handArt} x="151" y="-138" width="221" height="206" />
            </g>
          </g>
        ))}
      {id === 'bell' && <Echo x={255} y={382} />}
      {id === 'hunger' && (
        <g transform="translate(457 297)">
          <g className="feast">
            {each(9, (i) => (
              <path
                key={i}
                transform={'rotate(' + i * 40 + ')'}
                d="M0 0Q-36 -92 52 -137Q-17 -82 0 0"
                fill="#20000cd9"
                stroke="#a71723"
                strokeWidth="3"
              />
            ))}
            <g transform="translate(-96 -92)">
              <image href={crownArt} width="192" height="184" />
            </g>
          </g>
        </g>
      )}
      {id === 'chains' &&
        [-1, 1].map((s) => (
          <Lash key={s} from={[635, 213]} via={[450 + s * 315, 200]} to={[450 + s * 228, 596]} />
        ))}
      {id === 'clock' && <Timepiece />}
    </g>
  );
}
