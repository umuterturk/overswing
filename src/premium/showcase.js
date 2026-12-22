import {debugSession} from '../external/overswingJourney.js';

// Showcase takes precedence over reset links so a shared preview is always safe.
export function gameSession(search){
  const params=new URLSearchParams(search);
  if(!params.has('showcase'))return debugSession(search);
  const preview=debugSession('?level='+encodeURIComponent(params.get('showcase')));
  return preview?{...preview,temporary:true,showcase:true}:null;
}
