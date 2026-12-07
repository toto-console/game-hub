import {InstallDialog} from './InstallDialog';
import {storeText} from './store-text';
import {openGameDownloads} from '../game-action';
import {useDownloadsSnapshot} from '../downloads-live';
import {GiftMenu} from './GiftMenu';
import {StoreDiscovery} from './StoreDiscovery';
import {openProductLibrary} from './native-library';
import {ownedProduct,giftable,type GiftOffer} from './store-account';
import {canResumeGame,resumeRunningGame} from '../resume-running-game';
import {useDownloadTick} from '../downloads-live';
import {BrowseCatalog,type BrowseFrame} from './BrowseCatalog';
import {browseLabels} from './browse-data';
import {LoadingSurface} from '../LoadingSurface';
import {salePage as fetchSalePage} from './store-search';
import {PointsShop} from './PointsShop';
import {SaleCatalog} from './SaleCatalog';
import {StoreAction} from './StoreAction';
import {playSound} from '../native-navigation-audio';
import {consoleMotion} from './console-motion';
import {recentApps} from './upstream/steam';
import {FreeCatalog} from './FreeCatalog';
import {MediaViewer,mediaItems} from './StoreMedia';
import {AccountPage,WishAction} from './AccountPage';
import {StoreCover,warmStoreCover} from './StoreCover';
import {CatalogSearch} from './CatalogSearch';
import {ProductCommunity} from './ProductCommunity';
import {region,addBundle,addPackage,catalogItems,publicDetailsURL,discoveryItems,catalogCapsule,similarGames,wishlistIds} from './store-account';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Focusable,GamepadButton,Navigation,Router,useParams} from '@decky/ui';
import {MdBarChart,MdEvent,MdLocalOffer,MdExplore,MdDateRange,MdCategory,MdBusiness,MdBuild,MdExtension,MdApps,MdMusicNote,MdCheckCircle,MdDevices,MdVisibility,MdPeople,MdGroups,MdAccessibility,MdStar,MdArticle,MdCardGiftcard,MdTune,MdAutorenew,MdAccountCircle,MdWallpaper,MdGames,MdVideogameAsset,MdSportsEsports,MdPlayCircleOutline,MdShoppingBag,MdSearch,MdFavoriteBorder,MdShoppingCart,MdMoreHoriz} from 'react-icons/md';
import {boundedJSON,cachedStoreItems,steamPromotions,featuredCategories,loadStore,storeArtwork,type StoreItem} from '../store-content';
import {openGameHubWeb} from '../fullscreen-web';
import {Art} from './upstream/components';
import {bindStoreDirections} from './store-directions';
import {focusNavigation} from '../navigation';
import {focusControl} from '../navigation';
import {motionAllowed} from '../focus-motion';
import {storeStyle} from './console-store-style';

const tabs=['Latest','Collections','Free to Play','Browse'];
const steamWeb=(path:string)=>openGameHubWeb(path==='checkout'?'https://checkout.steampowered.com/checkout/':'https://store.steampowered.com/'+path,url=>Navigation.NavigateToSteamWeb(url));
function control(label:string,action:()=>void,content:React.ReactNode=label,cls=''){
 return <StoreAction noFocusRing key={label} aria-label={label} className={'cs-control '+cls} focusClassName="cs-focus" onActivate={action}>{content}</StoreAction>;
}
function ProductPrimaryAction({id,purchase}:{id:number;purchase:React.ReactNode}){
 const [running,setRunning]=useState(()=>canResumeGame(id));
 const [failed,setFailed]=useState(false);
 useDownloadTick(()=>setRunning(canResumeGame(id)),[id]);
 if(!running)return <>{purchase}</>;
 return <>{control('Resume',()=>{
   try{setFailed(!resumeRunningGame(document,id));}catch{setFailed(true);}
 })}{failed&&<small role="alert">Steam could not resume this game.</small>}</>;
}
function section(title:string,children:React.ReactNode,layout:string){
 return <section key={title}><h2>{title}</h2><div className={'cs-layout '+layout}>{children}</div></section>;
}
const browseIcons=[MdGames,MdBarChart,MdEvent,MdLocalOffer,MdExplore,MdDateRange,MdCategory,MdBusiness,MdBuild,MdPlayCircleOutline,MdExtension,MdApps,MdMusicNote,MdVideogameAsset,MdCheckCircle,MdSportsEsports,MdDevices,MdVisibility,MdPeople,MdGroups,MdAccessibility,MdStar,MdArticle,MdCardGiftcard,MdTune,MdAutorenew];
const pointsDestinations=[
 {label:'Avatars',Icon:MdAccountCircle},
 {label:'Profile backgrounds',Icon:MdWallpaper},
 {label:'All Points Shop items',Icon:MdShoppingBag},
];
const collections=[
 {name:'Featured games',feed:'top_sellers'},{name:'Special offers',feed:'specials'},{name:'New releases',feed:'new_releases'}
];
type SalePreview=Awaited<ReturnType<typeof fetchSalePage>>['games'];
let preview:SalePreview=[],previewUntil=0,previewRegion='',previewRequest:Promise<SalePreview>|undefined;
function saleRegionKey(){
 try{const {COUNTRY,LANGUAGE}=region();return COUNTRY+'|'+LANGUAGE;}catch{return '';}
}
function landingDeals(){
 const key=saleRegionKey();
 if(key!==previewRegion){previewRegion=key;preview=[];previewRequest=undefined;previewUntil=0;}
 if(Date.now()<previewUntil)return Promise.resolve(preview);
 if(previewRequest)return previewRequest;
 const request=fetchSalePage(0).then(result=>{
  const list=result.games.slice(0,8);
  if(key===previewRegion){preview=list;previewUntil=Date.now()+5*60000;}
  return list;
 }).finally(()=>{if(previewRequest===request)previewRequest=undefined;});
 previewRequest=request;
 return request;
}
export function warmStoreLanding(){
 const warm=(items:{id:number;name:string;image?:string}[])=>{
  for(const item of items)warmStoreCover(item.id,item.name,item.image);
 };
 void landingDeals().then(warm).catch(()=>{});
 void loadStore().then(warm).catch(()=>{});
 void featuredCategories().then(feeds=>{
  for(const key of ['top_sellers','new_releases']){
   for(const item of (feeds?.[key]?.items??[]).filter((x:any)=>x.type===0).slice(0,4)){
    warmStoreCover(item.id,item.name,item.large_capsule_image||item.header_image);
   }
  }
 }).catch(()=>{});
}

type StorePosition={label:string;top:number;left:number;tile?:boolean};
type BrowseReturn={owner:string;key?:string;collection:string;product:number;cart:boolean;origin:StorePosition|null;frames?:BrowseFrame[];position:StorePosition};
let browseReturn:BrowseReturn|undefined;
function storeOwner(){return String((window as any).App?.m_CurrentUser?.strSteamID??'')}
function storeHistoryKey(){return (Router?.WindowStore?.GamepadUIMainWindowInstance as any)?.m_history?.location?.key;}
export function ConsoleStore(props:{motion?:boolean}){
 const id=storeOwner;
 const [owner,setOwner]=useState(id);
 useEffect(()=>{const update=()=>setOwner(id());const user=window.SteamClient?.User;
  const sub=user?.RegisterForLoginStateChange?.(update);window.addEventListener('focus',update);
  return()=>{sub?.unregister?.();window.removeEventListener('focus',update)}},[]);
 return <StoreSession key={owner} {...props}/>;
}
function StoreSession({motion=true}:{motion?:boolean}){
 const route=useParams<{product?:string}>().product,search=route==='search',account=route==='wishlist'||route==='cart';
 const [resume]=useState(()=>!route&&browseReturn?.owner===storeOwner()&&browseReturn.key===storeHistoryKey()?browseReturn:undefined);
 useEffect(()=>{if(!route)browseReturn=undefined;},[route]);
 const frames=useRef<BrowseFrame[]|undefined>(resume?.frames);
 const resumedPosition=useRef(resume?.position);
 const [browseProduct,selectBrowseProduct]=useState(resume?.product??0);
 const [browseCart,setBrowseCart]=useState(resume?.cart??false);
 const cartOrigin=useRef<{label:string;top:number}|null>(null);
 const product=Number(route)||(!route?browseProduct:0);
 const browseBack=useRef<(()=>boolean)|null>(null);
 const origin=useRef<StorePosition|null>(resume?.origin??null);
 const [tab,setTab]=useState(resume?3:0),[collection,setCollection]=useState(resume?.collection??''),[sorted,setSorted]=useState(false);
 const [salePreview,setSalePreview]=useState<SalePreview>(()=>previewRegion===saleRegionKey()?preview:[]);
 useEffect(()=>{let active=true;landingDeals().then(list=>{if(active)setSalePreview(list)}).catch(()=>{});return()=>{active=false}},[]);
 const [salePage,setSalePage]=useState(0);
 const [loadingFeatured,setLoadingFeatured]=useState(()=>!cachedStoreItems().length);
 const [items,setItems]=useState<StoreItem[]>(cachedStoreItems),[feeds,setFeeds]=useState<Record<string,{items:any[]}>>({});
 const [details,setDetails]=useState<any>(),[art,setArt]=useState<{hero?:string;logo?:string}>({}),[media,setMedia]=useState(''),[error,setError]=useState('');
 const [wishes,setWishes]=useState<any[]>([]),[viewed,setViewed]=useState<any[]>([]);
 useEffect(()=>{let live=true;wishlistIds().then(ids=>catalogItems(ids.map(appid=>({appid})))).then(rows=>{if(live)setWishes(rows)}).catch(()=>{});return()=>{live=false}},[route]);
 useEffect(()=>{let live=true;try{
   const key='gh-viewed-'+(window as any).App.m_CurrentUser.strSteamID;
   const old=JSON.parse(sessionStorage.getItem(key)||'[]');
   const ids:number[]=(product?[product,...old.filter((n:number)=>n!==product)]:old).slice(0,20);
   if(product)sessionStorage.setItem(key,JSON.stringify(ids));
   catalogItems(ids.map(appid=>({appid}))).then(rows=>{if(live)setViewed(rows.filter(p=>p.visible))}).catch(()=>{});
  }catch{}return()=>{live=false}},[product]);
 const [played,setPlayed]=useState<{name:string;items:any[]}>();
 useEffect(()=>{let live=true;const game=recentApps(50).find(p=>p.app_type===1);if(game)similarGames(game.appid).then(items=>{if(live&&items.length)setPlayed({name:game.display_name,items})}).catch(()=>{});return()=>{live=false}},[]);
 const [detailAttempt,retryDetails]=useState(0);
 const [offer,setOffer]=useState<any>(),[recommended,setRecommended]=useState<any[]>([]);
 useEffect(()=>{let live=true;discoveryItems().then(rows=>{if(live)setRecommended(rows.filter(p=>p.visible&&p.item_type===0))}).catch(()=>{});return()=>{live=false}},[]);
 const [installId,setInstallId]=useState(0);
 const primaryOrigin=useRef<HTMLElement|null>(null);
 const transfer=useDownloadsSnapshot(!!product).rows.find(r=>r.appid===product&&r.section!=='completed'&&r.section!=='uploads');
 const closeInstall=()=>{setInstallId(0);requestAnimationFrame(()=>focusControl(root.current?.querySelector('article .cs-actions .cs-control')))};
 const showDownloads=()=>{try{openGameDownloads(product,primaryOrigin.current??root.current?.querySelector('article .cs-actions .cs-control'));setInstallId(0)}catch(e){setError(String(e));closeInstall()}};
 const [gift,setGift]=useState(false);
 const [ownership,setOwnership]=useState<{id:number;owned:boolean}>();
 const giftOrigin=useRef<HTMLElement|null>(null),discoveryBack=useRef<(()=>boolean)|null>(null),discoveryOrigin=useRef<HTMLElement|null>(null);
 const closeGift=()=>{setGift(false);requestAnimationFrame(()=>focusControl(giftOrigin.current))};
 useEffect(()=>{setGift(false);setOwnership(undefined);if(!product)return;
  let seq=0,live=true;const refresh=()=>{const n=++seq;ownedProduct(product).then(owned=>{if(live&&seq===n)setOwnership({id:product,owned})}).catch(()=>{if(live&&seq===n)setOwnership(undefined)})};
  refresh();window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);
  return()=>{live=false;window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)};
 },[product,detailAttempt]);
 const root=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(root.current)return bindStoreDirections(root.current)},[]);
 useEffect(()=>{
  const frame=requestAnimationFrame(()=>{
   const el=root.current;if(!el||media||el.querySelector('.cs-install'))return;
   if(mediaAnchor.current){
    const target=Array.from(el.querySelectorAll<HTMLElement>('.cs-scroll .cs-control')).find(control=>control.getAttribute('aria-label')===mediaAnchor.current);
    mediaAnchor.current='';
    if(target){focusControl(target);return;}
   }
   if(resumedPosition.current){
    const pos=resumedPosition.current;
    const n=Array.from(el.querySelectorAll<HTMLElement>('.cs-control')).find(n=>n.offsetWidth&&n.getAttribute('aria-label')===pos.label);
    if(n){focusControl(n);if(scroller.current)scroller.current.scrollTop=pos.top;resumedPosition.current=undefined;return;}
   }
   if(!product&&!route&&!collection&&origin.current){
    const saved=origin.current;
    const target=discoveryOrigin.current?.offsetWidth?discoveryOrigin.current:Array.from(el.querySelectorAll<HTMLElement>(saved.tile?'.cs-browse-tile':'.cs-scroll .cs-control')).find(n=>n.getAttribute('aria-label')===saved.label);
    if(target){focusControl(target);const pane=target.closest('.cs-scroll');if(pane)pane.scrollTop=saved.top;const rail=target.closest('.strip');if(rail)rail.scrollLeft=saved.left;origin.current=null;return;}
   }
   if(browseCart){focusControl(el.querySelector<HTMLElement>('.cs-cart-back'));return;}
   if(product&&cartOrigin.current){
    const saved=cartOrigin.current;
    const target=Array.from(el.querySelectorAll<HTMLElement>('.cs-scroll .cs-control')).find(n=>n.offsetWidth&&n.getAttribute('aria-label')===saved.label);
    if(target){focusControl(target);if(scroller.current)scroller.current.scrollTop=saved.top;cartOrigin.current=null;return;}
   }
   if(!product&&browseLabels.includes(collection))return;
   if(!product&&!collection&&!route&&scrollMemory.current)return;
   const next=el.querySelector<HTMLElement>(product?'article .cs-actions .cs-control':collection?'.cs-scroll .cs-control':search||route==='wishlist'?'.cs-scroll input':route==='cart'?'.cs-scroll .cs-control':'nav .active');
   if(next)focusControl(next);
  });
  return()=>cancelAnimationFrame(frame);
 },[route,product,collection,media,tab,browseCart,!!(product&&details)]);
 const scroller=useRef<HTMLDivElement>(null);
 useEffect(()=>{let live=true;void loadStore().then(list=>{if(live)setItems(list)}).catch(()=>{}).finally(()=>{if(live)setLoadingFeatured(false)});void featuredCategories().then(x=>{if(live)setFeeds(x)}).catch(()=>{});return()=>{live=false}},[]);
 useEffect(()=>{let live=true;setDetails(undefined);setArt({});setError('');setMedia('');
 setOffer(undefined);if(product){void catalogItems([{appid:product}],false,true).then(([p])=>{if(live)setOffer(p)}).catch(()=>{});void storeArtwork(product).then(x=>{if(live)setArt(x)});void boundedJSON(publicDetailsURL(product)).then(x=>{if(live){const d=x?.[product]?.data;if(d)setDetails(d);else setError('Game details unavailable')}}).catch(()=>{if(live)setError('Steam could not load this game')});}
 return()=>{live=false}},[product,detailAttempt]);
 const mediaAnchor=useRef('');
 const closeMedia=()=>{playSound('HideModal');setMedia('')};
 const pointsBack=useRef<(()=>boolean)|null>(null);
 const back=()=>{
  if(installId===product&&installId){closeInstall();return;}
  if(gift){(root.current?.querySelector('.cs-gift') as any)?.onGiftBack?.();return;}
   if(media){closeMedia();return;}
  if(!route&&browseCart){setBrowseCart(false);return;}
  if(!route&&browseProduct){playSound('OutOfGameDetail');selectBrowseProduct(0);return;}
  if(!route&&(pointsBack.current?.()||browseBack.current?.()||discoveryBack.current?.()))return;
  playSound(product?'OutOfGameDetail':'CloseSideMenu');
  if(!route&&collection){setCollection('');return;}
  Navigation.NavigateBack();
 };
 const previousTab=useRef(tab);
 useLayoutEffect(()=>{
  const pane=scroller.current;
  root.current?.dispatchEvent(new Event("gh-store-view-change"));
  const direction=Math.sign(tab-previousTab.current);
  previousTab.current=tab;
  if(!pane||!motionAllowed(pane))return;
  const offset=direction?`translateX(${direction*22}px)`:'translateY(14px)';
  const entry=pane.animate([{opacity:.6,transform:offset},{opacity:1,transform:'none'}],
    {duration:consoleMotion.pageMs,easing:consoleMotion.easeOut});
  return ()=>entry.cancel();
 },[tab,route,collection,motion]);
 const change=(i:number)=>{if(i!==tab)playSound('ChangeTabs');setTab(i);setCollection('');scroller.current?.scrollTo(0,0)};
 const scrollMemory=useRef<{top:number;label:string}|null>(null);
 useEffect(()=>{
  const saved=scrollMemory.current;if(product||!saved||!scroller.current)return;
  const target=Array.from(scroller.current.querySelectorAll<HTMLElement>('.cs-control')).find(n=>n.getAttribute('aria-label')===saved.label);
  if(!target)return;
  const frame=requestAnimationFrame(()=>{scroller.current!.scrollTop=saved.top;focusControl(target);scrollMemory.current=null});
  return()=>cancelAnimationFrame(frame);
 },[product,collection,items,feeds]);
 const open=(id:number)=>{playSound('IntoGameDetail');if(!route&&tab===3){if(!collection){discoveryOrigin.current=scroller.current?.ownerDocument.activeElement as HTMLElement;saveOrigin();}else if(!browseLabels.includes(collection)&&scroller.current)scrollMemory.current={top:scroller.current.scrollTop,label:scroller.current.ownerDocument.activeElement?.getAttribute('aria-label')||''};selectBrowseProduct(id);scroller.current?.scrollTo(0,0);return;}if(scroller.current)scrollMemory.current={top:scroller.current.scrollTop,label:scroller.current.ownerDocument.activeElement?.getAttribute('aria-label')||''};Navigation.Navigate('/game-hub/store/'+id);};
 const grid=(list:any[],discounts=false,eager=false)=>list.map((item,index)=>control(item.name,()=>open(item.id),<><StoreCover eager={eager&&index<8} id={item.id} name={item.name} capsule={item.image||catalogCapsule(item)||item.large_capsule_image||item.header_image}/>{discounts&&<b className="cs-discount">-{item.discount_percent}%</b>}<span>{item.name}</span></>,'cs-game'));
 const rememberBrowse=()=>{
  if(tab!==3||route)return;
  const el=root.current?.ownerDocument.activeElement;
  browseReturn={owner:storeOwner(),key:storeHistoryKey(),collection,product:browseProduct,cart:browseCart,origin:origin.current,frames:frames.current,position:{label:el?.getAttribute('aria-label')??'',top:scroller.current?.scrollTop??0,left:el?.closest('.strip')?.scrollLeft??0}};
 };
 const web=(path:string)=>{rememberBrowse();steamWeb(path);};
 const saveOrigin=(label?:string)=>{
  const target=scroller.current?.ownerDocument.activeElement;
  origin.current={tile:!!target?.closest('.cs-browse-tile'),label:label||target?.getAttribute('aria-label')||'',top:scroller.current?.scrollTop??0,left:target?.closest('.strip')?.scrollLeft??0};
 };
 const pick=(name:string)=>{frames.current=undefined;saveOrigin(name);setSalePage(0);setCollection(name);setSorted(false);scroller.current?.scrollTo(0,0)};
 const groups=collections.map(c=>control(c.name,()=>pick(c.name),<><Art sources={[feeds[c.feed]?.items?.[0]?.large_capsule_image].filter(Boolean)}/><strong>{c.name}</strong></>,'cs-editorial'));
 const feed=feeds[collections.find(c=>c.name===collection)?.feed||'top_sellers']?.items||[];
 const [dlc,setDlc]=useState<any[]>([]);
 useEffect(()=>{let live=true;setDlc([]);if(details?.dlc?.length)void catalogItems(details.dlc.slice(0,50).map((appid:number)=>({appid}))).then(rows=>{if(live)setDlc(rows.filter(x=>x.visible&&x.success===1).map(x=>({id:x.id,name:x.name}))) }).catch(()=>{});return()=>{live=false}},[details]);
 const fallback=offer?.id===product&&offer.name?{name:offer.name,short_description:offer.basic_info?.short_description,header_image:catalogCapsule(offer)}:undefined;
 const d=Number(details?.steam_appid)===product?details:fallback,gallery=mediaItems(d);
 const price=offer?.id===product?offer.best_purchase_option:undefined,owned=ownership?.id===product&&ownership.owned;
 const free=offer?.is_free||d?.is_free,upcoming=d?.release_date?.coming_soon||offer?.release?.is_coming_soon;
 const discount=price?.discount_pct>0&&!price?.should_suppress_discount_pct&&!price?.hide_discount_pct_for_compliance;
 const paid=!!price?.formatted_final_price&&Number(price.final_price_in_cents)>0;
 const eligibleFree=(!d?.type||['game','demo','beta'].includes(d.type))&&!upcoming&&offer?.visible!==false&&!paid&&(free||price?.is_free_license||price?.is_free_to_keep);
 const primary=transfer?(transfer.status==='Queued'||transfer.status==='Scheduled'?'In Download Queue':transfer.status)+(transfer.percent!==undefined?' · '+Math.floor(transfer.percent)+'%':''):owned?'In Library':paid?(upcoming?'Preorder · ':'')+price.formatted_final_price:upcoming?(d?.release_date?.date||'Coming soon'):offer?.visible===false?'Unavailable':eligibleFree?(price?.is_free_to_keep&&!free?'Add to Library':'Play for Free'):d?.price_overview?.final_formatted||'View availability';
 const giftOffers:GiftOffer[]=[...(offer?.id===product?offer.purchase_options??[]:[]),price].filter((p,i,all)=>p&&giftable(p)&&all.findIndex(o=>o&&o.packageid===p.packageid&&o.bundleid===p.bundleid)===i);
 const primaryAction=()=>{primaryOrigin.current=root.current?.querySelector('article .cs-actions .cs-control')??null;if(transfer){showDownloads();return}if(owned)openProductLibrary(product);else if(ownership?.id===product&&paid&&(price.packageid||price.bundleid))void buy(price.packageid||price.bundleid,!price.packageid);else if(eligibleFree)setInstallId(product);else if(upcoming&&!paid)setError('This game is not available to install yet.');else if(offer?.visible===false)setError('This product is unavailable for this account.');else web('app/'+product+'/')};
 const cartLock=useRef(false);
 const buy=async(pkg:number,bundle=false)=>{if(cartLock.current)return;cartLock.current=true;const saved={label:document.activeElement?.getAttribute('aria-label')||'',top:scroller.current?.scrollTop??0};try{await (bundle?addBundle(pkg):addPackage(pkg));if(!route&&tab===3){cartOrigin.current=saved;setBrowseCart(true);scroller.current?.scrollTo(0,0);}else Navigation.Navigate('/game-hub/store/cart')}catch(e){setError(String(e))}finally{cartLock.current=false}};
 return <Focusable noFocusRing ref={root} data-motion={motion} className="cs-store" onCancel={back} onButtonDown={e=>{if(!gift&&!media&&!product&&!route&&!collection&&e.detail.button===GamepadButton.SECONDARY){e.preventDefault();e.stopPropagation();focusNavigation(root.current?.querySelector('[aria-label="Search"]'));return;}if(!search&&!account&&!product&&!collection&&(e.detail.button===GamepadButton.BUMPER_LEFT||e.detail.button===GamepadButton.BUMPER_RIGHT)){e.preventDefault();e.stopPropagation();change((tab+(e.detail.button===GamepadButton.BUMPER_LEFT?3:1))%4)}}}>
 <style>{storeStyle}</style>{!!product&&art.hero&&<div className="cs-product-backdrop" aria-hidden="true"><img className="cs-bg" src={art.hero} alt=""/></div>}
 <header>{d?.header_image?<img src={d.header_image}/>:<MdShoppingBag/>}{product?storeText(d?.name||'Steam Store'):'Steam Store'}</header>
 {!search&&!account&&!product&&!collection&&<nav>{tabs.map((t,i)=>control(t,()=>change(i),t,i===tab?'active':''))}<aside/>{[MdSearch,MdFavoriteBorder,MdShoppingCart,MdMoreHoriz].map((Icon,i)=>control(['Search','Wishlist','Shopping cart','More options'][i],()=>{if(i<3){rememberBrowse();Navigation.Navigate('/game-hub/store/'+['search','wishlist','cart'][i]);}else web('account/')},<Icon/>))}</nav>}
 <div className="cs-scroll" ref={scroller}>
  {!route&&tab===3&&!collection&&<div hidden={!!product||browseCart} inert={!!product||browseCart}><StoreDiscovery active={!product&&!browseCart} backHandler={discoveryBack} open={open} recommended={recommended} played={played}/></div>}
  {!route&&browseLabels.includes(collection)&&<div hidden={!!product||browseCart} inert={!!product||browseCart}><BrowseCatalog key={collection} name={collection} active={!product&&!browseCart} backHandler={browseBack} leave={()=>setCollection('')} open={open} web={web} buy={buy} frames={frames}/></div>}
  {browseCart&&control('Back',back,'Back','cs-cart-back')}
  {error&&!product&&collection&&<p role="alert">{error}</p>}
  {account||browseCart?<AccountPage key={route} cart={browseCart||route==='cart'} checkout={()=>web('checkout')}/>:search?<CatalogSearch open={open} discovery={recommended} viewed={viewed}/>:product?<>{d?<><article><small>{d.type}</small>{art.logo?<img className="cs-logo" src={art.logo}/>:<h1>{storeText(d.name??'')}</h1>}<p>{storeText(d.short_description??'')}</p><div className="cs-actions">{control(primary,primaryAction,<>{!owned&&discount&&<><del>{price.formatted_original_price}</del> −{price.discount_pct}%　</>}{primary}</>)}{canResumeGame(product)&&<ProductPrimaryAction id={product} purchase={null}/>}<WishAction key={product} id={product} name={storeText(d.name??'')}/>{giftOffers.length>0?control('More options',()=>{giftOrigin.current=root.current?.querySelector<HTMLElement>('article [aria-label="More options"]')??null;setGift(true)},'•••'):control('Steam product information',()=>web('app/'+product+'/'),'•••')}</div><summary>{(d.developers??d.publishers)?.map(storeText).join(', ')}<br/>{d.release_date?.date}</summary></article>
 {error&&!details?control('Retry game details',()=>retryDetails(n=>n+1)):error&&<p role="alert">{error}</p>}{gallery.length>0&&section('Media',gallery.map((m,i)=>control(m.name,()=>{mediaAnchor.current=m.name;playSound('ShowModal');setMedia(String(i+1))},<><img src={m.thumb} alt=""/>{m.video&&<b>Play</b>}</>,m.video?'cs-trailer-preview':'')),'strip')}
 {offer?.purchase_options?.some((s:any)=>s.packageid||s.bundleid)&&section('Choose edition',offer.purchase_options.filter((s:any)=>s.packageid||s.bundleid).map((s:any)=>control([s.purchase_option_name,s.formatted_final_price].filter(Boolean).join(' · '),()=>Number(s.final_price_in_cents)>0?(s.packageid?void buy(s.packageid):void buy(s.bundleid,true)):eligibleFree?primaryAction():setError('This edition is unavailable for installation.'))),'cs-editions')}
 {dlc.length>0&&section('Add-ons',grid(dlc),'strip')}<ProductCommunity id={product}/>{section('Product information',<>
 {d.publishers?.length>0&&<p>Publisher · {d.publishers.map(storeText).join(', ')}</p>}
 {d.supported_languages&&<p>Languages · {new DOMParser().parseFromString(d.supported_languages,'text/html').body.textContent}</p>}
 {d.pc_requirements?.minimum&&<p>{new DOMParser().parseFromString(d.pc_requirements.minimum,'text/html').body.textContent}</p>}
 {control('Full Steam product details',()=>web('app/'+product+'/'))}</>,'legal')}{section('Game and legal information',<p>{new DOMParser().parseFromString(d.about_the_game||'','text/html').body.textContent}</p>,'legal')}</>:error?<><p>{error}</p>{control('Retry game details',()=>retryDetails(n=>n+1))}</>:<LoadingSurface size="screen" label="Loading game"/>}</>:
 browseLabels.includes(collection)?null:pointsDestinations.some(p=>p.label===collection)?<PointsShop key={collection} category={collection} backHandler={pointsBack} leave={back}/>:collection==='Sale Event'?<SaleCatalog page={salePage} changePage={setSalePage} grid={rows=>grid(rows,true)} back={back}/>:collection?<><h1>{collection}</h1>{control('Sort by: '+(sorted?'Name':'Default'),()=>setSorted(!sorted))}{section(collection,grid(sorted?[...feed].sort((a,b)=>a.name.localeCompare(b.name)):feed),'five')}</>:
 tab===0&&loadingFeatured?<LoadingSurface label="Loading store"/>:tab===0?<>{section("What's hot",grid(items.filter(i=>i.category==='Featured').slice(0,6),false,true),'mosaic')}{steamPromotions(feeds).length>0&&section('Steam events & specials',steamPromotions(feeds).map(p=>control(p.name,()=>p.id?open(p.id):web(p.path),<>{p.image&&<img src={p.image} alt="" style={{width:'100%',maxHeight:'13vh',objectFit:'cover'}}/>}<span>{p.name}</span></>,'cs-category')),'strip')}{section('Sale Event',<>{control('Browse all deals',()=>pick('Sale Event'),'Browse all deals','cs-category')}{grid(salePreview,true,true)}</>,'strip')}{section('Coming soon',grid(items.filter(i=>i.category==='Coming soon')),'strip')}{recommended.length>0&&section('Recommended for you',grid(recommended),'strip')}{played&&section('Because you played '+played.name,grid(played.items),'strip')}{collections.filter(c=>c.feed!=='specials').map(c=>feeds[c.feed]?.items?.length?section(c.feed==='top_sellers'?'Top sellers':c.name,grid(feeds[c.feed].items.filter(p=>p.type===0)),'strip'):null)}{wishes.some(p=>p.best_purchase_option?.discount_pct>0)&&section('On sale on your wishlist',grid(wishes.filter(p=>p.best_purchase_option?.discount_pct>0)),'strip')}{viewed.length>0&&section('Recently viewed',grid(viewed),'strip')}{section('See more',['Games','Steam Deck','Free to Play','Demos'].map((n,i)=>{const Icon=[MdGames,MdVideogameAsset,MdSportsEsports,MdPlayCircleOutline][i];return control(n,()=>i===2?change(2):web(['search/','steamdeck/','','demos/'][i]),<><Icon/>{n}</>,'cs-category')}),'four')}</>:
 tab===1?<>{section('Featured collections',groups,'three')}{section('Curated by Steam',groups.slice(1),'two')}{section('Explore now',groups.slice(0,1),'banner')}</>:
 tab===2?<FreeCatalog open={open} recommended={recommended}/>:
 <>{section('Steam Points',pointsDestinations.map(({label,Icon})=>control(label,()=>pick(label),<><Icon aria-hidden="true"/>{label}</>,'cs-category')),'three')}{section('Upcoming releases',grid(items.filter(x=>x.category==='Coming soon')),'strip')}{section('Top sellers',grid((feeds.top_sellers?.items||[]).filter(p=>p.type===0)),'five')}{section('Explore Steam',browseLabels.map((label,i)=>{const Icon=browseIcons[i];return control(label,()=>pick(label),<><Icon/>{label}</>,'cs-category cs-browse-tile')}),'four')}</>}
 </div>{!!installId&&installId===product&&<InstallDialog key={product} id={product} title={storeText(d?.name??'this game')} art={d?.header_image} requirements={d?.pc_requirements?.minimum?new DOMParser().parseFromString(d.pc_requirements.minimum,'text/html').body.textContent??undefined:undefined} close={closeInstall} downloads={showDownloads} acquired={()=>{void ownedProduct(product).then(owned=>setOwnership({id:product,owned})).catch(()=>{})}}/>}{gift&&<GiftMenu id={product} title={d?.name} art={d?.header_image} offers={giftOffers} anchor={giftOrigin.current} info={()=>{closeGift();web('app/'+product+'/')}} close={closeGift} checkout={()=>web('checkout')}/>} {media&&<MediaViewer items={gallery} index={Number(media)-1} select={n=>setMedia(String(n+1))} close={closeMedia}/>}</Focusable>;
}




