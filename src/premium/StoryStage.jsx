import React, {useId} from 'react';
import CopperPipe from '../external/CopperPipe.jsx';
import night from '../external/journey-art/1.webp';
import sunrise from '../external/journey-art/6.webp';
import Atmosphere from './Atmosphere.jsx';
import './story-stage.css';

const paintings = import.meta.glob('./story-art/*.webp', {eager:true,import:'default'});

// The two village paintings use the same camera. Anchor each light to the
// original 480 × 1040 view, including when a short screen crops the lower road.
const windows = [
  [97,274,11],[295,262,11],[314,292,9],[377,206,15],[407,202,11],
  [411,307,19],[110,324,12],[153,396,16],[435,554,36],[44,633,51],
];
const pipe = [[205,323],[137,229],[225,146],[100,65]];

function Village({dawn}) {
  return <div className="storyVillage">
    <img src={night} alt="" draggable={false}/>
    {windows.map(([x,y,r])=><i key={x} className="shutter" style={{
      left:x/4.8+'%',top:y/10.4+'%',width:r/2.4+'%'
    }}/>)}
    <i className="shutter bakery"/>
    {dawn?<React.Fragment>
      <img src={sunrise} alt="" draggable={false} className="morning"/>
      <i className="sunriseFlare"/>
      <Chimneys/>
      {[[80,445],[154,395],[432,552],[415,306],[96,275],[376,205]].map(([x,y],i)=>
        <i className="litHearth" key={x} style={{left:x/4.8+'%',top:y/10.4+'%',animationDelay:1.1+i*.45+'s'}}/>)}
    </React.Fragment>:<React.Fragment>
      <i className="lastWindow"/>
      <div className="buriedPipe">
        <CopperPipe points={pipe} height={414} reached={-1}/>
        <div className="coalTravel"><CopperPipe points={pipe} height={414} reached={3}/></div>
      </div>
    </React.Fragment>}
  </div>;
}

function Chimneys() {
  return [[39,314],[141,359],[404,448],[73,235],[280,222]].map(([x,y],i)=>
    <div className="chimney" key={x} style={{left:x/4.8+'%',top:y/10.4+'%',scale:1-i*.12}}>
      {[0,1,2,3].map(n=><i key={n} style={{animationDelay:1+i*.42+n*1.34+'s'}}/>)}
    </div>
  );
}

// The shaft, counterweight and finial move together around the upper
// bearing. The King's shoulder occludes the swing on the return arc.
function ThroneClock() {
  const uid=useId();
  return <svg className="throneClock" viewBox="0 0 600 425">
    <defs>
      <linearGradient id={uid+'-seam'}>
        <stop stopColor="white" stopOpacity="0"/>
        <stop offset=".18" stopColor="white"/>
      </linearGradient>
      <mask id={uid+'-blend'}>
        <rect x="190" width="410" height="425" fill={'url(#'+uid+'-seam)'}/>
      </mask>
      <clipPath id={uid+'-wall'}>
        <path d="M135 0H600V425H456L438 383Q421 349 375 332Q337 291 301 313Q268 290 247 296Q231 260 160 265L151 231L149 199L154 196L136 142Z"/>
      </clipPath>
      <clipPath id={uid+'-weight'}>
        <path d="M310 0H340L361 51Q370 53 369 63Q388 63 380 77L391 99Q405 95 404 109
          A100 94 0 0 1 466 282L465 296L467 321L448 305L439 295
          A100 94 0 0 1 344 133Q340 120 352 115L345 95Q326 95 335 77Q330 67 337 61Z"/>
      </clipPath>
    </defs>
    <g clipPath={'url(#'+uid+'-wall)'}>
      <image href={paintings['./story-art/vault.webp']} x="190" width="410" height="425" mask={'url(#'+uid+'-blend)'}/>
      <g className="releasedWeight">
        <image href={paintings['./story-art/30.webp']} x="-360" width="960" height="1200"
          clipPath={'url(#'+uid+'-weight)'}/>
      </g>
    </g>
  </svg>;
}

function FireRiver() {
  return <svg className="riverSparks" viewBox="0 0 320 400">
    {Array.from({length:22},(_,i)=>
      <path key={i} pathLength="1" stroke={i%2?'#fff2a2':'#ffad30'} fill="none"
        d="M288 307 Q286 272 202 251 Q182 242 212 224 Q239 207 277 153"
        transform={'translate('+(i%6-3)*2+' '+(i%5-2)*2+')'}
        style={{animationDelay:2.45+i*.094+'s'}}/>
    )}
  </svg>;
}

function Charcoal() {
  return <svg className="charcoal" viewBox="0 0 320 400">
    <path d="M141 196L166 193Q171 192 170 186L169 180Q168 175 174 174L201 173Q210 173 211 179L213 196"
      fill="none" stroke="#ffcc62" strokeWidth="3" pathLength="1" strokeLinecap="round"/>
  </svg>;
}

function ChapterLight({id}) {
  switch(id){
    case 6: return <><i className="oven"/><i className="breadLight"/></>;
    case 12: return <><i className="furnaceMouth"/><i className="paperWindow"/><Charcoal/></>;
    case 18: return <div className="echoes">
      {[3.1,3.5,5.45,5.85].map(time=><i key={time} style={{animationDelay:time+'s'}}/>)}
    </div>;
    case 24: return <><FireRiver/><i className="backflow"/><i className="chainShadow"/></>;
    case 30: return <><ThroneClock/><i className="clockBeam"/><i className="blessing"/></>;
    default: return null;
  }
}

export default function StoryStage({id,chapter}) {
  const village=id===1||id==='dawn';
  return <div className="storyStage" aria-hidden="true">
    <div className="storyCamera">
      {village?<Village dawn={id==='dawn'}/>:<div className="storyPainting">
        <img src={paintings['./story-art/'+id+'.webp']} alt="" draggable={false}/>
        <ChapterLight id={id}/>
      </div>}
    </div>
    {id!=='dawn'&&<Atmosphere chapter={chapter.index} className="storyAir"/>}
  </div>;
}
