import {sharedAchievementProgress} from './home/store-account';
import {readFriendAchievements} from './achievement-comparison';
import {globalPercentages} from './achievements';
import {gradeFor,levelFor,trophyXP} from './trophy-ledger';

type Grades={Platinum:number;Gold:number;Silver:number;Bronze:number};
export type FriendTrophyStats=Partial<Grades>&{level?:number;percent?:number;partial?:boolean};
const cache=new Map<string,{at:number;stats:FriendTrophyStats}>();
const games=new Map<string,{at:number;counts:Grades}>();
const empty=():Grades=>({Platinum:0,Gold:0,Silver:0,Bronze:0});

function summary(counts:Grades,partial:boolean):FriendTrophyStats{
 const xp=trophyXP(counts.Platinum,counts.Gold,counts.Silver,counts.Bronze);
 const {level,next,progress}=levelFor(xp);
 return {...counts,level,percent:next?Math.floor(100*progress/next):100,partial};
}

export async function friendTrophies(id:string,signal:AbortSignal,update:(s:FriendTrophyStats)=>void,viewer:string){
 if(!/^7656119\d{10}$/.test(id))throw Error('Invalid player');
 const key=viewer+':'+id,cached=cache.get(key);
 signal.throwIfAborted();
 if(cached&&Date.now()-cached.at<300000){update(cached.stats);return}
 const progress=await sharedAchievementProgress(id,signal);
 signal.throwIfAborted();
 const counts=empty();
 const queue=progress.filter(g=>g.total>0&&g.unlocked>0);
 counts.Platinum=queue.filter(g=>g.unlocked<=g.total&&g.unlocked*100>=85*g.total).length;
 update({Platinum:counts.Platinum});
 let missing=false,verified=0,lastPaint=0;
 async function collect(){
  while(queue.length){
   signal.throwIfAborted();
   const game=queue.pop()!;
   const gameKey=[key,game.appid,game.unlocked,game.total].join(':');
   const hit=games.get(gameKey);
   let grades=hit?.counts;
   if(!hit||Date.now()-hit.at>3600000){
    try{
     const [result,rarity]=await Promise.all([readFriendAchievements(window,game.appid,id),globalPercentages(game.appid)]);
     signal.throwIfAborted();
     if(result.achievementState!=='ready'){missing=true;continue}
     grades=empty();
     for(const a of result.achievements){
      if(!a.done)continue;
      const grade=gradeFor(rarity.get(a.id));
      if(grade)grades[grade]++;
     }
     if(grades.Gold+grades.Silver+grades.Bronze!==game.unlocked)missing=true;
     else{
      if(games.size>=1500)games.delete(games.keys().next().value!);
      games.set(gameKey,{at:Date.now(),counts:grades});
     }
    }catch{signal.throwIfAborted();missing=true;continue}
   }
   if(!grades)continue;
   counts.Gold+=grades.Gold;
   counts.Silver+=grades.Silver;
   counts.Bronze+=grades.Bronze;
   verified+=grades.Gold+grades.Silver+grades.Bronze;
   if(verified&&Date.now()-lastPaint>=150){update(summary(counts,true));lastPaint=Date.now()}
  }
 }
 await Promise.all(Array.from({length:Math.min(4,queue.length)},collect));
 signal.throwIfAborted();
 if(missing&&!verified){update({Platinum:counts.Platinum,partial:true});return}
 const stats=summary(counts,missing);
 if(!missing){
  if(cache.size>=100)cache.delete(cache.keys().next().value!);
  cache.set(key,{at:Date.now(),stats});
 }
 update(stats);
}
