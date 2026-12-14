import {pins,accountOf} from './trophy-ledger';
import {readGameAchievements} from './achievements';
import {gameById,loadGame,type Achievement,type Game} from './game-adapter';
import {heroUrls,portraitUrls,landscapeUrls,logoUrls} from './library-art';
export type ActivityAchievement=Achievement&{hidden:boolean;pinned?:boolean};
export type GameActivityData={game:Game;heroes:string[];covers:string[];logos:string[];shots:string[];achievements:ActivityAchievement[];warning?:string};
export const suspendCapability={supported:false,reason:'Safe game suspension is not available in this Steam integration.'} as const;
const asset=(s:unknown):s is string=>typeof s==='string'&&/^(https:\/\/|\/(?:assets|customimages)\/)/.test(s);
const assets=(v:unknown)=>Array.isArray(v)?v.filter(asset):[];
export function normalizeAchievements(value:unknown):ActivityAchievement[]{
 if(!Array.isArray(value))throw Error('Steam did not return its achievement list.');
 const seen=new Set<string>();return value.flatMap(a=>{
  if(!a||typeof a.strID!=='string'||seen.has(a.strID))return [];seen.add(a.strID);
  const done=a.bAchieved===true,hidden=a.bHidden===true&&!done;
  return [{id:a.strID,name:hidden?'Hidden achievement':String(a.strName||'Achievement'),description:hidden?'Unlock this achievement to reveal its details.':String(a.strDescription||''),image:hidden?undefined:asset(a.strImage)?a.strImage:undefined,done,hidden,unlocked:done&&Number.isFinite(a.rtUnlocked)?a.rtUnlocked:0,rarity:!hidden&&Number.isFinite(a.flAchieved)?a.flAchieved:undefined,current:!hidden&&a.flMaxProgress>0&&Number.isFinite(a.flCurrentProgress)?a.flCurrentProgress:undefined,max:!hidden&&a.flMaxProgress>0?a.flMaxProgress:undefined}];
 }).sort((a,b)=>Number(a.hidden)-Number(b.hidden)||Number(b.done)-Number(a.done)||b.unlocked-a.unlocked);
}
export function featuredTrophies(rows:ActivityAchievement[]){
 const tracked=rows.filter(a=>a.pinned);
 const rest=rows.filter(a=>!a.pinned);
 const recent=rest.filter(a=>a.done&&a.unlocked>0).sort((a,b)=>b.unlocked-a.unlocked).slice(0,1);
 const goals=rest.filter(a=>!a.done).sort((a,b)=>Number(a.hidden)-Number(b.hidden)||
  (b.max?(b.current??0)/b.max:0)-(a.max?(a.current??0)/a.max:0));
 return [...tracked,...goals.slice(0,1),...recent,...goals.slice(1,3)].slice(0,5);
}
export async function loadGameActivity(id:number):Promise<GameActivityData>{
 const game=gameById(id);if(!game)throw Error('The current game is no longer available.');
 const h=window as any,a=h.appStore.GetAppOverviewByAppID(id),d=h.appDetailsStore;
 const [media,achievements]=await Promise.allSettled([loadGame(game),readGameAchievements(h,id,game.shortcut)]);
 const pinned=pins(accountOf(h),id);
 const result=achievements.status==='fulfilled'?achievements.value:undefined;
 const rows=(result?.achievements??[]).map(a=>({...a,hidden:!!a.hidden,...(a.hidden?{current:undefined,max:undefined,rarity:undefined}:{}),pinned:pinned.includes(a.id)})).sort((a,b)=>Number(b.pinned)-Number(a.pinned)||Number(a.hidden)-Number(b.hidden)||Number(b.done)-Number(a.done)||b.unlocked-a.unlocked);
 const unique=(values:unknown[])=>Array.from(new Set(assets(values)));
 const heroes=unique([...heroUrls(a),...assets(d?.GetHeroImages?.(a)?.rgHeroImages)]);
 const covers=unique([...portraitUrls(a),...landscapeUrls(a),...assets(d?.GetHeaderImages?.(a)),...heroes,...(game.artwork??[])]);
 const logos=unique([...logoUrls(a),...assets(d?.GetLogoImages?.(a)?.rgLogoImages)]);
 const m=media.status==='fulfilled'?media.value:undefined;
 if(!heroes.length&&m?.hero&&asset(m.hero))heroes.push(m.hero);
 return {game,heroes,covers,logos,shots:m?.shots.map(s=>s.thumb).filter(asset)??[],achievements:featuredTrophies(rows),warning:!result||result.achievementState==='unavailable'?(game.shortcut?'RetroAchievements could not load progress.':'Steam could not load achievements.'):game.shortcut&&result.achievementState==='unsupported'?'Connect RetroAchievements or link this shortcut on its Trophies page.':undefined};
}
