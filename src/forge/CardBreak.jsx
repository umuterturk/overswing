import {lightEffects} from './visualEffects.js';
import {useLayoutEffect,useRef} from 'react';
import {reduced} from './Effects.jsx';

// Interlocking fragments share a fracture point. Each piece carries the
// original face, including its rank, suit and current hand-size styling.
const edges=[
  [[0,0],[38,0],[34,19],[50,31]],
  [[38,0],[100,0],[100,19],[76,28],[71,38]],
  [[100,19],[100,64],[84,55],[74,60]],
  [[100,64],[100,100],[63,100],[67,77],[56,69]],
  [[63,100],[0,100],[0,84],[32,72],[28,63]],
  [[0,84],[0,38],[21,40],[29,52]],
  [[0,38],[0,0]]
];
// The title cards and the Bank penalty break along the same seams.
export const cardShards=edges.map((edge,i)=>{
  const points=[[49,46],...edge,...edges[(i+1)%edges.length].slice(2).reverse()];
  const [a,b]=edge,dx=(a[0]+b[0]-100)/95,dy=(a[1]+b[1]-100)/100;
  const turn=dx*80+25*(i%2?1:-1);
  return {clipPath:'polygon('+points.map(([x,y])=>x+'% '+y+'%').join(',')+')',dx,dy,turn};
});

function snapshot(source){
  const copy=source.cloneNode(false),css=getComputedStyle(source);
  for(const key of css)copy.style.setProperty(key,css.getPropertyValue(key));
  copy.removeAttribute('id');copy.removeAttribute('data-hand-card');
  copy.style.animation='none';copy.style.transition='none';
  for(const child of source.childNodes){
    if(child.nodeType===3)copy.append(child.cloneNode());
    else if(child.nodeType===1&&!child.classList.contains('finger'))copy.append(snapshot(child));
  }
  return copy;
}

export function useCardBreak(hand,action){
  const pending=useRef(null),active=useRef(null);
  useLayoutEffect(()=>()=>active.current?.(),[]);
  useLayoutEffect(()=>{
    const shot=pending.current;
    pending.current=null;
    if(!shot||action?.type!=='bank'||shot.id!==action.dropped)return;
    active.current?.();
    const {face,rect,positions}=shot;
    const layer=document.createElement('div');
    layer.className='card-fracture';
    layer.setAttribute('aria-hidden','true');
    layer.inert=true;
    const w=rect.width,h=rect.height;
    Object.assign(layer.style,{position:'fixed',pointerEvents:'none',zIndex:9999,
      left:rect.left+'px',top:rect.top+'px',width:w+'px',height:h+'px'});
    document.body.append(layer);
    const animations=[];
    const play=(el,frames,options)=>animations.push(el.animate(frames,{fill:'both',...options}));
    const still=lightEffects()||reduced();
    if(still){
      layer.append(face);
      play(face,[{opacity:1,filter:'brightness(1.6)'},{opacity:0}],{duration:180});
    }else{
      cardShards.forEach(({clipPath,dx,dy,turn},i)=>{
        const shard=face.cloneNode(true);
        shard.style.clipPath=clipPath;
        layer.append(shard);
        const path=t=>'translate('+dx*w*1.65*t+'px,'+h*((dy-1.2)*t+2.7*t*t)+'px) rotate('+turn*t+'deg)';
        const frames=[{transform:'none',offset:0},{transform:'translateY(-6%) scale(1.14)',offset:.14},
          {transform:'translate('+dx*2+'px,'+(dy*2-3)+'px) scale(1.14)',offset:.23}];
        for(let n=1;n<=12;n++){
          const t=n/12;
          frames.push({transform:path(t),opacity:Math.min(1,(1-t)*2),offset:.23+.77*t});
        }
        play(shard,frames,{duration:710+i*14});
      });
      play(layer,[{filter:'none'},{offset:.18,filter:'brightness(1.6) drop-shadow(0 0 4px #ffc440)'},
        {offset:.36,filter:'brightness(1.1) drop-shadow(0 0 2px #ff5100)'},{filter:'none'}],{duration:780});
      for(let i=0;i<21;i++){
        const spark=document.createElement('i'),angle=i*2.4,distance=w*(.7+(i%5)*.32);
        Object.assign(spark.style,{position:'absolute',left:'49%',top:'45%',width:'3px',height:'5px',
          background:i%3?'#ffe891':'#ff8622',boxShadow:'0 0 4px #ff5100'});
        layer.append(spark);
        play(spark,[{opacity:0},{opacity:1,offset:.04},
          {opacity:0,transform:'translate('+Math.cos(angle)*distance+'px,'+(Math.sin(angle)*distance-h*.45)+'px) rotate(240deg)'}],
          {duration:290+i%6*50,delay:125+i%4*17,easing:'ease-out'});
      }
      for(const el of hand.current?.querySelectorAll('[data-hand-card]')||[]){
        const old=positions.get(el.dataset.handCard);
        if(!old)continue;
        const now=el.getBoundingClientRect();
        play(el,[{transform:'translateX('+(old.left-now.left)+'px) scaleX('+old.width/now.width+')'},
          {transform:'none'}],{duration:230,delay:195,easing:'ease-out'});
      }
    }
    const cleanup=()=>{animations.forEach(a=>a.cancel());layer.remove();};
    const timer=setTimeout(cleanup,still?200:860);
    active.current=()=>{clearTimeout(timer);cleanup();};
  },[action,hand]);

  return id=>{
    const card=hand.current?.querySelector('[data-hand-card="'+id+'"]');
    if(!card?.animate)return;
    const rect=card.getBoundingClientRect();
    // The light fade only needs a face and its stock, not a computed-style
    // snapshot of every SVG descendant for seven independent shards.
    const face=lightEffects()?card.cloneNode(true):snapshot(card);
    if(lightEffects()){
      face.removeAttribute('data-hand-card');
      const css=getComputedStyle(card);
      for(const key of ['background','border','borderRadius','padding'])face.style[key]=css[key];
    }
    Object.assign(face.style,{position:'absolute',inset:'0',margin:0,width:'100%',height:'100%',
      minWidth:0,maxWidth:'none',transform:'none',pointerEvents:'none',boxSizing:'border-box'});
    const positions=new Map([...hand.current.querySelectorAll('[data-hand-card]')].map(el=>
      [el.dataset.handCard,el.getBoundingClientRect()]));
    pending.current={face,rect,id,positions};
  };
}
