import {useEffect,useRef,useState} from 'react';
import {fetchNoCors} from '@decky/api';
import {decky} from '../decky-adapter';

type Cover = {single?:string};
const covers = new Map<string,Cover>();
const pending = new Map<string,Promise<Cover>>();

// Reuse verified remote squares across Store visits and Steam restarts.
const storageKey='gamehub.store.squares.v1';
type SavedSquare={url:string;expires:number};
let saved:Map<number,SavedSquare>|undefined;
function squareIndex(){
 if(!saved){
  saved=new Map();
  try{
   for(const [id,item] of JSON.parse(localStorage.getItem(storageKey)??'[]')){
    if(Number.isSafeInteger(id)&&item?.expires>Date.now()&&typeof item.url==='string'&&item.url.startsWith('https://'))saved.set(id,item);
   }
  }catch{}
 }
 return saved;
}
function rememberSquare(id:number,url:string){
 if(!url.startsWith('https://'))return;
 const index=squareIndex();
 index.delete(id);
 if(index.size>=512)index.delete(index.keys().next().value!);
 index.set(id,{url,expires:Date.now()+7*86400000});
 try{localStorage.setItem(storageKey,JSON.stringify([...index]));}catch{}
}
function savedSquare(id:number){
 const item=squareIndex().get(id);
 return item&&item.expires>Date.now()?item.url:undefined;
}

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
 if(!backend || !decky()?.plugins?.some(p=>p.name==='Playhub Artworks' && typeof p.onDismount==='function'))return;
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
 const stored=savedSquare(id);
 if(stored){
  const image=await decoded(stored);
  if(square(image))return {single:stored};
  squareIndex().delete(id);
 }
 const remote=await playhubSquare(id,name);
 if(remote)rememberSquare(id,remote);
 const single=remote || base?.src || (await decoded(`https://shared.steamstatic.com/store_item_assets/steam/apps/${id}/header.jpg`))?.src;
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

// Keep the landing shelves ready while the player is on Home or viewing a product.
const warmImages=new Map<string,HTMLImageElement>();
const waiting=new Set<string>();
function retainImage(preview?:string){
 if(preview&&!warmImages.has(preview)){
  const image=new Image();
  if(warmImages.size>=40)warmImages.delete(warmImages.keys().next().value!);
  warmImages.set(preview,image);
  image.src=preview;
  image.decode?.().catch(()=>warmImages.delete(preview));
 }
}
export function warmStoreCover(id:number,name:string,capsule?:string){
 const key=JSON.stringify([id,name,capsule]);
 retainImage(covers.get(key)?.single||savedSquare(id)||capsule);
 if(covers.has(key)||waiting.has(key))return;
 waiting.add(key);
 queue.add(async()=>{
  try{const cover=await loadCover(key,id,name,capsule);retainImage(cover.single);}finally{waiting.delete(key);}
 });
 drain();
}

// Community profiles live in a separate Steam browser. Send public artwork
// URLs or a small bitmap for a locally installed custom cover.
export function profileCover(id:number,name:string):Promise<string|undefined>{
 const capsule=`https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${id}/library_600x900.jpg`;
 return new Promise(resolve=>{
  queue.add(async()=>{
   try{
    const {single}=await loadCover(JSON.stringify([id,name,capsule]),id,name,capsule);
    if(!single||single===capsule){resolve(undefined);return;}
    const url=new URL(single);
    if(url.protocol==='https:'&&!url.username&&!url.password&&!['localhost','127.0.0.1','steamloopback.host'].includes(url.hostname)){
     resolve(single);return;
    }
    const img=new Image();img.crossOrigin='anonymous';img.src=single;await img.decode();
    const canvas=document.createElement('canvas');canvas.width=canvas.height=192;
    canvas.getContext('2d')!.drawImage(img,0,0,192,192);
    resolve(canvas.toDataURL('image/png'));
   }catch{resolve(undefined);}
  });drain();
 });
}

export function StoreCover({id,name,capsule,eager=false}:{id:number;name:string;capsule?:string;eager?:boolean}){
 const root=useRef<HTMLDivElement>(null);
 const key=JSON.stringify([id,name,capsule]);
 const [result,setResult]=useState<{key:string;cover:Cover}>();
 const cover=result?.key===key?result.cover:covers.get(key);
 useEffect(()=>{
  const el=root.current;
  if(!el||typeof IntersectionObserver!=='function')return;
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
 // The catalog image can paint while optional square artwork is being searched.
 return <div ref={root} className="cs-cover">
  <CoverImage eager={eager} key={key} name={name} preferred={cover?.single||savedSquare(id)} capsule={capsule} id={id}/>
 </div>;
}

function CoverImage({name,preferred,capsule,id,eager}:{eager:boolean;name:string;preferred?:string;capsule?:string;id:number}){
 const [failed,setFailed]=useState<string[]>([]);
 const header=`https://shared.steamstatic.com/store_item_assets/steam/apps/${id}/header.jpg`;
 const src=[preferred,capsule,header].find(url=>url&&!failed.includes(url));
 if(!src)return <b>{name}</b>;
 return <img className="cs-capsule" src={src} loading={eager?"eager":"lazy"} decoding="async" alt=""
  onError={()=>setFailed(previous=>previous.includes(src)?previous:[...previous,src])}/>;
}
