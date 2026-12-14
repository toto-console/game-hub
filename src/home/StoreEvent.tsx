import {useEffect,useState,type ReactNode} from 'react';
import {fetchNoCors} from '@decky/api';
import {destination,refs,type ProductRef} from '../store-destination';
import type {SteamPromotion} from '../store-content';
import {catalogItems,catalogCapsule,region} from './store-account';
import {StoreAction} from './StoreAction';
import {storeText} from './store-text';
import {Price,Poster} from './StoreTile';

type Group={title:string;ids:ProductRef[];text?:string};
type Page={title:string;image?:string;summary?:string;end?:number;groups:Group[];offer?:any};
const clean=(s='')=>storeText(s.replace(/\[[^\]]+\]/g,' ').replace(/\s+/g,' ').trim()).replace(/^(.{90,205})\s.+$/,'$1...');
export function parseEvent(source:string,p:SteamPromotion):Page{
 const attr=(key:string)=>{
  const raw=new RegExp('data-'+key+'="([^"]+)"').exec(source)?.[1];
  if(!raw)return [];
  return JSON.parse(raw.replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&'));
 };
 const events=attr('partnereventstore');
 if(destination(p.path)?.kind==='creator'){
  const groups:Group[]=[];
  for(const e of events){
   let d;
   try{d=JSON.parse(e.jsondata)}catch{continue}
   if(!d?.sale_vanity_id||e.rtime32_end_time*1000<Date.now()||e.rtime32_start_time*1000>Date.now())continue;
   const ids=refs((d.sale_sections??[]).flatMap((s:any)=>s.capsules??[]));
   if(ids.length)groups.push({title:e.event_name,ids});
  }
  return {title:p.name,image:p.image,groups};
 }
 for(const event of events){
  let d;
  try{d=JSON.parse(event.jsondata)}catch{continue}
  const news=p.path.startsWith('news/');
  if(news?!p.path.endsWith('/'+event.gid+'/'):!d?.sale_vanity_id||!p.path.toLowerCase().endsWith('/'+d.sale_vanity_id.toLowerCase()+'/'))continue;
  const groups:Group[]=[];
  for(const section of d.sale_sections??[]){
   const ids=refs(section.capsules??[]);
   const text=clean(section.localized_text?.[0]||'');
   if(ids.length||text)groups.push({ids,text,title:section.localized_label?.[0]||(ids[0]&&'bundleid' in ids[0]?'Featured bundles':'Featured products')});
  }
  const file=d.localized_title_image?.[0]||d.localized_capsule_image?.[0]||d.localized_sale_header?.[0];
  const clan=Number(BigInt(event.clan_steamid)&BigInt(4294967295));
  const publisher=attr('groupvanityinfo').find((v:any)=>v.clanAccountID===clan)?.group_name;
  return {title:event.event_name||p.name,summary:[publisher,clean(event.announcement_body?.body)].filter(Boolean).join(' | '),
   end:event.rtime32_end_time,image:/^[\da-f]+\.(jpg|png|webp)$/i.test(file)?'https://clan.fastly.steamstatic.com/images/'+clan+'/'+file:p.image,groups};
 }
 throw Error('No matching event');
}
const pages=new Map<string,{until:number;page:Page}>();
function cacheKey(p:SteamPromotion){
 return [(window as any).App?.m_CurrentUser?.strSteamID,region().COUNTRY,region().LANGUAGE,p.path].join('|');
}
async function load(p:SteamPromotion){
 const key=cacheKey(p),cached=pages.get(key);
 if(cached&&Date.now()<cached.until)return cached.page;
 const page=await requestPage(p);
 if(!page.offer){
  if(pages.size>=8)pages.delete(pages.keys().next().value!);
  pages.set(key,{until:Date.now()+120000,page});
 }
 return page;
}
async function requestPage(p:SteamPromotion):Promise<Page>{
 const t=destination(p.path)!;
 if(t.kind==='bundle'||t.kind==='sub'){
  const [offer]=await catalogItems([t.kind==='bundle'?{bundleid:t.id}:{packageid:t.id}],true,true,true);
  if(!offer?.visible||offer.id!==t.id||offer.item_type!==(t.kind==='bundle'?2:1))throw Error('Unavailable');
  return {title:offer.name,image:catalogCapsule(offer),offer,summary:clean(offer.basic_info?.short_description),
   groups:[{title:'Included products',ids:(offer.included_appids||[]).map((appid:number)=>({appid}))}]};
 }
 const url=new URL(t.path,'https://store.steampowered.com/');
 url.searchParams.set('l',region().LANGUAGE);
 const response=await fetchNoCors(url.href);
 return parseEvent(await response.text(),p);
}
function GroupRow({group,grid}:{group:Group;grid:(items:any[])=>ReactNode}){
 const [items,set]=useState<any[]>([]),[busy,loading]=useState(true),[offset,next]=useState(0);
 useEffect(()=>{
  let live=true;
  loading(true);
  catalogItems(group.ids.slice(offset,offset+24),false,false,true).then(rows=>{
   if(live)set(old=>old.concat(rows.filter(r=>r.visible&&r.name&&r.success===1&&!r.user_filter_failure?.ignored&&!r.user_filter_failure?.excluded_content_descriptorids?.length&&!r.user_filter_failure?.excluded_tagids?.length)));
  }).catch(()=>{}).finally(()=>{if(live)loading(false)});
  return()=>{live=false};
 },[group,offset]);
 return <section><h2>{group.title}</h2>{group.text&&<p>{group.text}</p>}
 <div className="cs-layout strip">{grid(items)}
 {busy?<div className="cs-placeholder">Loading...</div>:offset+24<group.ids.length?<StoreAction className="cs-control cs-category" onActivate={()=>next(offset+24)}>Show more</StoreAction>:null}</div>
 {!busy&&!!group.ids.length&&!items.length&&<p>Products unavailable for this account or region.</p>}</section>;
}
export function StoreEvent({promo,grid,web,buy,back}:{promo:SteamPromotion;grid:(items:any[])=>ReactNode;web:(path:string)=>void;buy:(id:number,bundle:boolean)=>void;back:()=>void}){
 const [page,set]=useState<Page|null>(),[attempt,retry]=useState(0);
 useEffect(()=>{
  let live=true;
  const timer=setTimeout(()=>{live=false;set(null)},12000);
  load(promo).then(result=>{if(live)set(result)}).catch(()=>{if(live)set(null)}).finally(()=>clearTimeout(timer));
  return()=>{live=false;clearTimeout(timer)};
 },[promo,attempt]);
 const offer=page?.offer;
 return <div className="cs-event">
 <div className="cs-event-art"><Poster key={page?.image} src={page?.image||promo.image} fallback={promo.image}/></div>
 <h1>{page?.title||promo.name}</h1>
 {page?.end?<small>{page.end*1000>Date.now()?'Ends ':'Ended '}{new Date(page.end*1000).toLocaleString()}</small>:null}
 {page?.summary&&<p>{page.summary}</p>}
 <div className="cs-event-actions">
 <StoreAction aria-label="Back" className="cs-control" onActivate={back}>Back</StoreAction>
 {offer?.best_purchase_option?.formatted_final_price&&Number(offer.best_purchase_option.final_price_in_cents)>0&&<StoreAction className="cs-control" aria-label="Add to cart" onActivate={()=>buy(offer.id,offer.item_type===2)}>Add to cart <Price item={offer}/></StoreAction>}
 {page===null&&<StoreAction className="cs-control" onActivate={()=>{set(undefined);retry(attempt+1)}}>Retry</StoreAction>}
 <StoreAction className="cs-control" aria-label="View on Steam" onActivate={()=>web(promo.path)}>View on Steam</StoreAction></div>
 {page===undefined?<p role="status">Loading...</p>:!page?.groups.length?<p>Full event information is only available on Steam.</p>:page.groups.map((g,i)=><GroupRow key={i} group={g} grid={grid}/>)}
 </div>;
}
