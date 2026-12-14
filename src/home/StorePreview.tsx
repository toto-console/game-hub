import {focusControl} from '../navigation';
import {rememberStore,type StoreOrigin} from './store-return';
import {useEffect,useRef,useState} from 'react';
import {Focusable} from '@decky/ui';
import {Art,Button,FOCUSED_CLASS,useFocusHook} from './upstream/components';
import {openStore} from './upstream/steam';
import {featuredCategories,steamPromotions,loadStore,storeArtwork,type StoreItem} from '../store-content';
import {movedPointer} from './pointer-intent';

const asset=(id:number,file:string)=>`https://shared.steamstatic.com/store_item_assets/steam/apps/${id}/${file}`;

type PreviewItem=Pick<StoreItem,"id"|"name"|"image">&{path?:string};
// Steam app IDs keep this Home shelf order consistent across store languages.
const priorityApps=[
 3240220, // Grand Theft Auto V Enhanced
 1091500, // Cyberpunk 2077
 3764200, // Resident Evil Requiem
 2138330, // Cyberpunk 2077: Phantom Liberty
];
function homePreviewRank(item:PreviewItem){
 const index=priorityApps.indexOf(item.id);
 return index<0?priorityApps.length:index;
}
const itemPath=(item:PreviewItem)=>item.path??`app/${item.id}/`;
function Featured({item,select}:{item:PreviewItem;select:(item:PreviewItem)=>void}){
 const ref=useFocusHook(()=>select(item));
 return <Focusable ref={ref} aria-label={item.name} className="gh-store-card" focusClassName={FOCUSED_CLASS} noFocusRing
  onMouseMove={e=>{if(movedPointer(e))select(item);}} onActivate={()=>{
   const path=itemPath(item);
   rememberStore({part:'card',path,left:ref.current?.closest('.gh-store-row')?.scrollLeft});
   openStore(path);
  }}>
  <Art sources={item.image?[item.image]:[]} fallback={item.name}/>
 </Focusable>;
}
export function StorePreview({onHero,onFocus,origin}:{origin?:StoreOrigin;onHero:(id:number)=>void;onFocus:()=>void}){
 const root=useRef<HTMLDivElement>(null);
 const restored=useRef<StoreOrigin|undefined>(undefined);
 const [items,setItems]=useState<PreviewItem[]>([]),[selected,setSelected]=useState<PreviewItem>();
 const [events,setEvents]=useState(false);
 const [brand,setBrand]=useState<{id:number;logo?:string}>();
 useEffect(()=>{
  let live=true;
  const refresh=()=>Promise.all([loadStore(),featuredCategories().catch(()=>({}))]).then(([fallback,feeds])=>{
   const promos=steamPromotions(feeds);const list:PreviewItem[]=(promos.length?promos:[...fallback]).sort((a,b)=>homePreviewRank(a)-homePreviewRank(b));
   if(live){setEvents(!!promos.length);setItems(list);setSelected(old=>list.find(i=>i.id===old?.id&&i.path===old?.path)??list[0]);}
  });
  void refresh();
  const timer=setInterval(refresh,15*60_000);
  return()=>{live=false;clearInterval(timer);};
 },[]);
 useEffect(()=>{
  if(!origin||origin===restored.current||!items.length)return;
  if(origin.part==='tile'){restored.current=origin;return;}
  const index=items.findIndex(item=>itemPath(item)===origin.path);
  if(index<0){restored.current=origin;return;}
  setSelected(items[index]);
  const frame=requestAnimationFrame(()=>{
   const el=root.current;
   if(!el)return;
   restored.current=origin;
   const doc=el.ownerDocument,active=doc.activeElement;
   if(active&&active!==doc.body&&!active.matches('.ghd-home-row .ghd-selected')&&!el.contains(active))return;
   const row=el.querySelector<HTMLElement>('.gh-store-row');
   const target=origin.part==='brand'?el.querySelector<HTMLElement>('.gh-store-brand .ghd-button'):row?.querySelectorAll<HTMLElement>('.gh-store-card')[index];
   if(!target)return;
   focusControl(target);
   if(row&&origin.left!=null){
    row.scrollLeft=origin.left;
    const r=target.getBoundingClientRect(),v=row.getBoundingClientRect();
    if(r.left<v.left||r.right>v.right)row.scrollLeft+=(r.left<v.left?r.left-v.left:r.right-v.right);
   }
  });
  return()=>cancelAnimationFrame(frame);
 },[origin,items]);
 useEffect(()=>{
  onHero(selected?.id??0);
  if(!selected?.id)return;
  let live=true;
  void storeArtwork(selected.id).then(art=>{
   if(live)setBrand({id:selected.id,logo:art.logo});
  });
  return()=>{live=false;};
 },[selected,onHero]);
 return <div ref={root} className="ghd-info gh-store-info"><style>{storeCSS}</style>
  <Focusable className="ghd-buttons gh-store-brand" flow-children="row">
   <Button label={selected?`View ${selected.name} in Store`:'Open Steam Store'} onFocus={onFocus}
    onActivate={()=>{
     const path=selected?itemPath(selected):'';
     rememberStore({part:'brand',path});
     openStore(path);
    }}>
    {selected?.id?<Art sources={[...(brand?.id===selected.id&&brand.logo?[brand.logo]:[]),asset(selected.id,'logo.png')]} fallback={selected.name}/>:(selected?.name??'Steam Store')}
   </Button>
  </Focusable>
  {!!items.length&&<section><h2>{events?'Steam events & specials':'Must see'}</h2><Focusable className="ghd-row gh-store-row" flow-children="row">
   {items.map(item=><Featured key={item.path??item.id} item={item} select={setSelected}/>)}
  </Focusable></section>}
 </div>;
}
const storeCSS=`
.gh-store-info{width:84vw;margin-left:2.5vw}.gh-store-brand{margin-top:7vh}
.gh-store-brand .ghd-button{display:flex;justify-content:flex-start;width:35vw;height:28vh;max-width:none;padding:0;background:transparent;color:white;font-size:3vw;text-shadow:0 2px 8px #000;border-radius:.4vw}
.gh-store-brand img{width:100%;height:100%;object-fit:contain;object-position:left center;filter:drop-shadow(0 2px 5px #0007)}
.gh-store-info section{margin-top:3vh}
.gh-store-info h2{font-size:1.2vw;font-weight:400;margin:0 0 1vh}
.gh-store-row{display:flex;gap:1.65vw;padding:.5vh .3vw 1vh;overflow-x:auto;scrollbar-width:none;max-width:82vw}
.gh-store-card{flex:0 0 12.35vw;height:12.5vh;overflow:hidden;background:#12233a;cursor:pointer}
.gh-store-card>img{width:100%;height:100%;object-fit:cover}
.gh-store-card.ghd-focused{outline:2px solid white;outline-offset:2px}`;
