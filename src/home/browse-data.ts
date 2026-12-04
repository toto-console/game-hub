import {boundedJSON,featuredCategories,loadStore} from '../store-content';
import {catalogItems,discoveryItems,region,wishlistIds} from './store-account';
import {browseSearch,pageSize} from './store-search';

export type BrowseView={label:string;query?:Record<string,string>;ids?:number[];article?:string;offer?:{id:number;bundle:boolean}};
export type BrowseEntry={label:string;detail?:string;image?:string;appid?:number;view?:BrowseView;path?:string;offer?:{id:number;bundle:boolean};preference?:boolean};
export type BrowseResult={entries:BrowseEntry[];more?:boolean;empty?:string};
const filters:Record<string,Record<string,string>>={
 'All games':{category1:'998'},'Steam Charts':{filter:'topsellers',category1:'998'},
 'Upcoming releases':{filter:'comingsoon',category1:'998'},'Discounts & Events':{specials:'1',category1:'998'},
 'Early Access':{tags:'493'},Demos:{category1:'10'},DLC:{category1:'21'},Software:{category1:'994'},
 Soundtracks:{category1:'990'},'Steam Deck':{category1:'993',term:'Steam Deck'},'Great on Deck':{deck_compatibility:'3'},
 'Controller-friendly':{category2:'28'},Hardware:{category1:'993'},VR:{vrsupport:'401'},
 'Co-op':{category2:'9'},Multiplayer:{category2:'1'},Accessibility:{category2:'66'}
};
export const browseLabels=['All games','Steam Charts','Upcoming releases','Discounts & Events','Discovery Queue','Personalized Calendar','Genres and tags','Publishers and franchises','Early Access','Demos','DLC','Software','Soundtracks','Steam Deck','Great on Deck','Controller-friendly','Hardware','VR','Co-op','Multiplayer','Accessibility','Steam Curators','News & Updates','Gift Cards','Store preferences','Subscriptions'];
function products(rows:any[]):BrowseEntry[]{
 return rows.filter(p=>p.id>0&&p.name&&p.visible!==false).map(p=>({label:p.name,appid:p.id,detail:p.best_purchase_option?.formatted_final_price}));
}
const prefKey='gamehub.browse.hideOwned';
export function hideOwned(){try{return localStorage.getItem(prefKey)==='true';}catch{return false;}}
export function setHideOwned(value:boolean){localStorage.setItem(prefKey,String(value));}
export async function browsePage(view:BrowseView,page:number):Promise<BrowseResult>{
 const label=view.label;
 if(view.offer){
  const {id,bundle}=view.offer;
  const [item]=await catalogItems([bundle?{bundleid:id}:{packageid:id}]);
  if(!item||item.success!==1)throw Error('Offer unavailable');
  const price=item.best_purchase_option?.formatted_final_price;
  const entries:BrowseEntry[]=price?[{label:'Add to cart',detail:price,offer:view.offer}]:[];
  const ids=(item.included_appids??[]).map((appid:number)=>({appid}));
  return {entries:[...entries,...products(await catalogItems(ids))],empty:'This offer is unavailable in your region.'};
 }
 if(view.ids)return {entries:products(await catalogItems(view.ids.map(appid=>({appid}))))};
 const query=view.query||filters[label];
 if(query){
  const result=await browseSearch(query,page*pageSize);
  let entries:BrowseEntry[]=result.entries;
  if(hideOwned())entries=entries.filter(item=>!item.appid||!(window as any).appStore?.GetAppOverviewByAppID?.(item.appid)?.subscribed_to);
  if(label==='Discounts & Events'&&!page){
   const feeds=await featuredCategories().catch(()=>({}));
   const events:BrowseEntry[]=[];
   const seen=new Set<string>();
   for(const feed of Object.values(feeds) as any[]){
    if(feed?.id!=='cat_spotlight')continue;
    for(const promo of feed.items??[]){
     if(typeof promo.url!=='string'||seen.has(promo.url))continue;
     seen.add(promo.url);
     const match=promo.url.match(/^https:\/\/store\.steampowered\.com\/(app|sale)\/([\w-]+)\/?(?:\?|$)/);
     if(match?.[1]==='app'&&Number(match[2]))events.push({label:promo.name,detail:'Steam spotlight',appid:Number(match[2]),image:promo.header_image});
     else if(match?.[1]==='sale')events.push({label:promo.name,detail:'Steam event',path:'sale/'+match[2]+'/'});
    }
   }
   entries=[...events,...entries];
  }
  return {...result,entries};
 }
 if(label==='Discovery Queue')return {entries:products(await discoveryItems()),empty:'Steam has no recommendations in your current queue.'};
 if(label==='Personalized Calendar'){
  const ids=await wishlistIds();
  const rows=(await catalogItems(ids.map(appid=>({appid})))).filter(p=>p.visible!==false&&p.release?.is_coming_soon);
  rows.sort((a,b)=>(a.release.steam_release_date||Infinity)-(b.release.steam_release_date||Infinity));
  return {entries:rows.map(p=>({appid:p.id,label:p.name,detail:p.release.steam_release_date?new Date(p.release.steam_release_date*1000).toLocaleDateString(): 'Date to be announced'})),empty:'Your wishlist has no upcoming releases.'};
 }
 if(label==='Genres and tags'){
  const data=await boundedJSON('https://store.steampowered.com/tagdata/populartags/'+encodeURIComponent(region().LANGUAGE));
  return {entries:data.filter((t:any)=>t.tagid&&t.name).map((t:any)=>({label:t.name,view:{label:t.name,query:{tags:String(t.tagid)}}}))};
 }
 if(label==='Publishers and franchises'){
  const games=await loadStore();
  const info=await catalogItems(games.map(g=>({appid:g.id})),false,true);
  const entries=new Map<string,BrowseEntry>();
  for(const game of info)for(const type of ['publishers','franchises']){
   for(const creator of game.basic_info?.[type]??[]){
    if(!creator.name)continue;
    const kind=type==='publishers'?'publisher':'franchise';
    entries.set(kind+creator.name,{label:creator.name,detail:kind,view:{label:creator.name,query:{[kind]:creator.name}}});
   }
  }
  return {entries:[...entries.values()]};
 }
 if(label==='Steam Curators'){
  const data=await boundedJSON('https://store.steampowered.com/curators/ajaxgetcurators/?start='+page*10+'&count=10');
  const script=new DOMParser().parseFromString(data.results_html,'text/html');
  const raw=Array.from(script.scripts).map(s=>s.textContent??'').join('\n').match(/var g_rgTopCurators\s*=\s*(\[[^\n]*\]);/);
  if(!raw)throw Error('Curator directory unavailable');
  const entries=JSON.parse(raw[1]).map((c:any)=>({label:c.name,detail:c.total_followers.toLocaleString()+' followers',view:{label:c.name,ids:(c.m_rgAppRecommendations??[]).map((r:any)=>Number(r.appid)).filter(Number.isSafeInteger)}}));
  return {entries,more:(page+1)*10<data.total_count};
 }
 if(label==='News & Updates'){
  const items=(await loadStore()).filter(g=>g.category==='Featured').slice(0,6);
  const responses=await Promise.allSettled(items.map(async game=>{
   const data=await boundedJSON('https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?count=3&feeds=steam_community_announcements&appid='+game.id);
   return (data.appnews?.newsitems??[]).map((n:any)=>({date:n.date,label:n.title,detail:game.name,view:{label:n.title,article:new DOMParser().parseFromString(n.contents,'text/html').body.textContent||n.title}}));
  }));
  if(responses.length&&responses.every(r=>r.status==='rejected'))throw Error('News unavailable');
  return {entries:responses.flatMap(r=>r.status==='fulfilled'?r.value:[]).sort((a,b)=>b.date-a.date)};
 }
 if(label==='Gift Cards')return {entries:[{label:'Send a digital gift card',detail:'Choose an amount and a Steam friend',path:'digitalgiftcards/selectgiftcard/'}]};
 if(label==='Store preferences')return {entries:[{label:'Hide owned games in Browse',detail:hideOwned()?'On':'Off',preference:true},{label:'Edit Steam Store preferences',detail:'Content preferences, languages and excluded tags',path:'account/preferences/'}]};
 if(label==='Subscriptions')return {entries:[...products(await catalogItems([{appid:1289670}])),{label:'Manage subscriptions',detail:'Review recurring payments on your Steam account',path:'account/subscriptions/'}]};
 throw Error('Unknown Browse section');
}
