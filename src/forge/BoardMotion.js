import {useLightEffects} from './visualEffects.js';
import {rites} from '../premium/recruitment.js';
import {curseView} from '../external/overswingCurses.js';
import {crossingCue} from '../external/overswingFeedback.js';
import { useLayoutEffect, useRef } from 'react';
import { reduced } from './Effects.jsx';

const gold = '#ffc44a',
  frost = '#5be9ff',
  violet = '#da8bff',
  ember = '#ff5425';
const tau = Math.PI * 2;
const ease = (t) => 1 - (1 - t) ** 3;

// Use the resolved action, never the pressed button. Loading a save, opening
// a sheet or drawing a new score frame must not replay a reward.
export function useBoardMotion(run, limit, source, sound, guarding) {
  const root = useRef(null);
  const { engineState, challenge } = run.encounter;
  const { lastAction: action, deal } = engineState;
  const armed = !!run.wildShieldArmed;
  const light = useLightEffects();
  const previous = useRef(null);
  const audio=useRef(sound);
  audio.current=sound;
  // The first eligible BANK can follow a move or a restored save. Only the
  // live transition gets a trail. The eye glow persists while BANK is ready.
  const ready=useRef(guarding);
  useLayoutEffect(()=>{
    const entering=guarding&&!ready.current;
    ready.current=guarding;
    if(!entering||light||reduced())return;
    const el=root.current;
    const portrait=el.querySelector('.loadout-details .hallPortrait');
    const bank=el.querySelector('.os8-bank');
    if(!portrait||!bank)return;
    const rect=el.getBoundingClientRect();
    const point=node=>{
      const r=node.getBoundingClientRect();
      return (r.left+r.width/2-rect.left)+' '+(r.top+r.height/2-rect.top);
    };
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('class','guardTrail');
    svg.setAttribute('viewBox','0 0 '+rect.width+' '+rect.height);
    svg.setAttribute('aria-hidden','true');
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d','M '+point(portrait)+' C 0 '+rect.height*.6+' '+rect.width*.98+' '+rect.height*.47+' '+point(bank));
    path.setAttribute('pathLength','1');
    svg.append(path);
    el.append(svg);
    const timer=setTimeout(()=>svg.remove(),960);
    return ()=>{clearTimeout(timer);svg.remove()};
  },[guarding,light]);
  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = { action, armed, deal, challenge, gate: run.encounterIndex };
    if (!old || old.gate !== run.encounterIndex || !root.current) return;
    const shield = armed && !old.armed;
    if (!shield && (!action || action === old.action)) return;
    const a = shield ? { type: 'wild', wildId: 'shield' } : action;
    const hero = (challenge?.heroCount || 0) > (old.challenge?.heroCount || 0);
    if(hero)audio.current?.play({type:(rites[run.heroId]||rites.warden).sound});
    if(reduced()||a.type==='burn')return;
    return playMotion(root.current, a, old.deal, deal, limit, hero&&run.heroId, source?.current, light);
  }, [action, armed, deal, challenge, run.encounterIndex, limit, source, light]);
  return root;
}

// The needle carries the game state, including the boundary hit on a snap.
// Keep this one transform and its sound timing even without the effects layer.
function sweepNeedle(needle, a, before, deal, limit, crossing, discovery) {
  const scale = !before.curse && limit < 10 ? 10 : limit;
  const rot = (n) => 'rotate(' + (n * 78) / scale + 'deg)';
  const end = deal.S;
  const edges = curseView(before,{snapLimit:before.curse?.id==='scale'?limit-2:limit});
  const peak = a.snap ? (a.to<0 ? edges.left : edges.right) : end;
  const rebound = Math.sign(peak - a.from) * Math.min(0.55, Math.abs(peak - a.from) * 0.09);
  let motion;
  if (crossing) {
    // Explicit half-tick keyframes leave a readable 100 ms at the centre
    // even on a long throw. The glow and bell share that zero keyframe.
    const {at: zero} = crossing;
    const half = Math.sign(a.from) * .5;
    const duration = discovery ? 590 : 470;
    motion = needle.animate([
      {transform: rot(a.from), easing: 'cubic-bezier(.32,.06,.55,.86)'},
      {transform: rot(half), offset: (zero - 50) / duration},
      {transform: rot(0), offset: zero / duration},
      {transform: rot(-half), offset: (zero + 50) / duration, easing: 'ease-in-out'},
      {transform: rot(end), offset: .65},
      {transform: rot(end + rebound), offset: .76, easing: 'ease-out'},
      {transform: rot(end - rebound * .22), offset: .89},
      {transform: rot(end)},
    ], duration);
  } else {
    motion = needle.animate([
      { transform: rot(a.from) },
      { transform: rot(peak), offset: 0.46 },
      ...(discovery || a.resetFour || a.zeroBreak ? [{transform:rot(peak),offset:.60}] : []),
      { transform: rot(a.snap ? -Math.sign(peak) * 0.85 + end : end + rebound), offset: 0.71 },
      { transform: rot(end - rebound * 0.22), offset: 0.87 },
      { transform: rot(end) },
    ], {duration: a.snap ? 670 : discovery ? 590 : 470, easing: 'ease-out'});
  }
  return {motion, peak, scale, end};
}

function playMotion(board, a, before, deal, limit, hero, source, light) {
  if (!board.animate) return;
  const isMove = a.type === 'flip' || a.type === 'steer';
  if (!isMove && light) return;
  const crossing = crossingCue(a);
  const needle = board.querySelector('.needle');
  const discovery = board.classList.contains('firstJackpot');
  const sweep = isMove ? sweepNeedle(needle, a, before, deal, limit, crossing, discovery) : null;
  const cancelSweep = () => sweep?.motion.cancel();
  if (light) return cancelSweep;

  const bounds = board.getBoundingClientRect();
  const w = bounds.width,
    h = bounds.height;
  if (!w || !h) return cancelSweep;
  const find = (sel) => board.querySelector(sel);
  const center = (rect) =>
    rect && [rect.left - bounds.left + rect.width / 2, rect.top - bounds.top + rect.height / 2];
  const at = (sel) => center(find(sel)?.getBoundingClientRect());
  const meter = find('.dial').getBoundingClientRect();
  const hub = [w / 2, meter.bottom - bounds.top - meter.height * 0.015];
  const enemy = [w / 2, hub[1] - meter.height * 0.73];
  const pot = at('.math > span:first-child');
  const multiplier = at('.math > span:nth-child(2)');
  const payout = at('.math > span:last-child');
  const goal = at('.goal');
  const animations = sweep ? [sweep.motion] : [],
    effects = [];
  const animate = (el, frames, duration, delay = 0, easing = 'ease-out') => {
    if (el) animations.push(el.animate(frames, { duration, delay, easing }));
  };
  const pulse = (el, delay = 0) =>
    animate(
      el,
      [{ scale: '1' }, { scale: '1.07', filter: 'brightness(1.65)', offset: 0.32 }, { scale: '1' }],
      360,
      delay,
    );
  const add = (delay, duration, paint) => effects.push({ delay, duration, paint });

  // Draw in board pixels. Only one transient surface per move, with no
  // per-frame layout reads, DOM particles or idle animation loop.
  const layer = document.createElement('canvas');
  layer.className = 'boardMotion';
  layer.setAttribute('aria-hidden', 'true');
  const pixel = Math.min(devicePixelRatio || 1, 2);
  layer.width = Math.round(w * pixel);
  layer.height = Math.round(h * pixel);
  const ctx = layer.getContext('2d');
  if (!ctx) return cancelSweep;
  ctx.scale(pixel, pixel);
  ctx.lineCap = 'round';
  function line(points, color, thickness) {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.lineWidth = thickness;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  function glow([x, y], color, radius) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, '#fff9ce');
    g.addColorStop(0.24, color);
    g.addColorStop(1, color + '00');
    ctx.fillStyle = g;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  function stream(from, to, color, delay = 0, bend = 0, duration = 400) {
    if (!from || !to) return;
    const point = (t) => [
      from[0] + (to[0] - from[0]) * t + Math.sin(t * Math.PI) * bend,
      from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * w * 0.055,
    ];
    add(delay, duration, (t) => {
      const head = Math.min(1, t * 1.23);
      for (let i = 10; i > 0; i--) {
        const s = head - i * 0.028;
        if (s < 0) continue;
        ctx.globalAlpha = (1 - i / 11) * Math.min(1, (1 - t) * 6);
        line([point(s), point(s + 0.028)], color, 4);
        line([point(s), point(s + 0.028)], '#fff8cf', 1.3);
      }
      glow(point(head), color, w * 0.033);
    });
  }
  function sparks(p, color, delay = 0, count = 13, radius = 0.14, bloom = 1) {
    if (!p) return;
    add(delay, 540, (t) => {
      ctx.globalAlpha = bloom * (1 - t) ** 2;
      glow(p, color, w * 0.09);
      for (let i = 0; i < count; i++) {
        const angle = i * 2.4,
          r = w * radius * (0.45 + ((i * 7) % 13) / 20);
        const point = (u) => [
          p[0] + Math.cos(angle) * r * ease(u),
          p[1] + Math.sin(angle) * r * ease(u) + w * 0.11 * u * u,
        ];
        ctx.globalAlpha = 1 - t;
        line(
          [point(Math.max(0, t - 0.058)), point(t)],
          i % 3 ? color : '#fff6cb',
          i % 2 ? 1.4 : 2.2,
        );
      }
    });
  }
  function ward(absorb, target=pot, color=frost) {
    const [x, y] = target,
      r = color===gold ? Math.min(w*.065, x-4, w-x-4) : w*.093;
    add(absorb ? 240 : 70, 680, (t) => {
      ctx.translate(x, y);
      const k = color===gold ? .35+.65*ease(Math.min(1,t*3)) : absorb ? 1 + 0.45 * ease(t) : 0.45 + 0.55 * ease(Math.min(1, t * 2));
      ctx.scale(k, k);
      ctx.globalAlpha = Math.min(1, (1 - t) * 3);
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r, -r * 0.65);
      ctx.quadraticCurveTo(r, r * 0.55, 0, r * 1.1);
      ctx.quadraticCurveTo(-r, r * 0.55, -r, -r * 0.65);
      ctx.closePath();
      ctx.fillStyle = color+'55';
      ctx.fill();
      ctx.shadowColor = color;
      ctx.shadowBlur = 9;
      ctx.strokeStyle = color===gold?'#fff2ad':'#deffff';
      ctx.lineWidth = 2.4;
      ctx.stroke();
    });
    sparks(target, color, absorb ? 350 : 260);
  }

  if (isMove) {
    if (discovery) {
      // Hold the pointer at impact, then send a pair of ripples across the dial.
      add(195, 590, t => {
        ctx.translate(...hub);
        ctx.shadowColor = '#ff2414';
        ctx.shadowBlur = 10;
        for (const offset of [0, .14]) {
          const progress = (t - offset) / (1 - offset);
          if (progress < 0) continue;
          ctx.globalAlpha = (1 - progress) ** 1.4;
          ctx.strokeStyle = offset ? '#ffb459' : '#ff3929';
          ctx.lineWidth = w * .012 * (1 - progress);
          ctx.beginPath();
          ctx.arc(0, 0, w * (.04 + .61 * ease(progress)), Math.PI, Math.PI * 2);
          ctx.stroke();
        }
      });
    }
    const {peak, scale, end} = sweep;
    if (crossing) {
      const {at: zero, power} = crossing;
      const flash = [
        {filter:'none'},
        {filter:'brightness('+(2.55+power)+') drop-shadow(0 0 9px #ffbf38)', offset:.25},
        {filter:'brightness(1.8) drop-shadow(0 0 5px #ff950a)', offset:.50},
        {filter:'none'},
      ];
      animate(needle.firstElementChild, flash, 200, zero - 50, 'linear');
      const flame = needle.querySelector('.liveFlame');
      animate(flame, flash.map((frame, i) => ({
        ...frame, scale: String([1, 1.23 + power * .2, 1.14, 1][i]),
      })), 200, zero - 50, 'linear');
      const radius = Number(flame.parentNode.dataset.radius);
      const tip = [hub[0], hub[1] - radius * .78 * meter.height / 666];
      sparks(tip, gold, zero, 18 + Math.round(power * 16), .16 + power * .1, .42);
    }
    // Run the reflection underneath the value plaque, then light the pivot.
    const strength = Math.min(1, Math.abs(peak - a.from) / limit);
    const settle = crossing ? crossing.at : a.snap ? 410 : 210;
    if (deal.curse?.locked < before.curse?.locked) {
      const slot = at('.fan .emptySocket:not(.sealedSlot):last-of-type') || at('.fan .emptySocket');
      if (slot) {
        stream(hub, slot, gold, 215, 44, 320);
        sparks(slot, gold, 520, 19, .2);
      }
    }
    if (deal.curse?.scars > before.curse?.scars) {
      const slot = at('.sealedSlot.scar:last-child');
      if (slot) sparks(slot, ember, 335, 22, .2);
    }
    if (a.resetFour || a.zeroBreak) {
      // The eased needle hits its 46% keyframe about 145 ms into the move.
      // Hold the first kick across a frame even on a 30 Hz display.
      const kick = Math.sign(end - a.from) * (a.resetFour ? 3 : 2.5);
      const recoil = [
        [0, 0, 0], [.08, 1, .95], [.20, 1, .95],
        [.32, -.82, -.68], [.42, -.82, -.68],
        [.54, .62, .42], [.66, -.43, -.3], [.78, .26, .2], [.89, -.13, -.1], [1, 0, 0],
      ];
      animations.push(find('.furnace').animate(
        recoil.map(([offset, x, y]) => ({
          offset,
          translate: x * kick + '% ' + y * 1.45 + '%',
          // Overscan keeps the moving artwork inside the fixed instrument frame.
          scale: String(1 + Math.abs(x * kick) / 50),
        })),
        { duration: 340, delay: 145, easing: 'linear' },
      ));
      const mark = '[data-reset="' + end + '"]';
      sparks(at(mark+' .bone'), '#e51830', 145, 16, .12);
      animate(find(mark+' .bone'),[
        {scale:'1'}, {scale:'1.29',filter:'brightness(2)',offset:.16},
        {scale:'.88',offset:.36}, {scale:'1'}
      ],480,settle);
      animate(find(mark+' .biteTrace'),[
        {opacity:1,strokeDasharray:'0 100'}, {opacity:1,strokeDasharray:'100 100',offset:.56},
        {opacity:0,strokeDasharray:'100 100'}
      ],530,settle);
      // Stop at the hub. The dial itself paints the rest under the pin.
      for(const [i,el] of [...board.querySelectorAll('.tiers button')].entries()){
        const from=center(el.getBoundingClientRect());
        stream(from,hub,'#cb1427',settle+i*40,(from[0]-hub[0])*.22,320);
        animate(el,[{filter:'none'},{filter:'sepia(1) saturate(6) hue-rotate(315deg)',offset:.28},{filter:'none'}],440,settle+i*40);
      }
      pulse(find('.math > span:nth-child(2)'),settle+180);
    }
    if (deal.curse?.id==='abyss' && a.zeroBreak) {
      stream(multiplier,hub,violet,170,-20,300);
      pulse(find('.engraving.abyss'),190);
    }
    if (deal.curse?.id==='crown' && deal.crownBonus < before.crownBonus)
      pulse(find('.engraving.crown'),135);
    if (!a.resetFour && !a.zeroBreak) {
      animate(find('.shaftGlint'), [
        { transform: 'translateY(-290px)', opacity: 0 },
        { transform: 'translateY(-152px)', opacity: .58 + .42 * strength },
        { transform: 'translateY(-32px)', opacity: 0 },
      ], 200, settle);
      animate(find('.hubFlash'), [
        { opacity: 0 }, { opacity: .4 + .6 * strength, offset: .22 }, { opacity: 0 },
      ], 245, settle + 120);
    }
    if (a.type === 'steer' && source?.card === a.card) {
      const start = center(source.rect);
      stream(start, hub, a.polarityReversed ? frost : gold, 0, (w / 2 - start[0]) * 0.28, 320);
      if (a.polarityReversed) stream(hub, start, ember, 40, (start[0] - w / 2) * 0.3, 350);
    }
    if (a.snap) {
      const theta = peak * 78 / scale * Math.PI / 180;
      const edge = [hub[0] + Math.sin(theta)*meter.width*.36, hub[1] - Math.cos(theta)*meter.height*.38];
      sparks(edge, a.shielded ? frost : ember, 255, 30, 0.28);
      if (a.shielded) {
        stream(edge, pot, frost, 120, 20, 275);
        ward(true);
      } else {
        animate(
          find('.instrument'),
          [0, -5, 4, -3, 2, 0].map((x) => ({ translate: x + 'px 0' })),
          290,
          245,
        );
        add(250, 720, (t) => {
          const r = w * (.024 + .083 * t);
          for (let i = -1; i <= 1; i++) {
            const x = edge[0] + i * r * .7 - Math.sign(a.to) * w * .074 * t;
            const y = edge[1] - w * t * (.18 + .04 * i);
            const haze = ctx.createRadialGradient(x, y, 0, x, y, r);
            haze.addColorStop(0, '#ffdbac');
            haze.addColorStop(1, '#95889800');
            ctx.globalAlpha = .35 * (1 - t);
            ctx.fillStyle = haze;
            ctx.fillRect(x - r, y - r, 2*r, 2*r);
          }
        });
        add(245, 490, (t) => {
          ctx.globalAlpha = (1 - t) ** 2;
          for (const dir of [-1, 1]) {
            const x = edge[0],
              y = edge[1],
              dx = -Math.sign(a.to) * w;
            line(
              [
                [x, y],
                [x + dx * 0.066, y + dir * 13],
                [x + dx * 0.09, y + dir * 10],
                [x + dx * 0.146, y + dir * 29],
                [x + dx * 0.206, y + dir * 33],
              ],
              '#ffcb88',
              2,
            );
          }
        });
      }
    }
    // Replay reactions on the existing portrait. Remounting the image on
    // every pendulum change reset its loaded state and faded it in again.
    if (a.snap && !a.shielded) {
      animate(find('.watcher'), [
        { scale: '1', filter: 'none' },
        { scale: '1.5', filter: 'saturate(2)', offset: .35 },
        { scale: '1', filter: 'none' },
      ], 580, 0, 'ease');
    } else if (a.swung) {
      animate(find('.watcher'), [
        { translate: '0 0', filter: 'none' },
        { translate: '0 -18%', filter: 'brightness(2.5)', offset: .4 },
        { translate: '0 0', filter: 'none' },
      ], 600, 0, 'ease');
    }
    if (crossing || (a.snap && !a.shielded)) {
      const opponent = find('.watcher .oe-portrait') || find('.furnace');
      animate(
        opponent,
        [
          { filter: 'brightness(1)' },
          { filter: 'brightness(1.48) saturate(1.4)', offset: 0.2 },
          { filter: 'brightness(1)' },
        ],
        390,
        205,
      );
    }
  }
  const factors = [
    ['SWING', 'W'],
    ['FLIP', 'flipFactor'],
    ['JACKPOT', 'jackpotFactor'],
  ];
  for (const [label, key] of factors) {
    const button = find('.tiers .' + label);
    if (!button) continue;
    if (deal[key] > before[key]) {
      if (label === 'SWING' && crossing) {
        // At discovery the chip is still flying in. Target its resting slot
        // instead of sampling the zoomed button's transient bounding box.
        const first = board.classList.contains('firstSwing');
        const target = at(first ? '.tiers' : '.tiers .SWING');
        target[0] -= .31 * button.offsetWidth; // Hit the flame emblem, leaving the value clear.
        const impact = first ? 720 : crossing.impact;
        const depart = crossing.at + 70;
        stream(hub, target, gold, depart, -w * .085, (impact - depart) * 1.23);
        sparks(target, gold, impact, 9, .08, .6);
        pulse(button, impact);
        stream(target, multiplier, gold, impact, 12, 235);
        continue;
      }
      pulse(button, 180);
      stream(at('.tiers .' + label), multiplier, gold, 155, 9, 300);
      if (label === 'JACKPOT' && a.type === 'flip' && a.swung) {
        stream(at('.tiers .JACKPOT'), enemy, gold, 180, w * 0.11, 420);
        sparks(enemy, gold, 510, 36, 0.34);
        add(485, 840, (t) => {
          ctx.translate(enemy[0], enemy[1] - w * 0.055 * ease(t));
          const r = w * 0.085 * (0.5 + 0.5 * ease(Math.min(1, t * 4)));
          ctx.globalAlpha = Math.min(1, t * 8, (1 - t) * 4);
          ctx.shadowBlur = 12;
          ctx.shadowColor = '#ff7400';
          const points = [
            [-1, -0.46],
            [-0.45, -0.04],
            [0, -0.8],
            [0.45, -0.04],
            [1, -0.46],
            [0.74, 0.36],
            [-0.74, 0.36],
            [-1, -0.46],
          ];
          const metal = ctx.createLinearGradient(0, -r, 0, r * 0.5);
          metal.addColorStop(0, '#fff9c1');
          metal.addColorStop(0.45, '#ffbd36');
          metal.addColorStop(0.8, '#9f3d07');
          metal.addColorStop(1, '#ffd94d');
          line(
            points.map(([x, y]) => [x * r, y * r]),
            '#fff2a5',
            2.5,
          );
          ctx.fillStyle = metal;
          ctx.fill();
          for (const [x, y] of [points[0], points[2], points[4]]) glow([x * r, y * r], gold, 6);
          ctx.fillStyle = '#9d181f';
          line(
            [
              [0, -0.28 * r],
              [0.14 * r, 0],
              [0, 0.26 * r],
              [-0.14 * r, 0],
              [0, -0.28 * r],
            ],
            '#ffedab',
            1.5,
          );
          ctx.fill();
          line(
            [
              [-r * 0.69, r * 0.54],
              [r * 0.69, r * 0.54],
            ],
            gold,
            3,
          );
        });
      }
    } else if (a.type === 'bank' && before[key] > (key === 'W' ? 0 : 1)) {
      stream(at('.tiers .' + label), payout, gold, 0, 0, 265);
    }
  }
  if (a.type === 'bank') {
    stream(pot, payout, gold, 0, 0, 300);
    if (a.taxPaid > 0) pulse(find('.loadout-limit small'),200);
    const hits = a.hits || [];
    const royal = hits.some(id => ['Jack','Queen','King'].includes(id));
    const sources = [...board.querySelectorAll('.loadout-slot')].filter(
      el => hits.includes(el.dataset.family));
    if (royal && find('.os8-summon')) sources.push(find('.os8-summon'));
    // Resolve the charged sources in a short cascade. All trails share
    // the board surface and are cancelled together on the next move.
    const color = hits.includes('trio') ? violet : royal ? frost : gold;
    sources.forEach((el, i) => {
      pulse(el, i * 50);
      stream(center(el.getBoundingClientRect()), hub, color, i * 50, -w * .08, 255);
    });
    if (hits.length) {
      stream(at('.os8-bank'), hub, gold, 0, w * .12, 315);
      add(210, 395, t => {
        ctx.translate(...hub);
        ctx.globalAlpha = Math.sin(Math.PI * t) * .88;
        for (let i = 0; i < 3; i++) {
          const angle = -Math.PI + i * Math.PI / 3;
          ctx.beginPath();
          ctx.arc(0, 0, w * (.06 + .29 * ease(t)), angle, angle + Math.PI / 3 * (1-t));
          ctx.strokeStyle = i === 1 ? gold : color;
          ctx.lineWidth = 2.2 * (1 - t);
          ctx.stroke();
        }
      });
      sparks(hub, color, 266, hits.length > 2 ? 24 : 12);
      stream(hub, goal, color, 310, -w * .11, 410);
    } else stream(payout, goal, gold, 175, w * 0.09, 530);
    sparks(goal, color, 620, 19);
    pulse(find('.goal'), 575);
  }
  if (before.relicState?.crosses === 2 && !before.relicState.rhythmUsed &&
      a.type === 'steer' && !a.swung && !a.shielded) {
    const rhythm = find('[data-relic="executioners_rhythm"]');
    if (rhythm) {
      sparks(center(rhythm.getBoundingClientRect()), ember, 90, 9, .075);
      animate(rhythm, [{ filter: 'brightness(.55)' }, { filter: 'none' }], 360, 90);
    }
  }
  if (a.wildId === 'shield') {
    stream(at('.os8-ability-shield'), pot, frost, 0, -w * 0.16, 340);
    ward(false);
  }
  if (a.wildId === 'shuffle') {
    const fan = at('.fan');
    board.querySelectorAll('.fan [data-hand-card]').forEach((card, i) => {
      if (card.classList.contains('royal')) return;
      const dx = fan[0] - center(card.getBoundingClientRect())[0];
      animate(
        card,
        [
          { transform: 'none' },
          { transform: 'translate(' + dx + 'px,-8px) rotate(-24deg) scale(.72)', offset: 0.4 },
          { transform: 'translateY(-6px) rotate(4deg)', offset: 0.82 },
          { transform: 'none' },
        ],
        470,
        i * 12,
      );
    });
    add(0, 570, (t) => {
      ctx.translate(...fan);
      ctx.globalAlpha = Math.sin(Math.PI * t);
      for (let i = 0; i < 3; i++) {
        const angle = t * tau + (i * tau) / 3,
          r = w * (0.4 - 0.28 * Math.sin(t * Math.PI));
        ctx.beginPath();
        ctx.ellipse(0, 0, r, r * 0.38, -0.16, angle, angle + 1.44);
        ctx.strokeStyle = i ? violet : '#fff7fc';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    });
  }
  if (a.type === 'summon') {
    const royal = at('[data-hand-card="' + a.card + '"]');
    stream(at('.os8-summon'), royal, violet, 540, 35, 425);
    sparks(royal, violet, 885);
  }
  for (const id of new Set(a.modifiersApplied || [])) {
    const slot = find('.loadout-slot[data-relic="' + id + '"]');
    if (!slot || a.hits?.includes(slot.dataset.family)) continue;
    pulse(slot);
    stream(
      center(slot.getBoundingClientRect()),
      a.type === 'bank' ? payout : pot,
      violet,
      40,
      -w * 0.12,
      490,
    );
  }
  if (hero) {
    const portrait = find('.loadout-details .hallPortrait');
    const from=at('.loadout-details .hallPortrait');
    const color=hero==='warden'?gold:hero==='oracle'?frost:ember;
    const slot=[...board.querySelectorAll('.fan .emptySocket,.fan [data-hand-card]')].at(-1);
    const end=hero==='warden'?center(slot?.getBoundingClientRect())||at('.tray .pile'):
      hero==='oracle'?at('.os8-flip'):pot;
    pulse(portrait);
    stream(from,goal,color,0,0,320);
    sparks(goal,color,245,8,.08);
    stream(from,end,color,40,-w*.1,480);
    if(hero==='warden'){
      ward(true,end,color);
      pulse(slot,390);
      pulse(find('.tray .pile'),410);
    }else{
      sparks(end,color,420);
      pulse(find(hero==='oracle'?'.os8-next-flip-card':'.math > span:first-child'),405);
    }
  }
  let frame;
  if (effects.length) {
    board.appendChild(layer);
    const start = performance.now();
    const draw = (now) => {
      ctx.clearRect(0, 0, w, h);
      let active = false;
      const elapsed = now - (crossing ? sweep.motion.startTime ?? start : start);
      for (const { delay, duration, paint } of effects) {
        const t = (elapsed - delay) / duration;
        if (t >= 1) continue;
        active = true;
        if (t < 0) continue;
        ctx.save();
        paint(t);
        ctx.restore();
      }
      if (active) frame = requestAnimationFrame(draw);
      else layer.remove();
    };
    frame = requestAnimationFrame(draw);
  }
  return () => {
    cancelAnimationFrame(frame);
    layer.remove();
    animations.forEach((animation) => animation.cancel());
  };
}
