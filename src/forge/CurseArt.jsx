import React from 'react';
import './curses.css';

const sides = [-1,1];
const steps = n => Array.from({length:n},(_,i)=>i);
const turn = a => 'rotate('+a+')';

export function Links({count}) {
  return steps(count).map(i=><g key={i} transform={'translate('+i*10+' 0)'}>
    <ellipse rx="8" ry={i%2?2:5} fill="none" stroke="#0c0806" strokeWidth="6"/>
    <ellipse rx="8" ry={i%2?2:5} fill="none" stroke="url(#brass)" strokeWidth="3.5"/>
  </g>);
}

export function Slot({kind}) {
  return <span aria-hidden="true" className={'emptySocket sealedSlot '+kind}>
    <svg viewBox="0 0 76 112" preserveAspectRatio="none">
      <rect x="4" y="4" width="68" height="104" rx="7" fill="#150e15" stroke="url(#brass)" strokeWidth="2"/>
      <path d="M38 8L68 56 38 104 8 56Z" fill="#301822" stroke="#825128" strokeWidth="2"/>
      {kind==='chains' ? <>
        {sides.map(s=><g key={s} transform={'translate(38 56) scale('+s+' 1) rotate(55) translate(-55 0)'}><Links count={12}/></g>)}
        <path d="M26 54V44a12 13 0 0 1 24 0V54" fill="none" stroke="url(#brass)" strokeWidth="6"/>
        <path d="M20 50H56V70L38 80 20 70Z" fill="#71311a" stroke="url(#brass)" strokeWidth="4"/>
        <path d="M38 54L44 60 40 64 42 71H34L36 64 32 60Z" fill="#ffbf55"/>
      </> : <path d="M49 2L27 47 44 42 23 79 36 75 21 110 48 68 37 70 57 31 39 37Z M31 48L8 26 19 43Z M45 69L69 84 51 65Z" fill="#ff4a26" stroke="#ffc287" strokeWidth="1.5"/>}
    </svg>
  </span>;
}

function Crown(){
  return <g stroke="#ffd68a" strokeWidth="2" fill="url(#brass)" strokeLinejoin="round">
    <path d="M-33 -20L-15 -5 0 -29 15 -5 33 -20 24 10H-24Z M-22 17H22" />
    <path d="M0 -14L7 -3 0 6 -7 -3Z" fill="#ff3920"/>
    {[-16,3,18].map((x,i)=><path key={x} className="goldDrop" style={{animationDelay:-i*.57+'s'}} d={'M'+x+' 16q-7 15 0 15t0 -15'} fill="#ffb72c"/>)}
  </g>;
}

export function CardMark({kind}){
  return <svg viewBox="-40 -40 80 80" className={'curseMark '+kind} aria-hidden="true">
    <circle r="37" fill="#160d18" stroke={kind==='abyss'?'#dc98ff':'#ffab4d'} strokeWidth="4"/>
    {kind==='four'?<text textAnchor="middle" fontSize="43" y="15" fill="#ffce83">×1</text>:kind==='crown'?<Crown/>:kind==='scar'?<path fill="#ff773e" d="M13 -34L-23 8 -5 5 -15 34 24 -9 5 -4Z"/>:
      <path d="M0 -29L24 0 0 29 -24 0Z M0 -16L-9 0 0 16 9 0Z" fill="#dca1ff" fillRule="evenodd"/>}
  </svg>;
}

export function Weight(){
  return <g transform="translate(0 -120)">
    <path d="M-41 -27H41L55 18 47 30H-47L-55 18Z" fill="#251f27" stroke="url(#brass)" strokeWidth="5"/>
    <path d="M-38 -18H38M-46 15H46" stroke="#97827c" strokeWidth="5"/>
    {sides.map(s=><circle key={s} cx={s*32} r="8" fill="url(#brass)"/>)}
    <path d="M-13 -6L0 6 13 -6" fill="none" stroke="#ff9555" strokeWidth="6"/>
  </g>;
}

// The teeth sit between the final legal tick and the first losing one.
// Keep the same angular scale throughout an attempt, even as the stops close.
function Stops({view,step,side}){
  const edge=side<0?-view.left:view.right;
  const a=(edge+.52)*step;
  const walls=view.id==='walls'||view.id==='press';
  const count=view.id==='press'?3:walls?6:view.id==='heat'?2:0;
  const lit=walls?(edge===6?count:view.moves%count):view.heat;
  return <g transform={'scale('+side+' 1)'}>
    <g className="ratchet" style={{transform:'rotate('+a+'deg)'}}>
      <path d={'M0 -438A438 438 0 0 1 '+438*Math.cos(a*Math.PI/180)+' '+(-438*Math.sin(a*Math.PI/180))+'L0 0Z'} fill="#6f0d06" opacity=".8"/>
      <path d="M0 -368L26 -371V-370L42 -345 24 -314V-242L0 -116Z" stroke="url(#brass)" strokeWidth="5" fill="#471f13"/>
      <path d="M0 -371V-150" stroke="#ff6535" strokeWidth="8"/>
      <path d="M0 -367V-186" stroke="#ffedb2" strokeWidth="2"/>
      {steps(4).map(i=><path key={i} transform={'translate(0 '+(-339+i*39)+')'} d="M1 0L-17 12 1 24Z" fill="url(#brass)"/>)}
      <circle cx="13" cy="-344" r="12" fill="url(#moltenHub)"/>
    </g>
    {walls&&edge>6&&lit===count-1&&<g className="wallWarning" transform={turn(a-step)}>
      <path d="M0 -338V-239" stroke="#ff9757" strokeDasharray="9 9" strokeWidth="4"/>
      <path d="M-8 -280L-26 -265L-8 -250" fill="none" stroke="#ffcc77" strokeWidth="6"/>
    </g>}
    {!!count && <g className="fuse">
      {steps(count).map(i=><g key={i} transform={turn(22+i*6)}>
        <circle cy="-268" r="13" fill="url(#brass)" />
        <circle cy="-268" r="10" fill={i<lit?'url(#moltenHub)':'#210d10'}/>
      </g>)}
    </g>}
  </g>;
}

export function Engraving({view,step}){
  const {id}=view;
  if(!id)return null;
  const zone=id==='abyss'||id==='heavy';
  const violet=id==='abyss';
  const count=violet?1.5:2.5;
  return <g className={'engraving '+id}>
    {sides.map(s=><g key={s}>
      {['scale','heat','walls','press'].includes(id) && <Stops side={s} view={view} step={step}/>}
      {zone && <g transform={'scale('+s+' 1)'}>
        {steps(count*4).map(i=><path key={i} transform={turn(step*i/4)}
          d={'M0 0V-341h'+(341*Math.tan(step*Math.PI/720)+1)+'Z'}
          fill={violet?'#7620bd':'#573430'} opacity=".68"/>)}
        <g transform={turn(step*count)}>
          <path d="M0 -349V-63" stroke={violet?'#e2afff':'#d89156'} strokeWidth="5" strokeDasharray={violet?undefined:'14 7'}/>
          {violet && <path className="rift" d="M0 -341L-26 -301 -13 -304 -40 -240 -14 -255 -28 -199 -7 -227 -20 -132" fill="none" stroke="#f6cbff" strokeWidth="5"/>}
        </g>
      </g>}
      {id==='chains' && view.locked >= (s<0?1:2) && <g transform={'scale('+s+' 1) translate(0 -154)'}>
        <g transform="rotate(-18) scale(2)"><Links count={13}/></g>
        <circle cx="228" cy="-74" r="19" fill="url(#brass)"/>
        <circle cx="228" cy="-74" r="11" fill="url(#moltenHub)"/>
      </g>}
      {id==='crown' && <g transform={'translate('+s*181+' -174) scale(1.28 1.6)'}><circle r="45" fill="#270f0b" stroke="url(#brass)" strokeWidth="4"/><Crown/></g>}
    </g>)}
  </g>;
}
