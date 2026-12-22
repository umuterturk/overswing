import React from 'react';
import GameIcon from '../forge/GameIcon.jsx';

export default function RelicArt({id}){
  return <span className="relicArt" aria-hidden="true" style={{display:'block',width:'100%',aspectRatio:'1',lineHeight:0}}>
    <GameIcon kind={id}/>
  </span>;
}
