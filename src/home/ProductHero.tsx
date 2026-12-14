import {SteamWordmark} from './SteamWordmark';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {MdCalendarToday,MdShoppingCart,MdStorage,MdVideogameAsset,MdCast,MdCloud} from 'react-icons/md';
import {usePlayers,openFriendsWhoPlay} from './FriendsWhoPlay';
import {StoreAction} from './StoreAction';
import {region} from './store-account';
import {storeText} from './store-text';

// Some transparent Steam library logos have large margins baked into the PNG.
function ProductLogo({url,name}:{url?:string;name:string}){
 const [trimmed,setTrimmed]=useState(''),[failed,setFailed]=useState(false);
 useEffect(()=>{
  if(!url)return;
  let live=true;
  const image=new Image();image.crossOrigin='anonymous';
  image.onload=()=>{
   if(!live)return;
   try{
    const canvas=document.createElement('canvas'),scale=Math.min(1,1024/image.naturalWidth,512/image.naturalHeight);
    canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
    const ctx=canvas.getContext('2d');if(!ctx)return;
    const w=canvas.width,h=canvas.height;ctx.drawImage(image,0,0,w,h);
    const pixels=ctx.getImageData(0,0,w,h).data;let left=w,top=h,right=-1,bottom=-1;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(pixels[(y*w+x)*4+3]>12){
     left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    if(right<left||bottom<top||left+top+w-right+h-bottom<8)return;
    const crop=document.createElement('canvas');crop.width=right-left+1;crop.height=bottom-top+1;
    crop.getContext('2d')?.drawImage(canvas,left,top,crop.width,crop.height,0,0,crop.width,crop.height);
    setTrimmed(crop.toDataURL());
   }catch{/* Steam's original artwork remains usable if pixel access is restricted. */}finally{setTrimmed(old=>old||url)}
  };image.onerror=()=>{if(live)setTrimmed(url)};image.src=url;return()=>{live=false;image.onload=null;image.onerror=null};
 },[url]);
 return <div className="cs-product-logo">{url&&!failed?(trimmed?<img src={trimmed} alt={name} onError={()=>setFailed(true)}/>:null):<h1>{name}</h1>}</div>;
}

function ProductFacts({data:d}:{data:any}){
 const categories:string[]=(d.categories??[]).map((c:any)=>String(c.description));
 const minimum=new DOMParser().parseFromString(d.pc_requirements?.minimum||'','text/html').body.textContent||'';
 const storage=minimum.match(/(?:storage|hard (?:drive|disk)(?: space)?)\s*:\s*([\d,.]+\s*(?:GB|MB|TB))/i)?.[1];
 const controller=categories.find(c=>/^(full|partial) controller support$/i.test(c));
 const remote=categories.filter(c=>/^Remote Play (on|Together)/i.test(c));
 let country='';try{country=String(region().COUNTRY).toUpperCase();}catch{}
 const agency=({US:'esrb',CA:'esrb',DE:'usk',GB:'pegi',FR:'pegi',IT:'pegi',ES:'pegi',JP:'cero',AU:'oflc',BR:'dejus'} as Record<string,string>)[country];
 const rating=agency&&d.ratings?.[agency]?.rating;
 const rows=[
  [MdCalendarToday,d.release_date?.date],
  [MdShoppingCart,categories.includes('In-App Purchases')?'In-game purchases':null],
  [MdStorage,storage&&storage+' minimum storage'],
  [MdVideogameAsset,controller],
  [MdCast,remote.join(' · ')],
  [MdCloud,categories.includes('Steam Cloud')?'Steam Cloud':null]
 ] as const;
 return <aside className="cs-product-facts" aria-label="Game information">
 {d.publishers?.length>0&&<strong>{d.publishers.map(storeText).join(', ')}</strong>}
 {rows.map(([Icon,label],i)=>label?<div className="cs-fact" key={i}><Icon aria-hidden="true"/><span>{label}</span></div>:null)}
 {rating!=null&&rating!==''&&<footer>{agency==='esrb'&&/^(ec|e|e10|t|m|ao|rp)$/i.test(String(rating))&&<img src={'https://store.fastly.steamstatic.com/public/shared/images/game_ratings/ESRB/'+String(rating).toLowerCase()+'.png'} alt="" onError={e=>{e.currentTarget.hidden=true}}/>}<b>{agency.toUpperCase()} {String(rating).toUpperCase()}</b></footer>}
 </aside>;
}
export function ProductHero({id,data,logo,offer,cosmetic,children}:{id:number;data:any;logo?:string;offer:any;cosmetic:boolean;children:ReactNode}){
 const anchor=useRef<HTMLDivElement>(null);
 const {players,count}=usePlayers(id,true);
 const reviews=offer?.reviews?.summary_filtered;
 const edition=String(offer?.best_purchase_option?.purchase_option_name??data.name??'').match(/(?:[\w-]+\s+){1,2}Edition\b/i)?.[0];
 return <article className="cs-product-hero">
 <div className="cs-product-identity">
 <div className="cs-badges">
  <b><SteamWordmark/></b>
  {cosmetic&&<span title="Cosmetic theme badge">STEAM PRO ENHANCED</span>}{edition&&<span>{edition}</span>}
 </div>
 <ProductLogo key={logo||id} url={logo} name={storeText(data.name??'')}/>
 <div ref={anchor} className="cs-product-social"><span>{reviews?.review_count>0&&Number.isFinite(reviews.percent_positive)?reviews.percent_positive+'% positive · '+Number(reviews.review_count).toLocaleString()+' reviews':reviews?.review_count===0?'Unrated':'Steam reviews unavailable'}</span>
 <StoreAction className="cs-control cs-friends-strip" noFocusRing focusClassName="cs-focus" onActivate={()=>openFriendsWhoPlay({appid:id,display_name:storeText(data.name)},anchor.current?.querySelector('.cs-friends-strip')??null,undefined,false)}>
 {players.filter(f=>f.avatar).slice(0,3).map(f=><img key={f.id} src={f.avatar} alt=""/>)}Friends who play: {count??'—'}</StoreAction></div>
 </div><ProductFacts data={data}/><div className="cs-actions">{children}</div></article>;
}
