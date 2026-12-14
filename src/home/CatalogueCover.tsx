import {useEffect,useState} from 'react';
import {customCovers,gridSquare,savedSquare} from './StoreCover';

type Choice={url:string;width:number;height:number;source:string;position:string;expires:number};
const key='gamehub.store.catalogue.v3';
const memory=new Map<string,Choice>();
const active=new Map<string,Promise<Choice|undefined>>();
const warm=new Map<string,HTMLImageElement>();
let saveTimer:ReturnType<typeof setTimeout>|undefined;
function valid(url:string){
 try{return ['shared.steamstatic.com','shared.akamai.steamstatic.com','shared.fastly.steamstatic.com','cdn2.steamgriddb.com'].includes(new URL(url).hostname)&&url.startsWith('https://')}catch{return false}
}
try{
 for(const [id,c] of JSON.parse(localStorage.getItem(key)||'[]').slice(-384)){
  if(c.expires>Date.now()&&valid(c.url)&&c.width>0&&c.height>0)memory.set(id,c);
 }
}catch{/* Storage can be disabled. */}
function remember(id:string,c:Choice){
 memory.delete(id);
 if(memory.size>=384)memory.delete(memory.keys().next().value!);
 memory.set(id,c);
 if(!saveTimer)saveTimer=setTimeout(()=>{
  saveTimer=undefined;
  try{localStorage.setItem(key,JSON.stringify([...memory].filter(([,item])=>valid(item.url))))}catch{}
 },500);
}
async function decode(url:string,source:string):Promise<Choice|undefined>{
 const img=new Image();
 img.decoding='async';img.src=url;
 const timer=setTimeout(()=>img.removeAttribute('src'),4500);
 try{
  await img.decode();
  const width=img.naturalWidth,height=img.naturalHeight;
  if(!width||!height||source==='grid'&&(width!==height||width<512))return;
  if(warm.size>=20)warm.delete(warm.keys().next().value!);
  warm.set(url,img);
  return {url,width,height,source,position:width<height?'50% 35%':'center',expires:Date.now()+7*86400000};
 }catch{return}finally{clearTimeout(timer)}
}
function asset(assets:any,file:string){
 if(file&&assets?.asset_url_format?.startsWith('steam/'))return 'https://shared.steamstatic.com/store_item_assets/'+assets.asset_url_format.replace('${FILENAME}',file);
}
async function choose(id:string,app:number,assets:any,capsule?:string,failed?:string){
 const candidates=new Set<string>();
 async function tryOne(url:string|undefined,source:string){
  if(!url||url===failed||candidates.has(url))return;
  candidates.add(url);
  return decode(url,source);
 }
 if(app){
  for(const url of customCovers(app)){
   const c=await tryOne(url,'custom');if(c)return c;
  }
 }
 const stored=memory.get(id);
 if(stored&&stored.source!=='custom'&&stored.expires>Date.now()){
  const hit=await tryOne(stored.url,stored.source);if(hit)return hit;
 }
 if(app){
  const square=await tryOne(savedSquare(app),'grid');
  if(square)return square;
  const remote=await Promise.race([gridSquare(app),new Promise<undefined>(resolve=>setTimeout(resolve,650))]);
  const grid=await tryOne(remote,'grid');if(grid)return grid;
 }
 for(const field of ['vertical_capsule_2x','vertical_capsule','hero_capsule_2x','hero_capsule','library_capsule_2x','library_capsule','main_capsule_2x','header_2x']){
  const c=await tryOne(asset(assets,assets?.[field]),field);if(c)return c;
 }
 return await tryOne(capsule,'capsule')||await tryOne(asset(assets,assets?.header),'header')||
  (app?await tryOne('https://shared.steamstatic.com/store_item_assets/steam/apps/'+app+'/header.jpg','header'):undefined);
}
const jobs=new Set<()=>Promise<void>>();
let running=0;
function drain(){
 while(running<6&&jobs.size){
  const job=jobs.values().next().value!;
  jobs.delete(job);running++;
  void job().finally(()=>{running--;drain()});
 }
}
export function CatalogueCover({identity,app,assets,capsule,name,ready}:{identity:string;app:number;assets:any;capsule?:string;name:string;ready:boolean}){
 const [failed,fail]=useState<string>();
 const [choice,set]=useState<Choice|null|undefined>(()=>{
  const c=memory.get(identity);
  return c&&warm.has(c.url)&&c.expires>Date.now()&&(!app||!customCovers(app).length)?c:undefined;
 });
 useEffect(()=>{
  if(!ready||choice!==undefined)return;
  let live=true;
  const job=async()=>{
   let task=active.get(identity);
   if(!task){
    task=choose(identity,app,assets,capsule,failed).then(c=>{
     if(c)remember(identity,c);return c;
    }).finally(()=>active.delete(identity));
    active.set(identity,task);
   }
   try{const result=await task;if(live)set(result??null)}catch{if(live)set(null)}
  };
  jobs.add(job);drain();
  return()=>{live=false;jobs.delete(job)};
 },[ready,identity,choice,failed,app,assets,capsule]);
 const wide=choice&&choice.width>choice.height*1.25;
 return <div className="cs-cover cs-stable" data-art={identity} data-source={choice?.source} data-wide={!!wide}>
 {choice?<>{wide&&<img className="cs-extension" src={choice.url} alt=""/>}
 <img className="cs-capsule" src={choice.url} alt="" style={{objectPosition:choice.position}} onError={()=>{
  memory.delete(identity);fail(choice.url);set(failed?null:undefined);
 }}/></>:choice===null?<b>{name}</b>:null}
 </div>;
}
