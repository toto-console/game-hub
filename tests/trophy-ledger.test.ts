import {beforeEach,expect,it} from 'vitest';
import {levelFor,gradeFor,mergeGame,totals,setPin,pins} from '../src/trophy-ledger';
import {parseAchievements,parseGlobalPercentages} from '../src/achievements';
import {rarityLabel} from '../src/achievement-page-data';
const result=(done:boolean[],pct?:number)=>parseAchievements({result:1,data:{rgAchievements:done.map((bAchieved,i)=>({strID:String(i),bAchieved,flAchieved:pct,bHidden:true}))}});
it('grades and labels independently at every threshold',()=>{
 expect([0,5,20,50,100,undefined,101].map(gradeFor)).toEqual(['Gold','Gold','Silver','Bronze','Bronze',undefined,undefined]);
 expect([0,5,5.01,20,20.01,50,50.01].map(rarityLabel)).toEqual(['Ultra rare','Ultra rare','Very rare','Very rare','Rare','Rare','Common']);
});
it('imports complete games once, retains lifetime grades after DLC and keeps missing rarity ungraded',()=>{
 const first=mergeGame('a',1,'Game',result([true,true],19));
 const replay=mergeGame('a',1,'Game',result([true,true],80),first);
 expect(totals([replay])).toMatchObject({xp:480,total:3,Gold:2,Platinum:1});
 const dlc=mergeGame('a',1,'Game',result([true,true,true,false]),replay);
 expect(dlc.result.done).toBe(3);expect(dlc.result.total).toBe(4);expect(totals([dlc])).toMatchObject({xp:480,ungraded:1,Platinum:1});
 expect(mergeGame('b',1,'Game',result([])).platinum).toBe(false);
 expect(mergeGame('b',1,'Game',result([...Array(16).fill(true),...Array(4).fill(false)])).platinum).toBe(false);
 expect(mergeGame('b',1,'Game',result([...Array(17).fill(true),...Array(3).fill(false)])).platinum).toBe(true);
});
it('advances ranks at exact band boundaries and caps at 999',()=>{
 let xp=0;const costs=[60,90,450,900,1350,1800,2250,2700,3150,3600];
 for(let i=0;i<costs.length;i++){const start=i===0?1:i*100,end=Math.min(999,(i+1)*100);expect(levelFor(xp).level).toBe(start);xp+=(end-start)*costs[i];expect(levelFor(xp-1).level).toBe(end-1);}
 expect(levelFor(xp+150).rank).toBe('Platinum');
});
it('limits pins per game and isolates accounts',()=>{
 localStorage.clear();for(let i=0;i<5;i++)expect(setPin('a',1,String(i),true)).toBe(true);
 expect(setPin('a',1,'5',true)).toBe(false);expect(pins('b',1)).toEqual([]);expect(pins('a',2)).toEqual([]);
 expect(setPin('a',1,'0',false)).toBe(true);expect(setPin('a',1,'5',true)).toBe(true);
});

it('accepts Steam numeric strings and measured zero while rejecting missing or invalid global data',()=>{
 const values=parseGlobalPercentages([{name:'first',percent:'67.0'},{name:'zero',percent:'0.0'},{name:'empty',percent:''},{name:'bad',percent:null},{name:'range',percent:101}]);
 expect([...values]).toEqual([['first',67],['zero',0]]);
});
