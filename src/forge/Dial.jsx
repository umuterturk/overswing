import {SnapGhost} from './SnapGhost.jsx';
import {BossRite} from './BossRite.jsx';
import {nearEdge,fourReset} from '../external/overswingCurses.js';
import React, { useEffect, useRef, useState } from 'react';
import {Engraving,Weight} from './CurseArt.jsx';
import { ResetTick } from './ResetTick.jsx';
import { NeedleFire, Flame } from './NeedleFire.jsx';
import { EnemyPortrait } from '../external/OverswingEnemy.jsx';
import chapters from '../premium/chapters.webp';
import throne from './throne.webp';
import { storyChapter } from '../premium/story.js';
import {arrowPath} from './direction.js';

const maps = import.meta.glob('../external/journey-art/*.webp', { eager: true, import: 'default' });

// A failed CSS background stays blank for the whole encounter. Keep the map
// visible during one retry, then retry only on reconnect or return to the app.
function useBoardPainting(level) {
  const chapter = storyChapter(level || 1).index;
  const src = level === 30 ? throne : chapters;
  const image = useRef(null);
  const [failed, setFailed] = useState(null);
  const missing = failed === src;
  useEffect(() => {
    if (!missing) return;
    let attempt = 0;
    function retry() {
      const img = image.current;
      if (document.hidden || !img?.complete || img.naturalWidth) return;
      // WebKit can immediately replay the previous error for an unchanged URL.
      // The offline worker ignores search parameters for cached artwork.
      const url = new URL(src, document.baseURI);
      url.searchParams.set('retry', String(++attempt));
      img.src = url.href;
    }
    const timer = setTimeout(retry, 1500);
    window.addEventListener('online', retry);
    document.addEventListener('visibilitychange', retry);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('online', retry);
      document.removeEventListener('visibilitychange', retry);
    };
  }, [missing, src]);
  const map = maps['../external/journey-art/' + (chapter + 1) + '.webp'];
  const king = level === 30 && !missing;
  const painting = (
    <div className="boardPainting" aria-hidden="true"
      style={missing ? { '--map': 'url(' + map + ')' } : undefined}>
      <img key={src} ref={image} src={src} alt="" draggable={false} hidden={missing}
        className={king ? 'throne' : 'region'}
        style={{ '--column': chapter % 3 + .5, '--row': Math.floor(chapter / 3) + .5 }}
        onError={() => setFailed(src)} onLoad={() => setFailed(null)} />
    </div>
  );
  return { king, painting };
}

const point = (angle, r) => [
  Math.sin((angle * Math.PI) / 180) * r,
  -Math.cos((angle * Math.PI) / 180) * r,
];

// The same arc drives the tick positions, the indicator and the steering preview.
// The plate has a foreshortened vertical axis. Counter-scale the lettering.
export function Dial({ level, position, limit, preview, swingPreview, ghost, guide, view={left:-limit,right:limit} }) {
  const cropped = !view.id && limit < 10;
  const scale = cropped ? 10 : limit;
  const angle = (n) => (n * 78) / scale;
  const cursed = view.id === 'four';
  const onReset = position === 0 || (cursed && fourReset(position));
  const rotation = angle(position);
  const side = Math.sign(position);
  // Leave space for the limit and tax plates at either end of the dial.
  const badgeLift = Math.max(0, 116 - 212 * Math.cos(rotation * Math.PI / 180));
  const needle = useRef(null);
  const { king, painting } = useBoardPainting(level);
  return (
    <>
      {painting}
      {!king && (
        <div className="watcher" aria-hidden="true">
          <EnemyPortrait level={level} alt="" />
        </div>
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
          {cropped && [-1,1].map(side => {
            const stop = angle(limit + .55);
            return <g key={side} transform={'scale('+side+' 1)'}>
              <g className="scorchedArc" data-stop={stop} transform={'rotate('+stop+')'}>
                <path d="M0 0V-445A445 445 0 0 1 340 -287Z" fill="#1a0908" opacity=".91" />
                <path d="M0 -441L8 -398 -1 -379 5 -338 -3 -306 3 -277 0 -89" stroke="#851610" strokeWidth="11" fill="none"/>
                <path d="M0 -441L8 -398 -1 -379 5 -338 -3 -306 3 -277 0 -89M5 -338L24 -350 33 -344 60 -361M7 -395L24 -414 48 -415" stroke="#ff8347" strokeWidth="3" fill="none"/>
              </g>
            </g>;
          })}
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
          {Array.from({ length: scale * 2 + 1 }, (_, i) => {
            const n = i - scale,
              a = angle(n),
              edge = n<0 ? view.left : view.right,
              major = n===edge || (n%2===0 && ((!view.id && !cropped) || Math.abs(edge-n)>1 || n===0));
            const outside = n<view.left || n>view.right;
            if(outside && !cropped)return null;
            const reset = n===0 || view.id==='four' && fourReset(n);
            const [x, y] = point(a, 391);
            return (
              <g key={n} className={cropped && outside ? 'lostTick' : undefined}
                opacity={outside ? 0 : 1}>
                <g transform={'rotate(' + a + ')'}>
                  {!reset && <path d="M0 -341V-65" stroke="#f6b563" opacity=".14" strokeWidth="2" />}
                  {!reset && <rect
                    x={major ? -6 : -3}
                    y="-344"
                    width={major ? 12 : 6}
                    height={major ? 36 : 21}
                    rx="2"
                    fill={view.zero && Math.abs(n)<=view.zero ? "#e6adff" : "url(#brass)"}
                  />}
                </g>
                {Math.abs(n) === 1 && (
                  <path d={arrowPath} fill="#f0c278"
                    transform={`translate(${x} ${y}) scale(${n} 1)`}/>
                )}
                {ghost?.limit === n && (
                  <g className="snapBoundary" transform={`rotate(${a})`}>
                    <circle cy="-391" r="60" fill="url(#heat)"/>
                    <circle cy="-391" r="39" fill="#6c0406" stroke="#ff7234" strokeWidth="4"/>
                    <path d="M0 -346V-70" stroke="#ff4a20" strokeWidth="5" strokeDasharray="11 7"/>
                  </g>
                )}
                {cropped && Math.abs(n)===10 && <circle className="edgeImpact" cx={x} cy={y} r="4" fill="none"/>}
                {(major || (cropped && n%2===0)) && (
                  <text
                    transform={'translate(' + x + ' ' + y + ') scale(1 1.23)'}
                    y="16"
                    className={cropped && (Math.abs(n)===limit && n%2!==0 ? 'newEdge' : !major && !outside ? 'previousTick' : undefined)}
                    opacity={major || outside ? 1 : 0}
                    fontSize={scale > 8 ? 44 : 49}
                    textAnchor="middle"
                    fill="#fff0bc"
                  >
                    {Math.abs(n)}
                  </text>
                )}
              </g>
            );
          })}
          {(cursed ? [-4,0,4] : [0]).map(n => <ResetTick key={n} value={n} angle={angle(n)} near={preview===n || Math.abs(position-n)===1}/>)}
          {swingPreview && (
            <g className="swingPreview" pointerEvents="none">
              <path className="swingDashes"
                d={`M${point(rotation,282)} A282 282 0 0 1 ${point(angle(preview)-4,282)}`}
                fill="none" stroke="#ffdf84" strokeWidth="8"
                strokeLinecap="round" strokeDasharray="9 16" />
              <g className="swingLanding" transform={`rotate(${angle(preview)})`}>
                <path d="M0 -340V-295" stroke="#ffdc7f" strokeWidth="5" strokeLinecap="round"/>
                <ellipse className="landingGlow" cy="-282" rx="57" ry="70" fill="url(#brassGlint)"/>
                <path className="landingArrow" d="M0 -282L-33 -305L-24 -282L-33 -259Z"
                  stroke="#361603" strokeWidth="5" strokeLinejoin="round" paintOrder="stroke" fill="#fff4c0"/>
              </g>
            </g>
          )}
          {preview != null && !swingPreview && (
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
          <BossRite id={view.id} step={angle(1)}/>
          {ghost && <SnapGhost example={ghost} angle={angle} point={point}/>}
          <g ref={needle} className="needle" style={{ transform: 'rotate(' + rotation + 'deg)' }}>
            <path d="M-19 0L-7 -320H7L19 0Z" fill="url(#brass)" stroke="#ffe688" strokeWidth="3" />
            <path d="M0 -34V-317" stroke="#fff8ba" strokeWidth="4" />
            <ellipse className="shaftGlint" rx="22" ry="50" opacity="0" fill="url(#brassGlint)" />
            <Flame radius={onReset ? 274 : undefined} />
            {view.id==="heavy" && <Weight/>}
            <g transform={`translate(0 -212) rotate(${-rotation}) translate(0 ${-badgeLift}) scale(1 1.22)`}>
              {badgeLift > 24 && <path d={`M0 18V${badgeLift / 1.22}`} stroke="#f4c065" strokeWidth="6"/>}
              <path
                d="M-48 -12L-35 -24H35L48 -12V12L35 24H-35L-48 12Z"
                fill="#350802"
                stroke="url(#brass)"
                strokeWidth="5"
              />
              {side !== 0 && <path fill="#ffdf88" d={arrowPath}
                transform={`translate(${side * 25} 0) scale(${side * .72} .72)`}/>}
              <text x={-side * 14} y="14" textAnchor="middle" fontSize="40" fill="#fff6cc">
                {Math.abs(position)}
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
