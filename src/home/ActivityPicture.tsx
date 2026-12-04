import {useEffect,useRef,useState} from 'react';

// Mount the actual image ahead of navigation, including its fallback chain.
export function ActivityPicture({sources,className,settled}:{sources:string[];className?:string;settled:()=>void}){
 const [index,setIndex]=useState(0);
 const ref=useRef<HTMLImageElement>(null);
 const notify=useRef(settled);notify.current=settled;
 const src=sources[index];
 useEffect(()=>{
  const img=ref.current;
  if(!img||!src){notify.current();return;}
  let live=true;
  const ready=async()=>{
   try{await img.decode();}catch{if(!img.naturalWidth)return;}
   if(live){delete img.dataset.warming;notify.current();}
  };
  img.addEventListener('load',ready);
  if(img.complete&&img.naturalWidth)void ready();
  return ()=>{live=false;img.removeEventListener('load',ready);};
 },[src]);
 return src?<img key={src} ref={ref} className={className} data-warming="" src={src} loading="eager" decoding="async" alt="" draggable={false} onError={()=>setIndex(i=>i+1)}/>:null;
}
