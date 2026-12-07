import {expect,it,vi} from 'vitest';
import {watchCallMembers} from '../src/discord-party';
import {showHubPopup} from '../src/playhub-notifications';
import {subscribeSteamcord} from '../src/steamcord-adapter';
vi.mock('../src/steamcord-adapter',async original=>({...await original<typeof import('../src/steamcord-adapter')>(),steamcordAvailable:()=>false,subscribeSteamcord:vi.fn(()=>()=>{})}));
it('sends the participant image on both join and leave after the user disappears',async()=>{
 const call=vi.fn().mockResolvedValue({ok:true});
 vi.stubGlobal('DeckyBackend',{call});
 vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce({ok:true,blob:async()=>({size:3,type:'image/png',arrayBuffer:async()=>new Uint8Array([1,2,3]).buffer})}).mockResolvedValue({ok:false}));
 const tasks:Promise<boolean>[]=[];
 const stop=watchCallMembers((name,joined,avatar)=>{tasks.push(showHubPopup({id:'test',kind:'system',title:name,detail:joined?'Joined':'Left',avatar,time:1,source:'Steamcord'},true));});
 try{
  const emit=vi.mocked(subscribeSteamcord).mock.calls.at(-1)![0];
  const state=(users:unknown[])=>emit('state',[{loaded:true,logged_in:true,discord_enabled:true,me:{id:'1',username:'Owner'},vc:{channel_id:'7',users}}]);
  state([]);state([{id:'2',username:'Friend',avatar:'abcdef'}]);state([]);
  await Promise.all(tasks);
  expect(call.mock.calls.find(args=>args[3].body==='Joined')?.[3].image_data).toBe('data:image/png;base64,AQID');
  expect(call.mock.calls.map(args=>[args[3].body,args[3].image]).sort()).toEqual(['Joined','Left'].map(body=>[body,'https://cdn.discordapp.com/avatars/2/abcdef.png?size=128']));
 }finally{stop();vi.unstubAllGlobals();}
});
