import {retroLinkKey} from './retro-achievements';
import {readLibrary,SHORTCUT} from './library-data';
import {accountOf,savedGames} from './trophy-ledger';
import {readGameAchievements} from './achievements';
export const refreshTrophies='game-hub:refresh-trophies';
export function startTrophySync(host:Window){
 let stopped=false,timer:number|undefined,account='',queue:number[]=[],manual=false;
 const h=host as any;
 async function step(){
  let delay=1500;
  try{
   const current=accountOf(h);
   if(current!==account){account=current;queue=[];manual=false;}
   if(!account)return;
   if(!queue.length){
    const library=readLibrary(h);if(!library.ready)return;
    const saved=await savedGames(account);if(stopped||accountOf(h)!==account)return;
    const fresh=new Set(saved.filter(g=>g.verifiedRarity&&Date.now()-g.at<86400000).map(g=>g.id));
    const retroGames=new Set(saved.filter(g=>g.result.retro).map(g=>g.id));
    const eligible=(game:typeof library.entries[number])=>game.app_type===1||
     (game.app_type===SHORTCUT&&(manual||retroGames.has(game.appid)||!!host.localStorage?.getItem(retroLinkKey(account,game.appid))));
    queue=library.entries.filter(g=>eligible(g)&&(manual||!fresh.has(g.appid))).sort((a,b)=>(b.minutes_playtime_forever??0)-(a.minutes_playtime_forever??0)).map(g=>g.appid);
    manual=false;if(!queue.length){delay=60000;return;}
   }
   const id=queue.shift()!;await readGameAchievements(h,id,false,true);
   if(!queue.length)delay=60000;
  }catch{delay=30000;}finally{if(!stopped)timer=host.setTimeout(run,delay);}
 }
 let busy=false;
 const run=()=>{if(busy||stopped)return;busy=true;void step().finally(()=>{busy=false;});};
 const refresh=()=>{manual=true;queue=[];host.clearTimeout(timer);run();};
 host.addEventListener(refreshTrophies,refresh);timer=host.setTimeout(run,3000);
 return()=>{stopped=true;host.clearTimeout(timer);host.removeEventListener(refreshTrophies,refresh);};
}
