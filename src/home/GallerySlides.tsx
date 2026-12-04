import {useEffect,useLayoutEffect,useRef,useState,type ReactNode,type MutableRefObject} from 'react';
import {MdPhotoLibrary} from 'react-icons/md';

type SlideProps={
 sources:string[];
 rotate:boolean;
 intervalMs:number;
 advance:MutableRefObject<((direction:number)=>void)|null>;
 caption?:(url:string)=>ReactNode;
 empty?:ReactNode;
 onCurrent?:(url:string|undefined)=>void;
};
export function GallerySlides({sources,rotate,intervalMs,advance,caption,empty,onCurrent}:SlideProps){
 const [slide,setSlide]=useState({url:'',previous:'',direction:1});
 const [broken,setBroken]=useState<string[]>([]);
 const [requested,request]=useState<{url:string;direction:number}>();
 const images=useRef(new Map<string,HTMLImageElement>());
 const items=sources.filter(url=>!broken.includes(url));
 const index=Math.max(0,items.indexOf(slide.url)),current=items[index];
 useLayoutEffect(()=>{onCurrent?.(current)},[current,onCurrent]);
 const at=(i:number)=>items[(i+items.length)%items.length];
 const move=(direction:number)=>{
  if(items.length<2)return;
  const start=requested?items.indexOf(requested.url):index;
  const url=at((start<0?index:start)+direction);
  request({url,direction});
 };
 useLayoutEffect(()=>{advance.current=move;return()=>{advance.current=null};});
 const reveal=(url:string)=>{
  if(requested?.url!==url||images.current.get(url)?.dataset.ready!=='true')return;
  if(current!==url)setSlide({url,previous:current,direction:requested.direction});
  request(undefined);
 };
 useLayoutEffect(()=>{if(requested)reveal(requested.url);},[requested]);
 useEffect(()=>{
  if(!rotate||items.length<2)return;
  const timer=window.setTimeout(()=>advance.current?.(1),intervalMs);
  return ()=>clearTimeout(timer);
 },[rotate,current,items.length,advance,intervalMs]);
 useEffect(()=>{
  if(!slide.previous)return;
  const timer=setTimeout(()=>setSlide(s=>({...s,previous:''})),500);
  return ()=>clearTimeout(timer);
 },[slide]);
 if(!current)return empty??<><div className="ghw-gallery-empty"><MdPhotoLibrary/></div><div className="ghw-caption"><strong>Open your captures</strong></div></>;
 const visible=new Set([current,at(index-1),at(index+1),requested?.url,slide.previous]);
 return <>{items.filter(url=>visible.has(url)).map(url=>{
  const outgoing=url===slide.previous&&url!==current;
  return <div key={url} className="ghw-activity-slide ghw-gallery-slide" hidden={url!==current&&!outgoing} aria-hidden={url!==current} data-phase={slide.previous?(outgoing?'exit':current===url?'enter':undefined):undefined} data-direction={slide.direction}>
   <img ref={node=>{if(node)images.current.set(url,node);else images.current.delete(url);}} className="ghw-art" src={url} alt="" draggable={false} onLoad={async e=>{
    const img=e.currentTarget;
    try{await img.decode();}catch{if(!img.naturalWidth)return;}
    if(img.isConnected){img.dataset.ready='true';if(img.dataset.requested==='true')request(r=>r?.url===url?{...r}:r);}
   }} data-requested={requested?.url===url} onError={()=>{setBroken(prev=>prev.includes(url)?prev:[...prev,url]);request(r=>r?.url===url?undefined:r);}}/>
   <div className="ghw-caption">{caption?caption(url):<strong>{url===sources[0]?'Latest capture':'Recent capture'}</strong>}</div>
  </div>;
 })}</>;
}
