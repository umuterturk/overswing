import { cast } from './Cast.js';
import React, { useLayoutEffect, useRef } from 'react';
import { cardShards } from './CardBreak.jsx';
import { reduced } from './Effects.jsx';
import './restrictions.css';

export function FlipSeal({ bell }) {
  if (bell != null)
    return (
      <svg className="tollMarks" viewBox="0 0 90 30" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <g key={i} transform={'translate(' + (15 + i * 30) + ' 15)'}>
            <path
              className={i < 3 - bell ? 'spent' : bell === 1 ? 'due' : ''}
              d="M-2-10V-13H2V-10Q9-8 9 1L12 6H-12L-9 1Q-9-8-2-10M-4 8A4 4 0 0 0 4 8Z"
              stroke="#ffc479"
              strokeWidth="1.5"
            />
          </g>
        ))}
      </svg>
    );
  return null;
}

export function BankSeal({ tax, remaining }) {
  if (remaining != null)
    return (
      <span
        className="bankDial"
        data-urgent={remaining <= 5 || undefined}
        style={{ '--arc': (Math.max(0, remaining) * 360) / 22 + 'deg' }}
        aria-hidden="true"
      >
        {Math.max(0, remaining)}
      </span>
    );
  return tax > 0 ? (
    <span className="bankLevy" aria-hidden="true">
      −{tax}%
    </span>
  ) : null;
}

// The animation owns only temporary decoration. The engine can commit immediately,
// even if the player skips the effect with their next move.
function timeline(root, sound) {
  const jobs = [],
    layer = document.createElement('div');
  layer.className = 'slotStage';
  layer.setAttribute('aria-hidden', 'true');
  root.append(layer);
  const cleanup = () => {
    jobs.splice(0).forEach((f) => f());
    layer.remove();
  };
  const delay = (fn, ms) => {
    const id = setTimeout(fn, ms);
    jobs.push(() => clearTimeout(id));
  };
  const play = (el, frames, at, duration, fill = 'backwards') => {
    if (!el) return;
    const motion = el.animate(frames, { delay: at, duration, fill, easing: 'ease-out' });
    jobs.push(() => motion.cancel());
  };
  const hit = (at, type = 'forgeHit') =>
    delay(() => {
      if (!document.hidden) sound?.play({ type });
    }, at);
  const flare = (el, at) =>
    play(
      el,
      [
        { filter: 'brightness(1)' },
        { filter: 'brightness(2.2) drop-shadow(0 0 5px #ff6320)' },
        { filter: 'none' },
      ],
      at,
      410,
    );
  const send = (...args) => jobs.push(cast(root, ...args));
  return { send, layer, play, hit, flare, cleanup, delay };
}

function breakSlot(fx, slot, at, boss) {
  const { play } = fx;
  slot.classList.add(boss ? 'bloodSlot' : 'goldSlot');
  // Read the socket before inserting the fragments. Measuring between spark
  // writes would force the browser to lay out the board twice per spark.
  const sparkLeft = 'calc(' + slot.style.left + ' + ' + slot.offsetWidth / 2 + 'px)';
  const sparkTop = 'calc(' + slot.style.top + ' + ' + slot.offsetHeight * 0.46 + 'px)';
  const crack = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  crack.setAttribute('viewBox', '0 0 100 100');
  crack.setAttribute('preserveAspectRatio', 'none');
  crack.innerHTML =
    '<path d="M38 0L34 19 50 31 49 46 71 38 76 28 100 19M49 46L29 52 21 40 0 38M49 46L56 69 67 77 63 100M49 46L74 60 84 55 100 64M49 46L28 63 32 72 0 84" fill="none" stroke="currentColor" stroke-width="2" pathLength="1" stroke-dasharray="1"/>';
  slot.append(crack);
  play(crack.firstChild, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], at, 205);
  const impact = at + 205;
  cardShards.forEach(({ clipPath, dx, dy, turn }, i) => {
    const part = slot.cloneNode(true);
    part.style.clipPath = clipPath;
    fx.layer.append(part);
    play(
      part,
      [
        { opacity: 0 },
        { opacity: 1, offset: 0.01 },
        {
          opacity: 1,
          offset: 0.33,
          transform: 'translate(' + dx * 55 + '%,' + (dy * 21 - 13) + '%) rotate(' + turn * 0.3 + 'deg)',
        },
        {
          opacity: 0,
          transform: 'translate(' + dx * 115 + '%,' + (dy * 38 + 64) + '%) rotate(' + turn + 'deg)',
        },
      ],
      impact,
      330 + i * 13,
      'both',
    );
  });
  play(slot, [{ opacity: 1 }, { opacity: 0 }], impact, 8, 'forwards');
  for (let i = 0; i < 12; i++) {
    const ember = document.createElement('i');
    ember.className = 'slotSpark';
    ember.style.left = sparkLeft;
    ember.style.top = sparkTop;
    slot.parentElement.append(ember);
    const angle = i * 2.4,
      r = 24 + i * 4;
    play(
      ember,
      [
        { opacity: 0 },
        { opacity: 1, offset: 0.08 },
        {
          opacity: 0,
          transform:
            'translate(' + Math.cos(angle) * r + 'px,' + (Math.sin(angle) * r - 20) + 'px) rotate(160deg)',
        },
      ],
      impact,
      260 + i * 13,
      'both',
    );
  }
}

function collectTax(fx, badge, action) {
  const b = fx.layer.getBoundingClientRect(), r = badge.getBoundingClientRect();
  const split = document.createElement('span');
  split.className = 'taxSplit';
  split.style.left = r.right - b.left + 'px';
  split.style.top = r.top - b.top + 'px';
  split.textContent = action.gross + ' − ' + action.taxPaid + ' = ' + (action.gross-action.taxPaid);
  fx.layer.append(split);
  fx.play(split, [{opacity:0},{opacity:1,offset:.13},{opacity:1,offset:.8},{opacity:0}],0,1150,'both');
  fx.send([badge], 710, {drain:true, duration:480});
  fx.hit(710,'clockTock');
}

function changeHand(root, fx, from, to, action, sealed, oldHand = [], start = 0) {
  const fan = root.querySelector('.fan'),
    cards = [...fan.children];
  const box = fx.layer.getBoundingClientRect(),
    bounds = cards.map(el => el.getBoundingClientRect()),
    first = bounds[0];
  const style = getComputedStyle(fan),
    gap = parseFloat(style.columnGap) || 0;
  const total = fan.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const step = (total + gap) / Math.max(6, from + sealed);
  const x =
    fan.getBoundingClientRect().left - box.left + (fan.clientWidth - (from + sealed) * step + gap) / 2;
  const y = first.top - box.top;
  const boss = !action,
    drop = action?.dropped != null,
    at = boss ? start + 575 : drop ? 555 : 280;
  const settle = at + 245;
  const lost = [];
  fx.layer.dataset.loss = from - to;
  for (let i = boss ? 0 : to; i < from; i++) {
    const slot = document.createElement('div');
    slot.className = 'ironSocket';
    Object.assign(slot.style, {
      left: x + i * step + 'px',
      top: y + 'px',
      width: step - gap + 'px',
      height: first.height + 'px',
    });
    fx.layer.append(slot);
    if (i >= to) {
      lost.push(slot);
      breakSlot(fx, slot, at + (i - to) * 75, boss);
    }
    else fx.play(slot, [{ opacity: 1 }, { opacity: 0 }], settle + 90, 190, 'forwards');
  }
  const strike = () => fx.send(lost, at-start, {stagger:75, duration:Math.min(430, at - 60)});
  if (start) fx.delay(strike,start);
  else strike();
  cards.forEach((el, i) => {
    const r = bounds[i];
    const original = oldHand.indexOf(Number(el.dataset.handCard));
    const old = i >= to ? i + from - to : i;
    const before = original < 0 ? old : original;
    const dx = x + old * step + (step - gap) / 2 - (r.left - box.left + r.width / 2);
    const start = { translate: dx + 'px 0', scale: (step - gap) / r.width + ' 1' };
    if (boss || action?.refilled?.includes(Number(el.dataset.handCard))) {
      fx.play(
        el,
        [
          { opacity: 0, visibility: 'hidden', translate: '0 -15px', rotate: '-4deg' },
          { opacity: 1, translate: '0 0', rotate: '0deg' },
        ],
        settle + 120 + i * 36,
        245,
      );
    } else {
      if (before !== old)
        fx.play(
          el,
          [{ transform: 'translateX(' + (before - old) * r.width + 'px)' }, { transform: 'none' }],
          drop ? 320 : 0,
          225,
        );
      fx.play(el, [start, { translate: '0 0', scale: '1 1' }], settle, 245);
    }
  });
  fx.hit(at + 205);
  fx.flare(root.querySelector('.tray .pile'), at + 165);
  fx.play(
    fan,
    [{ translate: '0 0' }, { translate: '-3px 1px' }, { translate: '2px 0' }, { translate: '0 0' }],
    at + 205,
    150,
  );
}

export function useRestrictions(board, run, rules, covered, sound) {
  const { deal: d, lastAction: a } = run.encounter.engineState;
  const priorHand = useRef(d.hand),
    previous = useRef(a);
  const gate = run.encounterIndex,
    retry = run.gateLosses?.[gate] || 0;
  useLayoutEffect(() => {
    const prior = previous.current,
      oldHand = priorHand.current;
    priorHand.current = d.hand;
    previous.current = a;
    if (covered || run.opening || run.mode !== 'campaign' || reduced() || !board.current) return;
    const root = board.current,
      find = (s) => root.querySelector(s);
    const fresh = !a && !d.plays && !d.flips && !d.bankCount;
    const bank = a?.type === 'bank' && a !== prior;
    const flip = a?.type === 'flip' && a !== prior;
    if (!fresh && !bank && !flip) return;
    if ((fresh && d.curse) || (flip && !rules.maxFlips && d.curse?.id !== 'bell')) return;
    const fx = timeline(root, sound);
    const lead = rules.restrictionPreview ? 750 : 0;
    const gap = rules.restrictionPreview ? 1250 : 0;
    const stamp = (el, at) =>
      fx.play(
        el,
        [
          { opacity: 0, scale: '1.65', rotate: '-10deg' },
          { opacity: 1, scale: '.91', rotate: '2deg', offset: 0.73 },
          { scale: '1', rotate: '0deg' },
        ],
        at,
        310,
      );
    const tax = find('.bankLevy'),
      count = find('.flipCount');
    if (fresh && !d.curse) {
      const hand = d.startingCapacity < 8;
      const range = rules.snapLimit < 10;
      const target = hand ? find('.tray .pile') : range ? find('.loadout-limit span') : tax || count;
      if (!target) {
        fx.cleanup();
        return;
      }
      const full = !retry && gate === 0;
      if (!full) fx.flare(target, 0);
      else {
        // In the showcase each impact leaves its mark for the following cast.
        const launch = (targets, start) => {
          const fire = () => fx.send(targets,575);
          if (start) fx.delay(fire,start);
          else fire();
        };
        const portrait = find('.watcher .oe-portrait');
        fx.flare(portrait, lead);
        if (hand) {
          const start = lead + 3 * gap;
          fx.flare(target, start + 565);
          if (start) fx.flare(portrait,start);
          changeHand(root, fx, 8, d.startingCapacity, null, 0, [], start);
          fx.play(target,[{opacity:0},{opacity:1}],start+800,140);
        }
        if (range) {
          const limit = find('.loadout-limit span');
          fx.flare(limit,lead+565);
          launch([...root.querySelectorAll('.edgeImpact')],lead);
          fx.hit(lead+575,'throneImpact');
          root.querySelectorAll('.scorchedArc').forEach(el => {
            const stop = Number(el.dataset.stop);
            fx.play(el,[{transform:'rotate(90deg)'}, {transform:'rotate('+(stop-1.4)+'deg)',offset:.78},
              {transform:'rotate('+stop+'deg)'}],lead+575,320);
          });
          root.querySelectorAll('.lostTick,.previousTick').forEach(el =>
            fx.play(el,[{opacity:1},{opacity:Number(el.getAttribute('opacity'))}],lead+575,220));
          root.querySelectorAll('.newEdge').forEach(el => fx.play(el,[{opacity:0},{opacity:1}],lead+715,150));
          fx.play(limit,[{opacity:0},{opacity:1}],lead+700,160);
        }
        for (const badge of [count,tax].filter(Boolean)) {
          const start = lead + (badge === tax ? gap * 2 : gap);
          const at = start + 575;
          if (start) fx.flare(portrait,start);
          launch([badge],start);
          fx.flare(badge,at-10);
          stamp(badge,at);
          fx.hit(at, badge === tax ? 'clockCatch' : 'forgeHit');
          if (badge === tax) fx.play(find('.loadout-limit small'), [{opacity:0},{opacity:1}],at,180);
          fx.play(badge.closest('button'), [{translate:'0 0'},{translate:'0 3px'},{translate:'0 -1px'},{translate:'0 0'}],at,170,'none');
        }
        if (!hand)
          root.querySelectorAll('.fan .paper').forEach((el, i) =>
            fx.play(
              el,
              [
                { opacity: 0, visibility: 'hidden', translate: '0 -14px' },
                { opacity: 1, translate: '0 0' },
              ],
              845 + i * 32,
              220,
            ),
          );
      }
    }
    if (bank) {
      if (a.oldCap > a.newCap) changeHand(root, fx, a.oldCap, a.newCap, a, d.curse?.locked || 0, oldHand);
      else if (a.oldCap > 2 && a.modifiersApplied?.includes('vault_seal')) {
        const slot = [...root.querySelectorAll('.fan > :not(.sealedSlot)')].at(-1);
        const shield = document.createElement('div');
        shield.className = 'vaultWard';
        const r = slot.getBoundingClientRect(),
          b = fx.layer.getBoundingClientRect();
        Object.assign(shield.style, {
          left: r.left - b.left + r.width / 2 + 'px',
          top: r.top - b.top + r.height / 2 + 'px',
        });
        fx.layer.append(shield);
        fx.send([slot], 320, {duration:250});
        fx.play(
          shield,
          [
            { opacity: 0, scale: '.3' },
            { opacity: 1, scale: '1.2', offset: 0.35 },
            { opacity: 1, scale: '1', offset: 0.7 },
            { opacity: 0, scale: '1.25' },
          ],
          140,
          650,
          'both',
        );
        fx.hit(320, 'shield');
      }
      if (a.taxPaid > 0 && tax) {
        fx.flare(tax, 120);
        collectTax(fx, tax, a);
      }
    }
    if (flip && d.curse?.id === 'bell' && d.bellCount === 0) {
      // First the previous bonuses expire, then this card earns its own factor.
      const b = fx.layer.getBoundingClientRect();
      const spans = [...root.querySelectorAll('.tiers .FLIP span,.tiers .JACKPOT span')];
      const bounds = spans.map(span => span.getBoundingClientRect());
      for (const [i, span] of spans.entries()) {
        const reset = document.createElement('span');
        reset.className = 'tollReset';
        reset.textContent = '×1';
        const r = bounds[i];
        Object.assign(reset.style, {
          left: r.left - b.left + r.width / 2 + 'px',
          top: r.top - b.top + r.height / 2 + 'px',
        });
        fx.layer.append(reset);
        fx.play(
          span,
          [
            { opacity: 0, scale: '.7' },
            { opacity: 1, scale: '1' },
          ],
          330,
          160,
        );
        fx.play(
          reset,
          [
            { opacity: 1, scale: '1.3' },
            { opacity: 1, scale: '1', offset: 0.66 },
            { opacity: 0, scale: '.85' },
          ],
          0,
          365,
          'both',
        );
      }
    }
    if (flip && count) {
      fx.flare(count, 0);
      fx.play(count,[{translate:'0 -3px',scale:'1.24'},{translate:'0 1px',scale:'.96'},{translate:'0 0',scale:'1'}],0,220);
      fx.hit(0, 'clockTick');
    }
    fx.delay(fx.cleanup, 1500 + lead + gap * 3);
    return fx.cleanup;
  }, [board, covered, a, gate, retry, run.mode, run.opening, d.startingCapacity, rules.snapLimit]);
}
