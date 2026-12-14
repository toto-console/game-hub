import {expect,it,vi} from 'vitest';
import {resolveActivity,cleanPresence,startActivities,ownPresence,clearActivities,toggleActivity,setGlobalActivityMode,setActivityMode} from '../src/home/activity-manager';
const app={appid:1778820,app_type:1,installed:true,display_name:'TEKKEN 8'};
const play={kind:'play',label:'Play'} as const;
const id='76561190000000001';
const host={App:{m_CurrentUser:{strSteamID:id}},SteamClient:{Apps:{RaiseWindowForGame:vi.fn()}},localStorage:window.localStorage,
 g_FriendsUIApp:{FriendStore:{self:{persona:{m_unGamePlayedAppID:app.appid,m_steamid:{ConvertTo64BitString:()=>id}},current_game_rich_presence:'Training'}}}};
it('keeps unplayed games standard and normal launches separate from session resume',()=>{
 expect(resolveActivity(host,app,0,play).visible).toBe(false);
 const ordinary=resolveActivity(host,app,2,play);
 expect(ordinary.visible).toBe(false);expect(ordinary.resume).toBe(false);expect(ordinary.line).not.toContain('Training');
 const running={kind:'running',label:'Resume'} as const;
 expect(resolveActivity(host,app,2,running)).toMatchObject({resume:true,type:'Training',line:'Current activity: Training'});
 expect(resolveActivity({...host,SteamClient:{}},app,2,running).resume).toBe(false);
 expect(resolveActivity(host,{...app,appid:2},2,running).line).toBe('Game running');
 for(const kind of ['install','downloads','details'] as const)expect(resolveActivity(host,app,20,{kind,label:kind}).resume).toBe(false);
});
it('rejects localization tokens, placeholders and connection strings',()=>{
 for(const text of ['#Mode','Playing %map%','{chapter}','steam://join','127.0.0.1:1',''])expect(cleanPresence(text)).toBeUndefined();
});
it('remembers local observations across accounts without leaking status or implying a save',()=>{
 vi.stubGlobal('App',host.App);
 const stop=startActivities(host);
 expect(resolveActivity(host,app,2,play).line).toBe('Last activity: Training');
 host.App.m_CurrentUser.strSteamID='76561190000000002';
 expect(ownPresence(host)).toBeUndefined();expect(resolveActivity(host,app,2,play).line).not.toContain('Training');
 host.App.m_CurrentUser.strSteamID=id;
 expect(resolveActivity(host,app,2,play).line).toBe('Last activity: Training');
 toggleActivity('spoilers');expect(resolveActivity(host,app,2,play).line).not.toContain('Training');
 toggleActivity('spoilers');clearActivities();expect(resolveActivity(host,app,2,play).line).not.toContain('Training');
 setGlobalActivityMode('Always Show Activity View');expect(resolveActivity(host,app,2,play).visible).toBe(true);
 expect(resolveActivity(host,{...app,installed:false},2,play).visible).toBe(false);
 setActivityMode(app.appid,'Classic Game Logo');expect(resolveActivity(host,app,2,play).visible).toBe(false);
 setActivityMode(app.appid,'Automatic');expect(resolveActivity(host,app,2,play).visible).toBe(false);
 setActivityMode(app.appid,'Use global setting');expect(resolveActivity(host,app,0,play).visible).toBe(false);
 toggleActivity('enabled');expect(resolveActivity(host,app,2,play).visible).toBe(false);
 stop();vi.unstubAllGlobals();
});