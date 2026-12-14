import {steamExport} from '../runtime-compat';
import {storeText} from './store-text';
import {findModuleExport} from '@decky/ui';
type Service=Record<string,(transport:unknown,request:object)=>Promise<any>>;
const scopes=new Map<string,Service>();
function find(key:string, match:(value:any)=>boolean):any{
 if(scopes.has(key))return scopes.get(key);
 const value=steamExport(match,findModuleExport);
 if(!value)throw Error('Steam '+key+' service unavailable');
 scopes.set(key,value as Service);return value;
}
export function region(){return find('locale',v=>v?.COUNTRY&&v?.LANGUAGE&&v?.STORE_BASE_URL)}
export function publicDetailsURL(id:number){
 const url=new URL('https://store.steampowered.com/api/appdetails');
 url.searchParams.set('appids',String(id));
 try{
  const locale=region();
  url.searchParams.set('cc',locale.COUNTRY);
  url.searchParams.set('l',locale.LANGUAGE);
 }catch{/* Steam supplies its own locale when the client service is unavailable. */}
 return url.href;
}
async function call(group:string,method:string,request:object){
 const pair=group==='PlayerTrophies'?['GetOwnedGames','GetAchievementsProgress']:group==='FreeLicense'?['AddFreeLicense']:group==='FriendsGameplay'?['GetFriendsGameplayInfo']:group==='GiftOwnership'?['GetFriendOwnershipForGifting']:group==='Interest'?['GetUserGameInterestState']:group==='Loyalty'?['QueryRewardItems','RedeemPoints']:group==='Query'?['MoreLikeThis','Query']:group==='Discovery'?['GetDiscoveryQueue','GetRecommendedTagsForUser']:group==='Wishlist'?['GetWishlist','AddToWishlist']:group==='Cart'?['GetCart','AddItemsToCart']:['GetItems','GetStoreCategories'];
 const service=find(group,v=>pair.every(k=>typeof v?.[k]==='function'));
 const transport=(window as any).searchstore.m_cm.GetServiceTransport();
 const response=await service[method](transport,request);
 if(response.GetEResult()!==1)throw Error('Steam declined '+method+' ('+response.GetEResult()+')');
 return response.Body().toObject();
}
export async function sharedAchievementProgress(steamid:string,signal:AbortSignal){
 const library=await call('PlayerTrophies','GetOwnedGames',{steamid,include_played_free_games:true});
 if(!Array.isArray(library.games))throw Error('Steam library unavailable');
 const ids=library.games.map((g:{appid:number})=>g.appid);
 const progress:{appid:number;unlocked:number;total:number}[]=[];
 for(let i=0;i<ids.length;i+=50){
  signal.throwIfAborted();
  const result=await call('PlayerTrophies','GetAchievementsProgress',{steamid,appids:ids.slice(i,i+50)});
  if(!Array.isArray(result.achievement_progress))throw Error('Achievement progress unavailable');
  progress.push(...result.achievement_progress);
 }
 if(ids.length&&!progress.length)throw Error('Achievement progress not shared');
 return progress;
}
export async function wishlistIds():Promise<number[]>{
 const steamid=(window as any).App.m_CurrentUser.strSteamID;
 const r=await call('Wishlist','GetWishlist',{steamid});
 return (r.items||[]).map((x:any)=>x.appid);
}
export async function setWish(appid:number,wanted:boolean){
 await call('Wishlist',wanted?'AddToWishlist':'RemoveFromWishlist',{appid});
 const ids=await wishlistIds();
 if(ids.includes(appid)!==wanted)throw Error('Steam wishlist has not synchronized');
}
export const readCart=async()=>(await call('Cart','GetCart',{user_country:region().COUNTRY})).cart.line_items||[];
export const addPackage=(packageid:number)=>call('Cart','AddItemsToCart',{items:[{packageid}],user_country:region().COUNTRY});
export const addBundle=(bundleid:number)=>call('Cart','AddItemsToCart',{items:[{bundleid}],user_country:region().COUNTRY});
export const removeLine=(line_item_id:string)=>call('Cart','RemoveItemFromCart',{line_item_id,user_country:region().COUNTRY});
export async function catalogItems(ids:object[],reviews=false,basicInfo=false,userFilters=false,tagCount=0){
 const locale=region(),rows:any[]=[];
 for(let start=0;start<ids.length;start+=50){
  const r=await call('Catalog','GetItems',{ids:ids.slice(start,start+50),context:{country_code:locale.COUNTRY,language:locale.LANGUAGE},data_request:{include_assets:true,include_release:true,include_all_purchase_options:true,include_reviews:reviews,include_basic_info:basicInfo,apply_user_filters:userFilters,include_tag_count:tagCount}});
  rows.push(...(r.store_items||[]).map((item:any)=>item.name?{...item,name:storeText(item.name)}:item));
 }
 return rows;
}

export async function discoveryItems(){
 const queue=await call('Discovery','GetDiscoveryQueue',{queue_type:0,country_code:region().COUNTRY,rebuild_queue_if_stale:false});
 return catalogItems((queue.appids||[]).map((appid:number)=>({appid})),false,false,true,30);
}
export function catalogCapsule(item:any){
 const assets=item.assets,file=assets?.header||assets?.main_capsule;
 if(!file||!assets.asset_url_format?.startsWith('steam/'))return;
 return 'https://shared.steamstatic.com/store_item_assets/'+assets.asset_url_format.replace('${FILENAME}',file);
}

export async function similarGames(appid:number){
 const locale=region();
 const result=await call('Query','MoreLikeThis',{query_name:'Game Hub similar games',item_id:{appid},count:16,context:{country_code:locale.COUNTRY,language:locale.LANGUAGE},data_request:{include_assets:true,apply_user_filters:true,include_tag_count:30}});
 return (result.store_items||[]).filter((p:any)=>p.visible&&p.item_type===0&&p.id!==appid);
}

export async function freeShelf(label:string,tags:number[],filters:object={}){
 const locale=region();
 const result=await call('Query','Query',{query_name:label,context:{country_code:locale.COUNTRY,language:locale.LANGUAGE},
  query:{count:12,filters:{type_filters:{include_games:true},price_filters:{only_free_items:true},tagids_must_match:[113,...tags].map(id=>({tagids:[id]})),...filters}},
  data_request:{include_assets:true,include_release:true,apply_user_filters:true}});
 return (result.store_items||[]).filter((p:any)=>p.visible&&p.is_free&&p.type===0);
}

export type PointsReward={
 defid:number;appid:number;point_cost:string;community_item_class:number;internal_description:string;
 community_item_data?:{item_title?:string;item_name?:string;item_description?:string;item_image_large?:string;item_image_small?:string;animated?:boolean;item_movie_webm?:string;item_movie_mp4?:string;item_movie_webm_small?:string;item_movie_mp4_small?:string};
};
export async function pointsCatalog(classes:number[],cursor:string,search:string):Promise<{definitions:PointsReward[];total_count:number;next_cursor?:string}>{
 return call('Loyalty','QueryRewardItems',{community_item_classes:classes,...(search?{search_term:search}:{}),cursor,count:24,language:region().LANGUAGE,time_available:Math.floor(Date.now()/1000)});
}
export async function pointsBalance():Promise<number>{
 const result=await call('Loyalty','GetSummary',{steamid:(window as any).App.m_CurrentUser.strSteamID});
 if(result.summary?.points==null)throw Error('Balance unavailable');
 return Number(result.summary.points);
}
export const redeemReward=(item:PointsReward)=>call('Loyalty','RedeemPoints',{defid:item.defid,expected_points_cost:item.point_cost});

export async function ownedProduct(appid:number){
 const r=await call('Interest','GetUserGameInterestState',{appid});
 return r.owned===true && r.temporarily_owned!==true;
}

export async function requestFreeLicense(appid:number){
 const receipt=await call('FreeLicense','AddFreeLicense',{item_id:{appid}});
 if(receipt.purchase_result_detail)throw Error('Steam declined the free license ('+Number(receipt.purchase_result_detail)+').');
 if(!receipt.appids_added?.includes(appid)&&!await ownedProduct(appid))throw Error('Steam has not confirmed library access for this game.');
}

export type GiftOffer={packageid?:number;bundleid?:number;purchase_option_name?:string;formatted_final_price?:string;formatted_original_price?:string;final_price_in_cents?:number|string;discount_pct?:number;user_can_purchase_as_gift?:boolean;requires_shipping?:boolean;is_commercial_license?:boolean;recurrence_info?:unknown};
export function giftable(p:GiftOffer){
 return p.user_can_purchase_as_gift===true&&!!(p.packageid||p.bundleid)&&Number(p.final_price_in_cents)>0&&!p.requires_shipping&&!p.is_commercial_license&&!p.recurrence_info;
}
export async function prepareGift(appid:number,chosen:GiftOffer,recipient:{id:string;name:string},message:string,account:string){
 const current=()=>(window as any).App?.m_CurrentUser?.strSteamID;
 if(!account||current()!==account||!/^7656119\d{10}$/.test(recipient.id))throw Error('Reopen the gift for the current Steam account.');
 const [game]=await catalogItems([{appid}]);
 const p:GiftOffer|undefined=[game?.best_purchase_option,...(game?.purchase_options??[])].find(o=>o&&o.packageid===chosen.packageid&&o.bundleid===chosen.bundleid&&giftable(o));
 if(!p||p.formatted_final_price!==chosen.formatted_final_price||current()!==account)throw Error('The offer changed. Reopen the game to review the current price.');
 const accountid=Number(BigInt(recipient.id)&BigInt('4294967295'));
 const result=await call('Cart','AddItemsToCart',{user_country:region().COUNTRY,items:[{...(p.packageid?{packageid:p.packageid}:{bundleid:p.bundleid}),flags:{is_gift:true},gift_info:{accountid_giftee:accountid,...(message?{gift_message:{gifteename:recipient.name,message}}:{})}}]});
 const line=result.cart?.line_items?.find((l:any)=>result.line_item_ids?.includes(l.line_item_id)&&l.flags?.is_gift&&Number(l.gift_info?.accountid_giftee)===accountid&&(p.packageid?l.packageid===p.packageid:l.bundleid===p.bundleid));
 if(current()!==account||!line?.is_valid)throw Error('Check your Steam cart. Steam could not confirm this gift for checkout.');
}


export async function giftOwners(offer:GiftOffer):Promise<Set<number>>{
 const item=offer.packageid?{packageid:offer.packageid}:{bundleid:offer.bundleid};
 const response=await call('GiftOwnership','GetFriendOwnershipForGifting',{item_ids:[item]});
 return new Set((response.ownership_info?.[0]?.friend_ownership??[]).filter((f:any)=>f.already_owns===true).map((f:any)=>Number(f.accountid)));
}

export async function friendsGameplay(appid:number){
 return call('FriendsGameplay','GetFriendsGameplayInfo',{appid,include_family_licenses:false});
}
