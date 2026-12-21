import React from 'react';

// The same illustration scales from a toolbar slot to a full unlock reveal.
// Keep each file independently cacheable and let Vite fingerprint the URLs.
const icons=import.meta.glob('./icons/*.webp',{eager:true,import:'default'});
export default function GameIcon({kind,className='',children}){
  const href=icons['./icons/'+kind+'.webp'];
  if(!href)throw new Error('Unknown game icon: '+kind);
  return <svg className={className} data-icon={kind} viewBox="0 0 100 100"
    aria-hidden="true" focusable="false">
    <image href={href} width="100" height="100"/>
    {children}
  </svg>;
}
