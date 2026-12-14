import type {AchievementResult} from './achievements';

export type Grade='Bronze'|'Silver'|'Gold';
export function gradeFor(percent?:number):Grade|undefined {
 if(percent===undefined||!Number.isFinite(percent)||percent<0||percent>100)return;
 return percent>=50?'Bronze':percent>=20?'Silver':'Gold';
}
export function trophyXP(Platinum:number,Gold:number,Silver:number,Bronze:number){return Platinum*300+Gold*90+Silver*30+Bronze*15;}
export function levelFor(xp:number){
 const bands=[60,90,450,900,1350,1800,2250,2700,3150,3600];
 const ranks=['Bronze I','Bronze II','Bronze III','Silver I','Silver II','Silver III','Gold I','Gold II','Gold III','Gold III'];
 let level=1,progress=xp;
 for(let i=0;i<bands.length;i++){
  const end=Math.min(999,(i+1)*100),cost=bands[i],steps=end-level;
  if(progress<steps*cost)return {level:level+Math.floor(progress/cost),progress:progress%cost,next:cost,rank:ranks[i]};
  progress-=steps*cost;level=end;
 }
 return {level:999,progress:0,next:0,rank:'Platinum'};
}
export type TrophyGame={account:string;id:number;name:string;at:number;result:AchievementResult;earned:Record<string,Grade|null>;platinum:boolean;verifiedRarity?:boolean;platinumUnlock?:number};
function platinumTime(result:AchievementResult):number|undefined{
 const {done,total}=result;
 if(!Number.isSafeInteger(total)||!Number.isSafeInteger(done)||!total||done===undefined||done>total||done*100<85*total)return;
 const times=result.achievements.filter(a=>a.done).map(a=>a.unlocked).sort((a,b)=>a-b);
 return times[Math.ceil(total*85/100)-1]??0;
}
function upgradePlatinum(game:TrophyGame):TrophyGame{
 if(game.platinum)return game;
 const time=platinumTime(game.result);
 return time===undefined?game:{...game,platinum:true,platinumUnlock:time,result:{...game.result,platinum:true}};
}
export function mergeGame(account:string,id:number,name:string,result:AchievementResult,old?:TrophyGame):TrophyGame{
 const earned=Object.assign(Object.create(null),old?.verifiedRarity?old.earned:undefined);
 for(const a of result.achievements)if(a.done)earned[a.id]??=gradeFor(a.rarity)??null;
 const time=old?.platinum?old.platinumUnlock:platinumTime(result);
 const platinum=!!old?.platinum||time!==undefined;
 return {account,id,name,at:Date.now(),verifiedRarity:true,earned,platinum,platinumUnlock:time,result:{...result,platinum,achievements:result.achievements.map(a=>({...a,grade:earned[a.id]??gradeFor(a.rarity)}))}};
}
export function totals(games:TrophyGame[]){
 let Platinum=0,Gold=0,Silver=0,Bronze=0,ungraded=0;
 for(const g of games){if(g.platinum)Platinum++;for(const grade of Object.values(g.earned)){
  if(grade==='Gold')Gold++;else if(grade==='Silver')Silver++;else if(grade==='Bronze')Bronze++;else ungraded++;
 }}
 return {Platinum,Gold,Silver,Bronze,ungraded,total:Platinum+Gold+Silver+Bronze+ungraded,xp:trophyXP(Platinum,Gold,Silver,Bronze)};
}
export function accountOf(host:any){const id=host?.App?.m_CurrentUser?.strSteamID;return typeof id==='string'&&/^7656119\d{10}$/.test(id)?id:'';}
let opening:Promise<IDBDatabase>|undefined;
function database(){
 if(!opening)opening=new Promise<IDBDatabase>((resolve,reject)=>{
  const r=indexedDB.open('gamehub-trophies',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('games',{keyPath:['account','id']}).createIndex('account','account');
  r.onerror=()=>reject(r.error);r.onsuccess=()=>resolve(r.result);
 }).catch(error=>{opening=undefined;throw error;});
 return opening;
}
export async function savedGames(account:string):Promise<TrophyGame[]>{
 if(!account)return [];
 const db=await database();
 return new Promise((resolve,reject)=>{const r=db.transaction('games').objectStore('games').index('account').getAll(account);r.onsuccess=()=>resolve(r.result.map(upgradePlatinum));r.onerror=()=>reject(r.error);});
}
export async function gameRecord(account:string,id:number,update?:(old?:TrophyGame)=>TrophyGame):Promise<TrophyGame|undefined>{
 const db=await database();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('games',update?'readwrite':'readonly'),store=tx.objectStore('games'),r=store.get([account,id]);let game:TrophyGame|undefined;
  r.onsuccess=()=>{game=r.result&&upgradePlatinum(r.result);if(update){game=update(game);store.put(game);}};
  tx.oncomplete=()=>resolve(game);tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
 });
}
export function pins(account:string,id:number):string[]{
 try{const list=JSON.parse(localStorage.getItem('gamehub-pins:'+account+':'+id)||'[]');return Array.isArray(list)?list.filter(v=>typeof v==='string').slice(0,5):[];}catch{return [];}
}
export function setPin(account:string,id:number,key:string,enable:boolean){
 if(!account)return false;
 const list=pins(account,id).filter(v=>v!==key);
 if(enable&&list.length>=5)return false;
 if(enable)list.push(key);
 try{localStorage.setItem('gamehub-pins:'+account+':'+id,JSON.stringify(list));return true;}catch{return false;}
}
