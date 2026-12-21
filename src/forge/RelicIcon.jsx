import React from 'react';

const marks={
  steady_hand:'M6 22V11H9V16H10V6H13V15H14V4H17V15H18V6H21V16H22V9H25V21H23V25H21V28H11V25H8V22Z',
  jackpot_spark:'M14 2H18V9H21V12H25V14H30V18H23V20H20V24H18V30H14V23H11V20H8V18H2V14H9V11H12V8H14Z M24 3H28V7H24Z M4 24H8V28H4Z',
  swing_coil:'M16 2H26L18 13H26L9 31L14 19H6Z',
  vault_seal:'M6 13H9V6H12V4H20V6H23V13H26V27H6Z M12 13H20V8H12Z M14 17V20H15V24H17V20H18V17Z',
  herald:'M3 8L10 15L16 4L22 15L29 8L26 23H6Z M6 25H26V28H6Z'
};
export default function RelicIcon({id}){
 return <svg aria-hidden="true" viewBox="0 0 32 32" shapeRendering="crispEdges">
   <path d={marks[id]} fill="#69200a" transform="translate(0 2)" fillRule="evenodd"/>
   <path d={marks[id]} fill="#ffce59" fillRule="evenodd"/>
   <path d={marks[id]} fill="none" stroke="#fff1b0" strokeWidth=".8"/>
 </svg>
}
