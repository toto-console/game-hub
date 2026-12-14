import {TextField} from '@decky/ui';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {readSteamFriends,type Friend} from '../model';
import {focusControl} from '../navigation';
import {StoreAction} from './StoreAction';
import {giftable,giftOwners,prepareGift,type GiftOffer} from './store-account';

export function GiftMenu({id,title,art,offers,anchor,info,close,checkout}:{id:number;title:string;art?:string;offers:GiftOffer[];anchor:HTMLElement|null;info:()=>void;close:()=>void;checkout:()=>void}){
 const [step,setStep]=useState<'menu'|'friends'|'details'|'review'>('menu');
 const [offer,choose]=useState(offers[0]),[friend,pick]=useState<Friend>(),[query,search]=useState(''),[message,write]=useState(''),[error,fail]=useState('');
 const [friends,read]=useState(()=>readSteamFriends(window)),[busy,setBusy]=useState(false);
 const account=useRef((window as any).App?.m_CurrentUser?.strSteamID),lock=useRef(false),mounted=useRef(true),root=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
 useLayoutEffect(()=>{focusControl(root.current?.querySelector<HTMLElement>('[data-first],.cs-control'));},[step]);
 const [owners,setOwners]=useState<Set<number>>();
 useEffect(()=>{let live=true;setOwners(undefined);if(step!=='menu')giftOwners(offer).then(v=>{if(live)setOwners(v)}).catch(()=>{});return()=>{live=false}},[offer,step==='menu']);
 const owns=(f:Friend)=>owners?.has(Number(BigInt(f.id)&BigInt('4294967295')));
 useLayoutEffect(()=>{
  const panel=root.current?.querySelector<HTMLElement>('.cs-gift-panel'),view=anchor?.ownerDocument.defaultView;
  if(step!=='menu'||!panel||!view||!anchor)return;
  const place=()=>{const r=anchor.getBoundingClientRect(),gap=10;panel.style.position='fixed';
   panel.style.left=Math.max(gap,Math.min(r.left,view.innerWidth-panel.offsetWidth-gap))+'px';
   panel.style.top=Math.max(gap,r.bottom+panel.offsetHeight+gap<view.innerHeight?r.bottom+gap:r.top-panel.offsetHeight-gap)+'px'};
  place();view.addEventListener('resize',place);return()=>{view.removeEventListener('resize',place);panel.style.position='';panel.style.left='';panel.style.top=''};
 },[step,anchor]);
 const [limit,setLimit]=useState(30);
 const matches=friends.friends.filter(f=>f.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
 const back=()=>{if(lock.current)return;if(step==='review')setStep('details');else if(step==='details')setStep('friends');else if(step==='friends')setStep('menu');else close();};
 const action=(text:string,fn:()=>void,active=false)=><StoreAction key={text} className={'cs-control '+(active?'active':'')} aria-label={text} focusClassName="cs-focus" onActivate={fn}>{text}</StoreAction>;
 const send=async()=>{if(!friend||lock.current)return;lock.current=true;setBusy(true);fail('');try{await prepareGift(id,offer,friend,message,account.current);if(mounted.current){close();checkout();}}catch(e){if(mounted.current)fail(e instanceof Error?e.message:'Steam could not prepare the gift.');}finally{lock.current=false;if(mounted.current)setBusy(false)}};
 return <div className={'cs-viewer cs-gift '+(step==='menu'?'cs-gift-menu':'')} role="dialog" aria-modal="true" aria-label={step==='menu'?'More options':'Gift a Friend'} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();e.preventDefault();back()}}}
 ref={node=>{root.current=node;if(node)(node as any).onGiftBack=back;}}>
 <div className="cs-gift-panel">{step==='menu'?<>{offers.length>0&&action('Gift a Friend',()=>{read(readSteamFriends(window));setStep('friends')})}{action('Steam product information',info)}{action('Cancel',close)}</>:<>
 {art&&<img className="cs-gift-art" src={art} alt=""/>}<h2>{title}</h2><p>{offer?.purchase_option_name}　{offer?.formatted_final_price}</p>
 {step==='friends'?<><h3>Choose a friend</h3>{offers.length>1&&offers.filter(giftable).map(o=>action([o.purchase_option_name,o.formatted_final_price].filter(Boolean).join(' · '),()=>choose(o),offer===o))}
 <TextField label="Search friends" value={query} onChange={e=>{search(e.target.value);setLimit(30)}}/>
 {matches.slice(0,limit).map(f=><StoreAction key={f.id} className="cs-control cs-gift-person" focusClassName="cs-focus" aria-disabled={owns(f)} onActivate={()=>{pick(f);setStep('details')}}>{f.avatar&&<img src={f.avatar} alt=""/>}<span>{f.name}<small>{owns(f)?'Already owns this edition':f.game||f.state}</small></span></StoreAction>)}
 {matches.length>limit&&action('More friends',()=>setLimit(n=>n+30))}{!matches.length&&<p>{friends.kind==='ready'?'No matching friends.':friends.detail}</p>}{friends.kind!=='ready'&&action('Refresh friends',()=>read(readSteamFriends(window)))}</>:<>
 <h3>{step==='review'?'Review gift':'Gift details'}</h3><div className="cs-gift-person">{friend?.avatar&&<img src={friend.avatar} alt=""/>}{friend?.name}</div>
 {step==='details'?<><TextField label="Personal message (optional)" value={message} onChange={e=>write(e.target.value)}/>{action('Continue',()=>setStep('review'))}{action('Change recipient',()=>setStep('friends'))}</>:<>
 {message&&<p>{message}</p>}<p>Steam checks recipient eligibility and regional pricing at checkout.</p>{action(busy?'Preparing gift…':'Continue to Steam checkout',()=>void send())}</>}</>}
 {error&&<p role="alert">{error}</p>}{action('Back',back)}</>}</div></div>;
}
