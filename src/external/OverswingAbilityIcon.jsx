import React from 'react';
import GameIcon from '../forge/GameIcon.jsx';
import './overswingAbilityIcon.css';

export default function AbilityIcon({kind}){
  return <GameIcon kind={kind} className={'os8-ability-pixel-icon os8-icon-'+kind}/>;
}
