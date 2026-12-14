import {useState,useEffect,useRef} from 'react';
import {catalogItems,catalogCapsule} from './store-account';
import {CatalogueCover} from './CatalogueCover';
import {warmHero} from './StoreHero';
import {SteamWordmark} from './SteamWordmark';

export function Price({item}:{item:any}){
 const price=item?.best_purchase_option,f=item?.user_filter_failure;
 const sale=price?.discount_pct>0&&!price.should_suppress_discount_pct&&!price.hide_discount_pct_for_compliance;
 const label=item?.is_free?'Free to play':price?.formatted_final_price||(item?.release?.is_coming_soon?'Coming soon':item?.price||'');
 return <div className="cs-price" data-sale={!!sale}>
  {f?.already_owned||item?.owned?'In Library':<>{sale&&label&&<b>-{price.discount_pct}%</b>}{label}{sale&&label&&<del>{price.formatted_original_price}</del>}</>}
 </div>;
}
export function Poster({src,fallback}:{src?:string;fallback?:string}){
 const [failed,set]=useState<string[]>([]);
 const url=[src,fallback].find(x=>x&&!failed.includes(x));
 if(!url)return null;
 return <div className="cs-poster"><img alt="" loading="lazy" src={url} onError={()=>set(old=>old.concat(url))}/><img alt="" loading="lazy" src={url}/></div>;
}

const requests=new Map<number,Set<(value:any)=>void>>();
let frame=0;
function flush(){
 frame=0;
 const batch=new Map(requests);
 requests.clear();
 if(batch.size)void catalogItems([...batch.keys()].map(appid=>({appid})),false,false,true).then(rows=>{
  for(const [id,callbacks] of batch){const row=rows.find(r=>r.visible&&r.id===id);callbacks.forEach(fn=>fn(row??{id}))}
 }).catch(()=>{for(const [id,callbacks] of batch)callbacks.forEach(fn=>fn({id}))});
}
export function StoreTile({item,eager}:{item:any;eager?:boolean}){
 const root=useRef<HTMLDivElement>(null);
 const [near,show]=useState(eager);
 const [data,update]=useState<any>();
 const type=item.item_type??item.type??0,id=item.id;
 const row=data?.id===id?{...item,...data}:item;
 useEffect(()=>{
  if(!root.current)return;
  let live=true;
  const set=(value:any)=>{if(live)update(value)};
  const enqueue=()=>{
   if(!live)return;
   show(true);
   if(type||item.assets)return;
   const batch=requests.get(id)??new Set();
   batch.add(set);requests.set(id,batch);
   if(!frame)frame=requestAnimationFrame(flush);
  };
  const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
   if(entries.some(e=>e.isIntersecting)){observer?.disconnect();enqueue()}
  },{rootMargin:'50%'}):undefined;
  if(observer&&!eager)observer.observe(root.current);else enqueue();
  return()=>{live=false;observer?.disconnect();const callbacks=requests.get(id);callbacks?.delete(set);if(!callbacks?.size)requests.delete(id)};
 },[id,type,item.assets,eager]);
 const assets=row.assets;
 useEffect(()=>{
  const tile=root.current?.closest('.cs-control');
  if(!tile||type||!assets)return;
  let timer:ReturnType<typeof setTimeout>;
  const cancel=()=>clearTimeout(timer);
  const focus=()=>{cancel();timer=setTimeout(()=>warmHero(id,assets),210)};
  if(tile.matches(':focus,:hover'))focus();
  tile.addEventListener('focus',focus);
  tile.addEventListener('mouseenter',focus);
  tile.addEventListener('blur',cancel);
  tile.addEventListener('mouseleave',cancel);
  return()=>{cancel();tile.removeEventListener('blur',cancel);tile.removeEventListener('mouseleave',cancel);tile.removeEventListener('focus',focus);tile.removeEventListener('mouseenter',focus)};
 },[type,id,assets]);
 const src=item.image||catalogCapsule(item)||item.large_capsule_image||item.header_image;
 return <div className="cs-tile" ref={root}>
 <CatalogueCover key={type+':'+id} identity={'square:'+type+':'+id} app={type?0:id} assets={assets} capsule={src} name={item.name} ready={!!near&&!!(type||assets||data?.id===id)}/>
 <div className="cs-caption"><div className="cs-reveal">{type?<small>{type===2?'BUNDLE':'PACKAGE'}</small>:<b className="cs-platform"><SteamWordmark/></b>}{(row.user_filter_failure?.on_wishlist||item.wishlisted)&&' Wishlisted'}{item.avatars?.map((a:string,i:number)=><img key={i} className="cs-friend-avatar" alt="" src={a}/>)}<div>{item.name}</div></div><Price item={row}/></div>
 </div>;
}
