// node scripts/extract-relics.mjs path/to/original-5x6-atlas.png (ImageMagick)
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {LAST_FLAME} from '../src/external/overswingJourneyContent.js';

// Distance from the outer matte through dark pixels. Crossing a narrow seam
// would erase shadows, so expand the silhouette before flooding, then retract.
export function mask(rgb, size, radius=3, threshold=17) {
  const length=size*size;
  const light=Uint8Array.from({length},(_,i)=>Math.max(rgb[i*3],rgb[i*3+1],rgb[i*3+2]));
  const offsets=[-1,1,-size,size];
  function spread(seed,limit,allowed=()=>true){
    const seen=new Uint8Array(length), queue=[];
    for(let i=0;i<length;i++) if(seed(i)){seen[i]=1;queue.push(i)}
    for(let k=0;k<queue.length;k++){
      const i=queue[k];
      if(seen[i]>limit) continue;
      for(const step of offsets){
        const j=i+step;
        if(j<0||j>=length||seen[j]||!allowed(j)) continue;
        if(Math.abs(step)===1 && Math.floor(i/size)!==Math.floor(j/size)) continue;
        seen[j]=Math.min(255,seen[i]+1);
        queue.push(j);
      }
    }
    return seen;
  }
  // Input has a transparent black gutter wider than the closing radius.
  const solid=spread(i=>light[i]>=threshold,radius);
  const exterior=spread(i=>i===0,Infinity,i=>!solid[i]);
  const edge=spread(i=>exterior[i],radius);
  return light.map((v,i)=>edge[i]?Math.max(0,Math.min(255,(v-4)*255/(threshold-4))):255);
}

function extract(file){
  const convert=(args,input)=>execFileSync('convert',args,{input,maxBuffer:8000000});
  const width=1145, size=263;
  const atlas=convert([file,'-depth','8','rgb:-']);
  if(atlas.length!==width*1374*3) throw Error('Expected the 1145 × 1374 relic atlas');
  // The gutters drift upward towards the bottom of the sheet.
  const cuts=[0,226,457,682,911,1128,1374];
  LAST_FLAME.relics.forEach(({id},index)=>{
    const row=Math.floor(index/5), col=index%5;
    const rgb=Buffer.alloc(size*size*3);
    const top=cuts[row], bottom=cuts[row+1];
    for(let y=top;y<bottom;y++){
      const start=(y*width+col*229)*3;
      atlas.copy(rgb,((y-top+Math.floor((size-bottom+top)/2))*size+17)*3,start,start+229*3);
    }
    const wispy=["jackpot_spark","vengeful_spirit"].includes(id);
    const glow=wispy || ["swing_coil","twin_blades","jacks_lantern"].includes(id);
    const alpha=mask(rgb,size,wispy?0:3,glow?42:17);
    const rgba=Buffer.alloc(size*size*4);
    alpha.forEach((a,i)=>{
      // Unmatte partially covered pixels so bright backgrounds do not reveal black fringes.
      if(a) for(let c=0;c<3;c++) rgba[i*4+c]=Math.min(255,Math.round(rgb[i*3+c]*255/a));
      rgba[i*4+3]=a;
    });
    convert(['-size',size+'x'+size,'-depth','8','rgba:-','-gravity','center','-crop','251x251+0+0','+repage','-quality','96','src/forge/icons/'+id+'.webp'],rgba);
  });
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) extract(process.argv[2]);
