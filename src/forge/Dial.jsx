import {nearEdge,fourReset} from '../external/overswingCurses.js';
import React, { useRef } from 'react';
import {Engraving,Weight} from './CurseArt.jsx';
import { NeedleFire, Flame } from './NeedleFire.jsx';
import { EnemyPortrait } from '../external/OverswingEnemy.jsx';
import { ChapterScene } from '../premium/StoryInterlude.jsx';
import { storyChapter } from '../premium/story.js';

const signed = (n) => (n > 0 ? '+' + n : String(n).replace('-', '−'));
const point = (angle, r) => [
  Math.sin((angle * Math.PI) / 180) * r,
  -Math.cos((angle * Math.PI) / 180) * r,
];

// The same arc drives the tick positions, the indicator and the steering preview.
// The plate has a foreshortened vertical axis. Counter-scale the lettering.
export function Dial({ level, position, limit, preview, guide, reaction, view={left:-limit,right:limit} }) {
  const angle = (n) => (n * 78) / limit;
  const rotation = angle(position);
  const needle = useRef(null);
  const king = level === 30;
  return (
    <>
      {!king && (
        <>
          <ChapterScene chapter={storyChapter(level || 1)} decorative />
          <div key={position} className={'watcher ' + reaction} aria-hidden="true">
            <EnemyPortrait level={level} alt="" />
          </div>
        </>
      )}
      <svg className="dial" viewBox="0 114 900 666" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="moltenHub" cy=".38" r=".62">
            <stop stopColor="#fffdd1" />
            <stop offset=".27" stopColor="#ffdc51" />
            <stop offset=".6" stopColor="#ff7108" />
            <stop offset=".86" stopColor="#c42302" />
            <stop offset="1" stopColor="#4e0903" />
          </radialGradient>
          <radialGradient id="brassGlint">
            <stop stopColor="#fff" />
            <stop offset=".28" stopColor="#fff7bd" />
            <stop offset="1" stopColor="#ffac19" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="brass">
            {['#4a200e', '#c48336', '#fffbd0', '#ffc44d', '#7d3c13', '#fccc77', '#6d3210'].map(
              (c, i) => (
                <stop key={i} offset={i / 6} stopColor={c} />
              ),
            )}
          </linearGradient>
          <radialGradient id="enamel" cy=".95" r=".9">
            <stop stopColor="#302838" />
            <stop offset=".72" stopColor="#171620" />
            <stop offset="1" stopColor="#090b10" />
          </radialGradient>
          <radialGradient id="heat">
            <stop stopColor="#ff5700" />
            <stop offset=".43" stopColor="#ed0900" stopOpacity=".78" />
            <stop offset="1" stopColor="#990000" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g transform="translate(450 770) scale(1 .78)">
          {!king && (
            <>
              <path
                d="M-458 30 A458 458 0 0 1 458 30Z"
                fill="url(#enamel)"
                stroke="#261303"
                strokeWidth="28"
              />
              <path
                d="M-458 30 A458 458 0 0 1 458 30"
                fill="none"
                stroke="url(#brass)"
                strokeWidth="18"
              />
              <path
                d="M-446 30 A446 446 0 0 1 446 30"
                fill="none"
                stroke="#ffda8b"
                strokeWidth="3"
              />
            </>
          )}
          {!['scale','heat','walls','press'].includes(view.id) && [-1, 1].map((side) => (
            <g key={side} transform={'scale(' + side + ' 1)'}>
              <path d="M0 0L405 -178Q438 -110 437 0Z" fill="#bd0000" opacity=".29" />
              <ellipse cx="395" cy="-89" rx="62" ry="102" fill="url(#heat)" />
            </g>
          ))}
          <Engraving view={view} step={angle(1)}/>
          {nearEdge(view,position) && !['heat','walls','scale'].includes(view.id) && (
            <g transform={'scale(' + Math.sign(position) + ' 1)'}>
              <g className="hotChain" fill="none" stroke="#ffad53" strokeWidth="4">
                {Array.from({length: 7}, (_, i) => (
                  <ellipse key={i} cx="0" cy="-428" rx={i % 2 ? 8 : 14} ry="6"
                    transform={'rotate(' + (68 + i * 3) + ')'}/>
                ))}
              </g>
            </g>
          )}
          {guide && (
            <path
              d="M0 -346V0"
              className="lessonCenter"
              stroke="#ffce52"
              strokeWidth="5"
              strokeDasharray="14 10"
            />
          )}
          <path d="M-344 0A344 344 0 0 1 344 0" stroke="url(#brass)" strokeWidth="6" fill="none" />
          {Array.from({ length: limit * 2 + 1 }, (_, i) => {
            const n = i - limit,
              a = angle(n),
              edge = n<0 ? view.left : view.right,
              major = n===edge || (n%2===0 && (!view.id || Math.abs(edge-n)>1 || n===0));
            if(n<view.left || n>view.right)return null;
            const reset = view.id==='four' && fourReset(n);
            const [x, y] = point(a, 391);
            return (
              <g key={n}>
                <g transform={'rotate(' + a + ')'}>
                  <path d="M0 -341V-65" stroke="#f6b563" opacity=".14" strokeWidth="2" />
                  <rect
                    x={major ? -6 : -3}
                    y="-344"
                    width={major ? 12 : 6}
                    height={major ? 36 : 21}
                    rx="2"
                    fill={view.zero && Math.abs(n)<=view.zero ? "#e6adff" : "url(#brass)"}
                  />
                </g>
                {reset && (
                  <g className="resetTick" transform={'translate('+x+' '+y+') scale(1 1.23)'}>
                    <path d="M-46 -17L-34 -32H34L46 -17V18L0 36L-46 18Z"
                      fill="#721719" stroke="#ff9755" strokeWidth="4"/>
                    <g transform="translate(0 -70)">
                      <path d="M-48 0L-33 -25H33L48 0L33 25H-33Z"
                        fill="#37090e" stroke="#ff9755" strokeWidth="4"/>
                      <text y="15" textAnchor="middle" fontSize="45" fill="#ffd38c">×1</text>
                    </g>
                  </g>
                )}
                {major && (
                  <text
                    transform={'translate(' + x + ' ' + y + ') scale(1 1.23)'}
                    y="16"
                    fontSize={limit > 8 ? 44 : 49}
                    textAnchor="middle"
                    fill={reset?"#fff":"#fff0bc"}
                  >
                    {signed(n)}
                  </text>
                )}
              </g>
            );
          })}
          {preview != null && (
            <path
              className="route"
              d={
                'M' +
                point(rotation, 279) +
                'A279 279 0 0 ' +
                Number(position < preview) +
                ' ' +
                point(angle(preview), 279)
              }
              stroke="#ffdb5c"
              strokeWidth="8"
              strokeDasharray="13 12"
              fill="none"
            />
          )}
          <g ref={needle} className="needle" style={{ transform: 'rotate(' + rotation + 'deg)' }}>
            <path d="M-19 0L-7 -320H7L19 0Z" fill="url(#brass)" stroke="#ffe688" strokeWidth="3" />
            <path d="M0 -34V-317" stroke="#fff8ba" strokeWidth="4" />
            <ellipse className="shaftGlint" rx="22" ry="50" opacity="0" fill="url(#brassGlint)" />
            <Flame />
            {view.id==="heavy" && <Weight/>}
            <g transform={'translate(0 -212) rotate(' + -rotation + ') scale(1 1.22)'}>
              <path
                d="M-48 -12L-35 -24H35L48 -12V12L35 24H-35L-48 12Z"
                fill="#350802"
                stroke="url(#brass)"
                strokeWidth="5"
              />
              <text y="14" textAnchor="middle" fontSize="40" fill="#fff6cc">
                {signed(position)}
              </text>
            </g>
          </g>
          <g transform="scale(1 1.25)">
            {[55, 47, 37, 27].map((r, i) => (
              <circle
                key={r}
                r={r}
                fill={i % 2 ? 'url(#brass)' : '#431d0a'}
                stroke="#ffe195"
                strokeWidth="3"
              />
            ))}
            <circle r="24" fill="url(#moltenHub)" stroke="#5d2105" strokeWidth="3" />
            {Array.from({ length: 11 }, (_, i) => (
              <path key={i} transform={'rotate(' + (i * 16 - 80) + ')'}
                d="M-2 -43L0 -39L2 -43L0 -46Z" fill="#ffcd67" />
            ))}
            <circle className="hubHeat" r="39" fill="url(#brassGlint)" opacity=".38" />
            <circle className="hubFlash" r="63" fill="url(#brassGlint)" opacity="0" />
          </g>
        </g>
      </svg>
      <NeedleFire needle={needle} />
    </>
  );
}
