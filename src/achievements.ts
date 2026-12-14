import {readRetro} from './retro-achievements';
import type {Achievement} from './game-adapter';
import {accountOf,mergeGame,gameRecord} from "./trophy-ledger";
export type AchievementResult={retro?:{game:number;username:string};platinum?:boolean;offline?:boolean;achievements:Achievement[];total?:number;done?:number;achievementState:'ready'|'empty'|'unavailable'|'unsupported'};
export function parseAchievements(response:unknown):AchievementResult{
 const data=typeof response==='string'?JSON.parse(response):response as any;
 if(data?.result!==undefined&&data.result!==1)throw Error('Steam achievement request failed');
 const rows=data?.data?.rgAchievements;
 if(!Array.isArray(rows))throw Error('Steam achievement response unavailable');
 const seen=new Set<string>();
 const achievements:Achievement[]=rows.flatMap((a:any)=>{
  if(!a||typeof a.strID!=='string'||!a.strID||typeof a.bAchieved!=='boolean')throw Error('Incomplete Steam achievement record');
  if(seen.has(a.strID))return [];
  seen.add(a.strID);const done=a.bAchieved===true,hidden=a.bHidden===true&&!done;
  const number=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:undefined;
  const art=typeof a.strImage==='string'&&a.strImage.startsWith('https://')?a.strImage:undefined;
  return [{hidden,secret:hidden?{name:String(a.strName||a.strID),description:String(a.strDescription||''),image:art}:undefined,id:a.strID,name:hidden?'Hidden achievement':a.strName||a.strID,description:hidden?'Keep playing to discover this achievement.':a.strDescription||'',image:!hidden&&typeof a.strImage==='string'&&a.strImage.startsWith('https://')?a.strImage:undefined,done,unlocked:number(a.rtUnlocked)??0,current:number(a.flCurrentProgress),max:number(a.flMaxProgress),rarity:number(a.flAchieved)!==undefined&&a.flAchieved<=100?a.flAchieved:undefined}];
 });
 if(rows.length&&!achievements.length)throw Error('Steam achievement data could not be read');
 return {achievements,total:achievements.length,done:achievements.filter(a=>a.done).length,achievementState:achievements.length?'ready':'empty'};
}
async function fetchAchievements(host:any,id:number,shortcut:boolean):Promise<AchievementResult>{
 if(shortcut)return {achievements:[],achievementState:'unsupported'};
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{
  if(typeof host.SteamClient?.Apps?.GetMyAchievementsForApp!=='function')throw Error('Steam not ready');
  const response=await Promise.race([host.SteamClient.Apps.GetMyAchievementsForApp(String(id)),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Timed out')),5000);})]);
  return parseAchievements(response);
 }catch{return {achievements:[],achievementState:'unavailable'};}finally{clearTimeout(timer);}
}

export function parseGlobalPercentages(rows:any[]){
 const values=new Map<string,number>();
 for(const item of rows){
  if(typeof item?.name!=='string')continue;
  const raw=item.percent;
  const pct=typeof raw==='number'?raw:typeof raw==='string'&&/^\d+(?:\.\d+)?$/.test(raw)?Number(raw):NaN;
  if(Number.isFinite(pct)&&pct>=0&&pct<=100)values.set(item.name,pct);
 }
 return values;
}
const percentages=new Map<number,{expires:number;request:Promise<Map<string,number>>}>();
export async function globalPercentages(id:number){
 const hit=percentages.get(id);if(hit&&Date.now()<hit.expires)return hit.request;
 const request=(async()=>{
  const {boundedJSON}=await import('./store-content');
  const response=await boundedJSON('https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid='+id);
  const rows=response?.achievementpercentages?.achievements;
  if(!Array.isArray(rows))throw Error('Steam global rarity unavailable');
  return parseGlobalPercentages(rows);
 })().catch(()=>{const entry=percentages.get(id);if(entry)entry.expires=Date.now()+60000;return new Map<string,number>();});
 if(percentages.size>=100)percentages.delete(percentages.keys().next().value!);
 percentages.set(id,{expires:Date.now()+86400000,request});return request;
}
const requests=new WeakMap<object,Map<string,Promise<AchievementResult>>>();
export function readGameAchievements(host:any,id:number,shortcut:boolean,refresh=false):Promise<AchievementResult>{
 const account=accountOf(host);
 shortcut=shortcut||host.appStore?.GetAppOverviewByAppID?.(id)?.app_type===1073741824;
 const key=account+':'+id+':'+shortcut;
 let pending=requests.get(host);if(!pending){pending=new Map();requests.set(host,pending);}
 const existing=pending.get(key);if(existing)return existing;
 const task=(async()=>{
  const old=account?await gameRecord(account,id).catch(()=>undefined):undefined;
  if(!shortcut&&!refresh&&old?.verifiedRarity&&Date.now()-old.at<60000)return old.result;
  const result=shortcut?await readRetro(host,id,refresh,old):await fetchAchievements(host,id,false);
  if(accountOf(host)!==account)return {achievementState:'unavailable' as const,achievements:[]};
  if(shortcut&&(result===old?.result||result.offline||!result.retro))return result;
  if(result.achievementState==='unavailable')return old?{...old.result,offline:true}:result;
  if(!shortcut&&result.achievements.length){
   const verified=account?await globalPercentages(id):new Map<string,number>();
   const historical=new Map((old?.verifiedRarity?old.result.achievements:[]).map(a=>[a.id,a.rarity]));
   for(const a of result.achievements)a.rarity=verified.get(a.id)??historical.get(a.id);
  }
  if(accountOf(host)!==account)return {achievementState:'unavailable' as const,achievements:[]};
  const name=host.appStore?.GetAppOverviewByAppID?.(id)?.display_name||old?.name||String(id);
  const merge=(previous=old)=>mergeGame(account,id,name,result,!shortcut||(previous?.result.retro?.game===result.retro?.game&&previous?.result.retro?.username===result.retro?.username)?previous:undefined);
  const game=account?await gameRecord(account,id,merge).catch(()=>undefined):undefined;
  if(game&&typeof host.dispatchEvent==='function')host.dispatchEvent(new CustomEvent('gh-trophy-saved',{detail:id}));
  return (game??merge()).result;
 })().finally(()=>pending.delete(key));
 pending.set(key,task);return task;
}
