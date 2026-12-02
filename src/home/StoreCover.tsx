import {useEffect,useRef,useState} from 'react';
import {fetchNoCors} from '@decky/api';
import {decky} from '../decky-adapter';

type Cover = {single?:string};
const covers = new Map<string,Cover>();
const pending = new Map<string,Promise<Cover>>();

async function decoded(url?:string){
 if(!url)return;
 const image=new Image();
 image.src=url;
 try{await image.decode();if(image.naturalWidth&&image.naturalHeight)return image;}catch{}
}

const square = (image?:HTMLImageElement) => !!image && image.naturalWidth === image.naturalHeight && image.naturalWidth >= 200;
const titleKey = (s:string) => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');

function customCovers(id:number):string[]{
 try{
  const store=(window as any).appStore;
  const app=store?.GetAppOverviewByAppID(id);
  if(!app)return [];
  return [...new Set<string>(['GetCustomVerticalCapsuleURLs','GetCustomLandscapeImageURLs','GetCustomLandcapeImageURLs']
   .flatMap(fn=>store[fn]?.(app)??[]).filter(url=>typeof url==='string' && url))];
 }catch{return [];}
}

async function playhubSquare(id:number,name:string){
 const backend=(window as any).DeckyBackend;
 if(!backend || !decky()?.plugins.some(p=>p.name==='Playhub Artworks' && typeof p.onDismount==='function'))return;
 const call=(method:string,...args:unknown[])=>backend.call('loader/call_plugin_method','Playhub Artworks',method,...args);
 try{
  const token=await call('get_steamgriddb_api_key');
  if(typeof token==='string' && token.trim() && Number.isSafeInteger(id) && id>0){
   const response=await fetchNoCors(`https://www.steamgriddb.com/api/v2/grids/steam/${id}?dimensions=1024x1024,512x512&nsfw=false&humor=false&epilepsy=false`,{
    headers:{Authorization:'Bearer '+token.trim()},signal:AbortSignal.timeout(6000)
   });
   if(response.ok){
    const {data}=await response.json();
    for(const item of Array.isArray(data)?data.slice(0,3):[]){
     if(typeof item?.url!=='string' || !item.url.startsWith('https://cdn2.steamgriddb.com/'))continue;
     const img=await decoded(item.url);
     if(square(img))return img!.src;
    }
   }
  }
 }catch{/* Other Playhub sources can still provide a cover. */}
 for(const provider of ['xbox','playstation']){
  try{
   const games=await call('search_provider_games',provider,name,6);
   const match=Array.isArray(games) && games.find(g=>typeof g?.name==='string' && titleKey(g.name)===titleKey(name));
   if(!match?.id)continue;
   const items=await call('search_provider_assets',provider,name,'grid_p',true,6,'standard',[],'artwork',String(match.id),'');
   for(const item of Array.isArray(items)?items:[]){
    if(item.width!==item.height || item.width<200 || typeof item.url!=='string' || !item.url.startsWith('https://'))continue;
    if(provider==='xbox' && item.page_url?.split('/').pop()!==match.id)continue;
    const img=await decoded(item.url);
    if(square(img))return img!.src;
   }
  }catch{/* The Steam capsule stays visible if an optional provider is offline. */}
 }
}

async function resolveCover(id:number,name:string,capsule?:string):Promise<Cover>{
 for(const url of customCovers(id)){
  const img=await decoded(url);
  if(square(img))return {single:img!.src};
 }
 const base=await decoded(capsule);
 if(square(base))return {single:base!.src};
 const single=await playhubSquare(id,name) || base?.src || (await decoded(`https://shared.steamstatic.com/store_item_assets/steam/apps/${id}/header.jpg`))?.src;
 return {single};
}

function loadCover(key:string,id:number,name:string,capsule?:string){
 const ready=covers.get(key);
 if(ready)return Promise.resolve(ready);
 const loading=pending.get(key);
 if(loading)return loading;
 const request=resolveCover(id,name,capsule).then(cover=>{
  if(cover.single){
   if(covers.size>=512)covers.delete(covers.keys().next().value!);
   covers.set(key,cover);
  }
  return cover;
 }).finally(()=>pending.delete(key));
 pending.set(key,request);
 return request;
}

// Limit concurrent artwork decodes and discard queued tiles when their route unmounts.
const queue=new Set<()=>Promise<void>>();
let active=0;
function drain(){
 while(active<3&&queue.size){
  const next=queue.values().next().value!;
  queue.delete(next);active++;
  void next().finally(()=>{active--;drain();});
 }
}

export function StoreCover({id,name,capsule}:{id:number;name:string;capsule?:string}){
 const root=useRef<HTMLDivElement>(null);
 const key=JSON.stringify([id,name,capsule]);
 const [result,setResult]=useState<{key:string;cover:Cover}>();
 const cover=result?.key===key?result.cover:covers.get(key);
 useEffect(()=>{
  const el=root.current;
  if(!el)return;
  const cached=covers.get(key);
  if(cached)return;
  let live=true;
  const fetchCover=async()=>{const cover=await loadCover(key,id,name,capsule);if(live)setResult({key,cover});};
  const observer=new IntersectionObserver(entries=>{
   if(!entries.some(e=>e.isIntersecting))return;
   observer.disconnect();
   queue.add(fetchCover);drain();
  },{root:el.closest('.cs-scroll'),rootMargin:'80% 40%'});
  observer.observe(el);
  return ()=>{live=false;observer.disconnect();queue.delete(fetchCover);};
 },[key,id,name,capsule]);
 const src=cover?.single;
 return <div ref={root} className="cs-cover">
 {src?<img key={src} className="cs-capsule" src={src} loading="lazy" alt="" onError={e=>{e.currentTarget.hidden=true;}}/>:<b>{name}</b>}
 </div>;
}
