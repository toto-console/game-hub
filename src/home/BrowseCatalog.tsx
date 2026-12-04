import {useEffect,useLayoutEffect,useRef,useState,type MutableRefObject} from 'react';
import {browsePage,hideOwned,setHideOwned,type BrowseView,type BrowseResult} from './browse-data';
import {StoreAction} from './StoreAction';
import {StoreCover} from './StoreCover';
import {focusControl} from '../navigation';

export type BrowseFrame={view:BrowseView;page:number;selected:number;top:number;result?:BrowseResult};
const frame=(view:BrowseView,page=0):BrowseFrame=>({view,page,selected:-1,top:0});

export function BrowseCatalog({name,active,backHandler,leave,open,web,buy,frames}:{name:string;active:boolean;backHandler:MutableRefObject<(()=>boolean)|null>;leave:()=>void;open:(id:number)=>void;web:(path:string)=>void;buy:(id:number,bundle:boolean)=>void;frames?:MutableRefObject<BrowseFrame[]|undefined>}){
 const [stack,setStack]=useState(()=>frames?.current?.[0].view.label===name?frames.current:[frame({label:name})]);
 if(frames)frames.current=stack;
 const [attempt,retry]=useState(0),[failed,setFailed]=useState(false);
 const current=stack[stack.length-1],root=useRef<HTMLElement>(null);
 const remember=(selected:number)=>{
  current.selected=selected;
  current.top=root.current?.closest('.cs-scroll')?.scrollTop??0;
 };
 const pop=()=>{
  if(stack.length===1)return false;
  setStack(s=>s.slice(0,-1));return true;
 };
 useLayoutEffect(()=>{if(!active)return;backHandler.current=pop;return()=>{if(backHandler.current===pop)backHandler.current=null;};},[active,stack]);
 useEffect(()=>{
  setFailed(false);
  if(current.result||current.view.article)return;
  let live=true;
  browsePage(current.view,current.page).then(result=>{
   if(live)setStack(s=>[...s.slice(0,-1),{...current,result}]);
  }).catch(()=>{if(live)setFailed(true)});
  return()=>{live=false};
 },[current,attempt]);
 useLayoutEffect(()=>{
  if(!active)return;
  const id=requestAnimationFrame(()=>{
   const node=root.current;
   const target=node?.querySelector<HTMLElement>('[data-entry="'+current.selected+'"]')??node?.querySelector<HTMLElement>('.cs-control');
   if(target){focusControl(target);const pane=node?.closest('.cs-scroll');if(pane)pane.scrollTop=current.top;}
  });
  return()=>cancelAnimationFrame(id);
 },[current,active]);
 const paging=(delta:number)=>setStack(s=>[...s.slice(0,-1),frame(current.view,current.page+delta)]);
 const button=(label:string,fn:()=>void,disabled=false)=><StoreAction aria-label={label} aria-disabled={disabled} className="cs-control" focusClassName="cs-focus" onActivate={fn}>{label}</StoreAction>;
 return <section ref={root} className="cs-browse-page"><div className="cs-browse-heading"><h1>{current.view.label}</h1><div className="cs-actions">
 {button('Back',()=>{if(!pop())leave()})}
 {(current.page>0||current.result?.more)&&<>{button('Previous page',()=>paging(-1),!current.page)}<span>Page {current.page+1}</span>{button('Next page',()=>paging(1),!current.result?.more)}</>}
 </div></div>
 {current.view.article?<p className="cs-browse-article">{current.view.article}</p>:failed?<><p role="alert">Steam could not load this section.</p>{button('Retry',()=>retry(n=>n+1))}</>:!current.result?<p role="status">Loading…</p>:!current.result.entries.length?<p>{current.result.empty||'No items available.'}</p>:
 <div className="cs-browse-grid">{current.result.entries.map((entry,i)=><StoreAction key={i} data-entry={i} aria-label={entry.label} className={'cs-control cs-browse-item'+(entry.appid?' has-art':'')} focusClassName="cs-focus" noFocusRing onActivate={()=>{
  remember(i);
  if(entry.preference){setHideOwned(!hideOwned());setStack(s=>[...s.slice(0,-1),{...current,result:undefined}]);}
  else if(entry.offer)buy(entry.offer.id,entry.offer.bundle);
  else if(entry.appid)open(entry.appid);
  else if(entry.view)setStack(s=>[...s,frame(entry.view!)]);
  else if(entry.path)web(entry.path);
 }}>
 {entry.appid&&<div className="cs-browse-art"><StoreCover id={entry.appid} name={entry.label} capsule={entry.image} eager={i<5}/></div>}
 <strong>{entry.label}</strong>{entry.detail&&<small>{entry.detail}</small>}
 </StoreAction>)}</div>}
 </section>;
}
