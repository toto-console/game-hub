import {useEffect,useLayoutEffect,useRef,useState,type MutableRefObject} from 'react';
import {TextField} from '@decky/ui';
import {StoreAction} from './StoreAction';
import {pointsBalance,pointsCatalog,redeemReward,type PointsReward} from './store-account';
import {focusControl} from '../navigation';

const filters:Record<string,number[]>={'Avatars':[15,14],'Profile backgrounds':[3,13],'All Points Shop items':[]};
const types:Record<number,string>={3:'Profile background',4:'Emoticon',13:'Mini-profile background',14:'Avatar frame',15:'Animated avatar'};
const title=(item:PointsReward)=>item.community_item_data?.item_title||item.community_item_data?.item_name||item.internal_description||'Steam reward';
function RewardArt({item,preview=false}:{item:PointsReward;preview?:boolean}){
 const host=useRef<HTMLDivElement>(null),[visible,setVisible]=useState(preview);
 const [failed,setFailed]=useState<string[]>([]);
 const data=item.community_item_data;
 useEffect(()=>{
  if(preview||!data?.animated||!host.current)return;
  const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting));
  observer.observe(host.current);return()=>observer.disconnect();
 },[preview,data?.animated]);
 const full=[data?.item_movie_webm,data?.item_movie_mp4],small=[data?.item_movie_webm_small,data?.item_movie_mp4_small];
 const movie=visible&&(preview?[...full,...small]:[...small,...full]).find(file=>file&&!failed.includes(file));
 const images=[data?.item_image_large,data?.item_image_small];
 const animatedImage=images.find(file=>file&&/\.(gif|webp|apng)$/i.test(file)&&!failed.includes(file));
 // Steam also delivers animated frames as PNG, with the small asset used for animation.
 const still=images.find(file=>file&&!failed.includes(file));
 const image=(visible&&data?.animated&&(animatedImage||(data.item_image_small&&!failed.includes(data.item_image_small)&&data.item_image_small)))||still;
 const url=(file:string)=>'https://shared.fastly.steamstatic.com/community_assets/images/items/'+item.appid+'/'+file;
 const reject=(file:string)=>setFailed(old=>old.includes(file)?old:[...old,file]);
 return <div ref={host} className="cs-reward-media">{movie?
  <video key={movie} src={url(movie)} poster={still?url(still):undefined} autoPlay muted loop playsInline onError={()=>reject(movie)}/>:
  image?<img key={image} loading={preview?'eager':'lazy'} alt="" src={url(image)} onError={()=>reject(image)}/>:null}</div>;
}
export function PointsShop({category,backHandler,leave}:{category:string;backHandler:MutableRefObject<(()=>boolean)|null>;leave:()=>void}){
 const [query,setQuery]=useState('');
 const [pages,setPages]=useState(['']),cursor=pages[pages.length-1];
 const [page,setPage]=useState<Awaited<ReturnType<typeof pointsCatalog>>>(),[retry,setRetry]=useState(0),[failed,setFailed]=useState(false);
 const [item,select]=useState<PointsReward>(),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false);
 const lock=useRef(false),[balance,setBalance]=useState<number>(),[message,setMessage]=useState(''),[redeemed,setRedeemed]=useState(new Set<number>());
 const root=useRef<HTMLElement>(null),restore=useRef(0);
 useEffect(()=>{let live=true;pointsBalance().then(n=>{if(live)setBalance(n)}).catch(()=>{});return()=>{live=false}},[]);
 useEffect(()=>{let live=true;setPage(undefined);setFailed(false);
  const timer=setTimeout(()=>pointsCatalog(filters[category],cursor,query.trim()).then(result=>{if(live)setPage(result)}).catch(()=>{if(live)setFailed(true)}),query?250:0);
  return()=>{live=false;clearTimeout(timer)};
 },[category,cursor,retry,query]);
 function back(){
  if(lock.current)return true;
  if(confirm){setConfirm(false);return true}
  if(item){restore.current=item.defid;select(undefined);setMessage('');return true}
  return false;
 }
 useLayoutEffect(()=>{backHandler.current=back;return()=>{backHandler.current=null}});
 useLayoutEffect(()=>{
  const frame=requestAnimationFrame(()=>{
   const dest=root.current?.querySelector<HTMLElement>(item?'.cs-control':restore.current?'[data-reward="'+restore.current+'"]':'.cs-control');
   if(dest){focusControl(dest);restore.current=0}
  });return()=>cancelAnimationFrame(frame);
 },[item,confirm,cursor]);
 async function purchase(){
  if(!item||!confirm||lock.current||redeemed.has(item.defid))return;
  lock.current=true;setBusy(true);
  try{await redeemReward(item);setRedeemed(old=>new Set(old).add(item.defid));setMessage('Added to your Steam inventory.');
   setBalance(undefined);void pointsBalance().then(setBalance).catch(()=>{});
  }catch(e){setMessage(e instanceof Error?e.message:'Steam could not confirm the redemption.')}
  finally{lock.current=false;setBusy(false);setConfirm(false)}
 }
 const button=(label:string,action:()=>void,disabled=false)=><StoreAction aria-label={label} className="cs-control" focusClassName="cs-focus" aria-disabled={disabled} onActivate={action}>{label}</StoreAction>;
 const cost=item?Number(item.point_cost):NaN;
 return <section className="cs-points" ref={root}><h1>{item?title(item):category}</h1>
 {balance!==undefined&&<p>{balance.toLocaleString()} Steam Points available</p>}
 {item?<><div className="cs-reward-preview"><RewardArt key={item.defid} item={item} preview/></div><p>{types[item.community_item_class]||'Points Shop item'} · {cost.toLocaleString()} points</p>
 {item.community_item_data?.item_description&&<p>{item.community_item_data.item_description}</p>}
 {message&&<p role="status">{message}</p>}
 {confirm&&<p>Spend {cost.toLocaleString()} Steam Points on {title(item)}?</p>}
 <div className="cs-actions">{button(confirm?'Cancel':'Back',back,busy)}
 {confirm?button(busy?'Redeeming…':'Confirm redemption',()=>void purchase(),busy):!redeemed.has(item.defid)&&button(balance!==undefined&&balance<cost?'Insufficient points':'Redeem with points',()=>{setMessage('');setConfirm(true)},!Number.isSafeInteger(cost)||cost<0||(balance!==undefined&&balance<cost))}</div></>:
 <><div className="cs-query"><TextField label={'Search '+category.toLowerCase()} value={query} onChange={e=>{setQuery(e.target.value);setPages([''])}}/></div>
 {page&&<p>{page.total_count.toLocaleString()} rewards · Page {pages.length.toLocaleString()}</p>}
 <div className="cs-actions">{button('Back to Browse',leave)}{pages.length>1&&button('Previous page',()=>setPages(old=>old.slice(0,-1)))}{page?.next_cursor&&page.next_cursor!==cursor&&page.definitions.length>0&&button('Next page',()=>setPages([...pages,page.next_cursor!]))}</div>
 {failed?<><p role="alert">Steam could not load these rewards.</p>{button('Retry',()=>setRetry(n=>n+1))}</>:!page?<p role="status">Loading rewards…</p>:!page.definitions.length?<p>No rewards available.</p>:<div className="cs-layout five">{page.definitions.map(r=><StoreAction key={r.defid} data-reward={r.defid} aria-label={title(r)} className="cs-control cs-reward" focusClassName="cs-focus" onActivate={()=>select(r)}><RewardArt item={r}/><strong>{title(r)}</strong><small>{Number(r.point_cost).toLocaleString()} points</small></StoreAction>)}</div>}</>}
 </section>;
}
