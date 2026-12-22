import React from 'react';
import {Cinematic} from '../studio/Cinematic.jsx';

export default function Discovery({id,royal=false,onTake,sound}){
  return <Cinematic id={id} sound={sound} done={onTake} label={royal?'Continue':'Equip relic'}/>;
}
