import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {storeArtwork} from '../store-content';

type Size={width:number;height:number};
type Picture=Size&{url:string};
type Entry={image:HTMLImageElement;ready:Promise<Picture|undefined>;expires:number};
const decoded=new Map<string,Entry>();

// A 3840 x 1240 banner contributes only 2204 x 1240 pixels to a 16:9 display.
// Rank the actual visible resolution, then favor less cropping at equal detail.
export function heroScore(image:Size,screen:Size){
 const {width:w,height:h}=image,aspect=w/h;
 if(w<1200||h<600||aspect<1.3||aspect>3.6)return 0;
 const coverage=Math.min(w/screen.width,h/screen.height);
 const retained=Math.min(aspect*screen.height/screen.width,screen.width/screen.height/aspect);
 return Math.min(1.25,coverage)*(0.9+0.1*retained);
}

function load(url:string){
 const prior=decoded.get(url);
 if(prior&&prior.expires>Date.now()){
  decoded.delete(url);decoded.set(url,prior);
  return prior.ready;
 }
 const image=new Image();
 image.decoding='async';
 image.src=url;
 const timeout=setTimeout(()=>image.removeAttribute('src'),6500);
 const ready=image.decode().then(()=>({url,width:image.naturalWidth,height:image.naturalHeight})).catch(()=>{
  if(decoded.get(url)?.image===image)decoded.delete(url);
  return undefined;
 }).finally(()=>clearTimeout(timeout));
 // Keep only a few recently decoded wallpapers. Never reuse the tile cache.
 decoded.set(url,{image,ready,expires:Date.now()+10*60000});
 while(decoded.size>3)decoded.delete(decoded.keys().next().value!);
 return ready;
}

function catalogHero(id:number,assets:any){
 const file=assets?.library_hero_2x||assets?.library_hero;
 const format=assets?.asset_url_format;
 if(typeof file!=='string'||!format?.startsWith('steam/apps/'+id+'/'))return;
 return 'https://shared.steamstatic.com/store_item_assets/'+format.replace('${FILENAME}',file);
}

function customHero(id:number){
 try{
  const store=(window as any).appStore,app=store?.GetAppOverviewByAppID?.(id);
  const urls=app&&store.GetCustomHeroImageURLs?.(app);
  return (Array.isArray(urls)?urls:[urls]).find(u=>typeof u==='string'&&/^(https:\/\/|\/assets\/)/.test(u)) as string|undefined;
 }catch{return undefined}
}

let warmId=0;
export async function warmHero(id:number,assets:any){
 warmId=id;
 const art=await storeArtwork(id);
 const url=art.hero2x||catalogHero(id,assets)||art.hero;
 if(warmId===id&&url)void load(url);
}

type Props={id:number;assets?:any;raw?:string;home?:boolean;motion?:boolean};
export function StoreHero({id,assets,raw,home=false,motion=true}:Props){
 const root=useRef<HTMLDivElement>(null);
 const [screen,resize]=useState<Size>();
 const shown=useRef<{id:number;picture:Picture}|undefined>(undefined);
 const catalog=catalogHero(id,assets);
 useLayoutEffect(()=>{
  const el=root.current!,win=el.ownerDocument.defaultView!;
  const measure=()=>{
   const r=el.getBoundingClientRect(),dpi=win.devicePixelRatio||1;
   if(r.width&&r.height)resize({width:r.width*dpi,height:r.height*dpi});
  };
  measure();
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(measure):undefined;
  observer?.observe(el);win.addEventListener('resize',measure);
  return()=>{observer?.disconnect();win.removeEventListener('resize',measure)};
 },[]);
 useEffect(()=>{
  if(!screen)return;
  const el=root.current!,win=el.ownerDocument.defaultView!;
  let live=true;
  // An old game may participate in a short blend, but must never remain
  // as the wallpaper for a slow or missing replacement.
  if(shown.current&&shown.current.id!==id){
   const old=el.lastElementChild;
   shown.current=undefined;
   if(old&&motion&&old.animate&&!win.matchMedia('(prefers-reduced-motion: reduce)').matches){
    old.animate([{opacity:1},{opacity:0}],{duration:360,fill:'forwards'}).onfinish=()=>old.remove();
   }else old?.remove();
  }
  const tried=new Set<string>();
  const show=async(picture:Picture)=>{
   const img=el.ownerDocument.createElement('img');
   img.className=home?'gh-store-hero':'cs-bg';img.alt='';img.decoding='async';img.src=picture.url;
   try{await img.decode()}catch{return}
   if(!live)return;
   const previous=shown.current;
   if(previous?.id===id&&heroScore(previous.picture,screen)>=heroScore(picture,screen))return;
   shown.current={id,picture};
   const ratio=picture.width/picture.height;
   // The Hogwarts panorama has its player on the far left. Tie this crop
   // to the art revision so it cannot affect replacement or custom art.
   img.style.objectPosition=picture.url.includes('/471c718aa6d4e2111ae24d7a7427a7485c076f38/')?'35% 50%':
    ratio>2.45?'58% 50%':'50% 40%';
   const old=el.lastElementChild;
   if(old)el.replaceChildren(old);
   el.append(img);
   if(motion&&!win.matchMedia('(prefers-reduced-motion: reduce)').matches&&img.animate){
    const fade=img.animate([{opacity:0},{opacity:1}],{duration:360,easing:'ease-out'});
    fade.onfinish=()=>old?.remove();
   }else old?.remove();
  };
  const choose=async(urls:(string|undefined)[])=>{
   let best:Picture|undefined;
   for(const url of urls){
    if(!live)return;
    if(!url||tried.has(url))continue;
    tried.add(url);
    const next=await load(url);
    if(!next||!live)continue;
    const score=heroScore(next,screen);
    if(score>(best?heroScore(best,screen):0))best=next;
    if(score>=1||next.width>=2560&&next.height>=1200)break;
   }
   if(best&&live)await show(best);
  };
  const base='https://shared.steamstatic.com/store_item_assets/steam/apps/'+id+'/';
  const page=raw?.startsWith('https://')?raw:base+'page_bg_raw.jpg';
  const custom=customHero(id);
  // Do not let a slow appinfo mirror block official Steam artwork.
  const fallback=()=>choose([catalog,page,custom,base+'library_hero.jpg']);
  const timer=setTimeout(fallback,750);
  void storeArtwork(id).then(async art=>{
   clearTimeout(timer);
   if(!live)return;
   const urls=[art.hero2x,custom,page,catalog,art.hero];
   if(!art.hero)urls.push(base+'library_hero.jpg');
   await choose(urls);
  });
  return()=>{live=false;clearTimeout(timer)};
 },[id,screen,raw,catalog,home,motion]);
 return <div ref={root} style={{position:'absolute',inset:0}}/>;
}
