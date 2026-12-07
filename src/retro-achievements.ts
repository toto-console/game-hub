import type {AchievementResult} from './achievements';
import {accountOf} from './trophy-ledger';

type RPC=(method:string,...args:any[])=>Promise<any>;
function rpc(host:any,plugin:string):RPC{
 return (method,...args)=>host.DeckyBackend.call('loader/call_plugin_method',plugin,method,...args);
}
export const nativeRetro=(host:any)=>rpc(host,'Game Base Social');
type Provider={username:string;query:(operation:'collection'|'game',id:number,refresh:boolean)=>Promise<any>};
export async function retroProvider(host:any,account:string):Promise<Provider|undefined>{
 if(!account||!host.DeckyBackend?.call)return;
 const native=nativeRetro(host);
 const name=await native('retro_query',account,'identity',0);
 if(typeof name==='string'&&name)return {username:name,query:(op,id)=>native('retro_query',account,op,id)};
 if(!host.DeckyPluginLoader?.plugins?.some((p:any)=>p.name==='Achievement Companion'))return;
 const companion=rpc(host,'Achievement Companion');
 const config=(await companion('get_provider_configs'))?.retroAchievements;
 if(!config?.hasApiKey||!config.username)return;
 return {username:config.username,query:(operation,id,refresh)=>companion('request_retroachievements_json',{
  path:operation==='game'?'API_GetGameInfoAndUserProgress.php':'API_GetUserCompletionProgress.php',
  query:operation==='game'?{g:id,a:1}:{u:config.username,c:500,o:id},
  refreshIntent:refresh?'explicit':undefined
 })};
}
export const retroLinkKey=(account:string,id:number)=>'gamehub-retro-game:'+account+':'+id;
const normalize=(name:string)=>name.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const catalogs=new Map<string,{at:number;data:Promise<any[]>}>();
export function clearRetroCatalog(){catalogs.clear();}
function catalog(provider:Provider,account:string){
 const key=account+':'+provider.username,old=catalogs.get(key);
 if(old&&Date.now()-old.at<300000)return old.data;
 const data=(async()=>{
  const entries:any[]=[];
  for(let offset=0;;){
   const page=await provider.query('collection',offset,false);
   if(!Array.isArray(page?.Results)||!Number.isSafeInteger(page.Total)||page.Total<0)throw Error('Incomplete RetroAchievements library');
   entries.push(...page.Results);
   offset+=page.Results.length;
   if(offset>=page.Total)return entries;
   if(!page.Results.length)throw Error('Incomplete RetroAchievements library');
  }
 })();
 catalogs.set(key,{at:Date.now(),data});
 void data.catch(()=>{if(catalogs.get(key)?.data===data)catalogs.delete(key);});
 return data;
}
export function parseRetroGame(raw:any,game:number,username:string):AchievementResult{
 if(Number(raw?.ID)!==game||!raw.Achievements||typeof raw.Achievements!=='object')throw Error('RetroAchievements game unavailable');
 const players=Number(raw.NumDistinctPlayers);
 const achievements=Object.values(raw.Achievements).map((row:any)=>{
  if(!row||!Number.isSafeInteger(Number(row.ID))||Number(row.ID)<=0||typeof row.Title!=='string')throw Error('Invalid achievement');
  const date=row.DateEarned||row.DateEarnedHardcore;
  const iso=typeof date==='string'?date.replace(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)$/,'$1T$2Z'):'';
  const seconds=Date.parse(iso)/1000;
  const awarded=row.NumAwarded==null?NaN:Number(row.NumAwarded);
  return {id:'ra:'+row.ID,name:row.Title,description:String(row.Description??''),done:!!date,
   unlocked:Number.isFinite(seconds)?seconds:0,rarity:players>0&&awarded>=0&&awarded<=players?100*awarded/players:undefined,
   image:/^\d+$/.test(String(row.BadgeName))?'https://media.retroachievements.org/Badge/'+row.BadgeName+(date?'':'_lock')+'.png':undefined};
 });
 if(raw.NumAchievements!=null&&Number(raw.NumAchievements)!==achievements.length)throw Error('Incomplete achievement set');
 return {retro:{game,username},achievementState:achievements.length?'ready':'empty',achievements,total:achievements.length,done:achievements.filter(a=>a.done).length};
}
export async function readRetro(host:any,id:number,refresh:boolean,previous?:{at:number;result:AchievementResult}):Promise<AchievementResult>{
 const none=(achievementState:'unavailable'|'unsupported'):AchievementResult=>({achievementState,achievements:[]});
 const account=accountOf(host);
 try{
  const provider=await retroProvider(host,account);
  if(!provider)return none('unsupported');
  const linked=Number(host.localStorage?.getItem(retroLinkKey(account,id)));
  let game=Number.isSafeInteger(linked)&&linked>0?linked:0;
  if(!game){
   const title=host.appStore?.GetAppOverviewByAppID?.(id)?.display_name;
   if(!title)return none('unsupported');
   const matches=(await catalog(provider,account)).filter(row=>typeof row.Title==='string'&&normalize(row.Title)===normalize(title));
   const ids=new Set(matches.map(row=>Number(row.GameID)));
   if(ids.size!==1)return none('unsupported');
   game=[...ids][0];
  }
  const old=previous?.result.retro;
  const same=old?.game===game&&old.username===provider.username;
  if(same&&!refresh&&Date.now()-previous!.at<60000)return previous!.result;
  try{return parseRetroGame(await provider.query('game',game,refresh),game,provider.username);}
  catch{return same?{...previous!.result,offline:true}:none('unavailable');}
 }catch{return none('unavailable');}
}
