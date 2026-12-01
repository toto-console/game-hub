import {it,expect,vi} from 'vitest';
import {createTrophyVerifier} from '../src/trophy-notification.js';
const now=1700000000000;
const notice=()=>({appid:1790600,achievement_id:'ACH_0041'});
const result=(done:boolean,time:number)=>({result:1,data:{rgAchievements:[{strID:'ACH_0041',strName:'Confirmed trophy',bAchieved:done,rtUnlocked:time}]}});
const check=(read:ReturnType<typeof vi.fn>)=>createTrophyVerifier(read,()=>now,async()=>{});
it('rejects locked progress, old unlocks, missing rows and unavailable Steam records',async()=>{
 for(const r of [result(false,0),result(true,now/1000-500),{result:1,data:{rgAchievements:[]}},{result:2}]){
  expect(await check(vi.fn().mockResolvedValue(r))(notice())).toBe(false);
 }
});
it('allows a delayed unlock once across overlapping notifications',async()=>{
 const read=vi.fn().mockResolvedValueOnce(result(false,0)).mockResolvedValue(JSON.stringify(result(true,now/1000)));
 const verify=check(read),a=notice(),b=notice();
 expect((await Promise.all([verify(a),verify(b)])).sort()).toEqual([false,true]);
 expect(await verify(notice())).toBe(false);
});
