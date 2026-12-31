import React, { useLayoutEffect, useRef } from 'react';
import { cardShards } from './CardBreak.jsx';
import { reduced } from './Effects.jsx';
import './restrictions.css';

export function FlipSeal({ left, bell }) {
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
  if (left == null) return null;
  return (
    <svg className="flipChain" viewBox="0 0 100 30" aria-hidden="true">
      {Array.from({ length: 11 }, (_, i) => (
        <ellipse
          key={i}
          cx={i * 10}
          cy={13 + Math.sin((i * Math.PI) / 10) * 6}
          rx="7"
          ry={i % 2 ? 2 : 4}
          stroke="url(#brass)"
          strokeWidth="2.6"
          fill="#221717"
        />
      ))}
      {!left && (
        <path d="M43 13V9a7 7 0 0 1 14 0V13H61V28H39V13Z" stroke="#ffd790" strokeWidth="3" fill="#931f12" />
      )}
    </svg>
  );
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
  return { layer, play, hit, flare, cleanup, delay };
}

function breakSlot(fx, slot, at, boss) {
  const { play } = fx;
  slot.classList.add(boss ? 'bloodSlot' : 'goldSlot');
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
    slot.parentElement.append(ember);
    ember.style.left = 'calc(' + slot.style.left + ' + ' + slot.offsetWidth / 2 + 'px)';
    ember.style.top = 'calc(' + slot.style.top + ' + ' + slot.offsetHeight * 0.46 + 'px)';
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

// Three hooked talons close on the Bank quote, then pull a spark up toward the rival.
function collectTax(fx, badge, at) {
  const b = fx.layer.getBoundingClientRect(),
    r = badge.getBoundingClientRect();
  const x = r.left - b.left + r.width / 2,
    y = r.top - b.top + r.height / 2;
  for (let i = -1; i <= 1; i++) {
    const talon = document.createElement('i');
    talon.className = 'levyTalon';
    talon.style.left = x + 'px';
    talon.style.top = y + 'px';
    fx.layer.append(talon);
    fx.play(
      talon,
      [
        { opacity: 0, transform: 'translate(' + (-38 + i * 13) + 'px,-40px) rotate(-55deg)' },
        { opacity: 1, offset: 0.36, transform: 'translate(' + (i * 9 - 5) + 'px,0) rotate(-25deg)' },
        { opacity: 1, offset: 0.54, transform: 'translate(' + (i * 4 - 5) + 'px,-3px) rotate(-18deg)' },
        { opacity: 0, transform: 'translate(-26px,-38px) scale(.4)' },
      ],
      at + 25 * i,
      410,
      'both',
    );
  }
}
function changeHand(root, fx, from, to, action, sealed, oldHand = []) {
  const fan = root.querySelector('.fan'),
    cards = [...fan.children];
  const box = fx.layer.getBoundingClientRect(),
    first = cards[0].getBoundingClientRect();
  const style = getComputedStyle(fan),
    gap = parseFloat(style.columnGap) || 0;
  const total = fan.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const step = (total + gap) / Math.max(6, from + sealed);
  const x =
    fan.getBoundingClientRect().left - box.left + (fan.clientWidth - (from + sealed) * step + gap) / 2;
  const y = first.top - box.top;
  const boss = !action,
    drop = action?.dropped != null,
    at = boss ? 350 : drop ? 555 : 280;
  const settle = at + 245;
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
    if (i >= to) breakSlot(fx, slot, at + (i - to) * 75, boss);
    else fx.play(slot, [{ opacity: 1 }, { opacity: 0 }], settle + 90, 190, 'forwards');
  }
  cards.forEach((el, i) => {
    const r = el.getBoundingClientRect();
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
    const stamp = (el) =>
      fx.play(
        el,
        [
          { opacity: 0, scale: '1.65', rotate: '-10deg' },
          { opacity: 1, scale: '.91', rotate: '2deg', offset: 0.73 },
          { scale: '1', rotate: '0deg' },
        ],
        220,
        350,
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
      fx.flare(target, 180);
      if (!retry && gate === 0) {
        fx.flare(find('.watcher .oe-portrait'), 0);
        if (hand) changeHand(root, fx, 8, d.startingCapacity, null, 0);
        if (range)
          root
            .querySelectorAll('.rangeJaw')
            .forEach((el) =>
              fx.play(
                el,
                [
                  { transform: 'rotate(88deg)' },
                  { transform: 'rotate(80deg)', offset: 0.82 },
                  { transform: 'rotate(82deg)' },
                ],
                175,
                460,
              ),
            );
        if (count) stamp(find('.flipChain'));
        if (tax || count) stamp(target);
        if (tax) collectTax(fx, tax, 315);
        if (!hand) fx.hit(485);
        if (!hand)
          root.querySelectorAll('.fan .paper').forEach((el, i) =>
            fx.play(
              el,
              [
                { opacity: 0, visibility: 'hidden', translate: '0 -14px' },
                { opacity: 1, translate: '0 0' },
              ],
              600 + i * 32,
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
        collectTax(fx, tax, 30);
      }
    }
    if (flip && d.curse?.id === 'bell' && d.bellCount === 0) {
      // First the previous bonuses expire, then this card earns its own factor.
      for (const span of root.querySelectorAll('.tiers .FLIP span,.tiers .JACKPOT span')) {
        const reset = document.createElement('span');
        reset.className = 'tollReset';
        reset.textContent = '×1';
        const r = span.getBoundingClientRect(),
          b = fx.layer.getBoundingClientRect();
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
      fx.hit(0, 'clockTick');
    }
    fx.delay(fx.cleanup, 1500);
    return fx.cleanup;
  }, [board, covered, a, gate, retry, run.mode, run.opening, d.startingCapacity, rules.snapLimit]);
}
