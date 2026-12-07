import {describe,it,expect,vi} from 'vitest';
import {clearRetroCatalog,parseRetroGame,readRetro} from '../src/retro-achievements';

const account='76561198000000001';
const game={ID:23,NumAchievements:2,NumDistinctPlayers:50,Achievements:{
 '1':{ID:1,Title:'First',Description:'Arrive',NumAwarded:10,DateEarnedHardcore:'2025-01-02 03:04:05',BadgeName:'123'},
 '2':{ID:2,Title:'Second',Description:'Leave',NumAwarded:0,BadgeName:'124'}}};
function host(call:ReturnType<typeof vi.fn>,link=''){
 return {App:{m_CurrentUser:{strSteamID:account}},DeckyBackend:{call},DeckyPluginLoader:{plugins:[{name:'Achievement Companion'}]},
 localStorage:{getItem:()=>link},appStore:{GetAppOverviewByAppID:()=>({display_name:'Sonic the Hedgehog'})}};
}
describe('RetroAchievements integration',()=>{
 it('normalizes real unlocks, locked badges and rarity without counting hardcore twice',()=>{
  const r=parseRetroGame(game,23,'player');expect(r.done).toBe(1);expect(r.total).toBe(2);
  expect(r.achievements[0]).toMatchObject({id:'ra:1',done:true,rarity:20,unlocked:1735787045});
  expect(r.achievements[1].image).toContain('_lock.png');
 });
 it('rejects wrong games and incomplete sets',()=>{
  expect(()=>parseRetroGame(game,24,'player')).toThrow();
  expect(()=>parseRetroGame({...game,NumAchievements:3},23,'player')).toThrow();
 });
 it('reads existing Companion credentials through its own backend and resolves the played title',async()=>{
  clearRetroCatalog();
  const call=vi.fn(async(_route,plugin,method,payload)=>{
   if(plugin==='Game Base Social')return null;
   if(method==='get_provider_configs')return {retroAchievements:{username:'player',hasApiKey:true}};
   return payload.path.includes('Completion')?{Results:[{GameID:23,Title:'Sonic the Hedgehog'}],Total:1}:game;
  });
  expect((await readRetro(host(call),3450000000,true)).done).toBe(1);
 });
 it('requires an explicit link for an ambiguous title and reads that ID through GameHub',async()=>{
  clearRetroCatalog();
  const call=vi.fn(async(_route,_plugin,_method,_account,op)=>op==='identity'?'other':op==='game'?game:{
   Results:[{Title:'Sonic the Hedgehog',GameID:23},{Title:'Sonic the Hedgehog',GameID:24}],Total:2});
  expect((await readRetro(host(call),3450000000,false)).achievementState).toBe('unsupported');
  expect((await readRetro(host(call,'23'),3450000000,false)).achievementState).toBe('ready');
 });
});
