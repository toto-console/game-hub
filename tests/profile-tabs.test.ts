import {afterEach,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
const script=['trophy-rules','profile-tabs'].map(name=>readFileSync('store-theme/'+name+'.js','utf8')).join('\n');
const base='https://steamcommunity.com/id/example';
const owner='76561190000000001',other='76561190000000002';
function page(queries:any[],loader:any){const doc=new DOMParser().parseFromString('<html><body><script id="valve-ssr-data" type="application/json"></script></body></html>','text/html');doc.querySelector('script')!.textContent=JSON.stringify({loaderData:['{}',JSON.stringify(loader)],renderContext:{queryData:JSON.stringify({queries})}});return doc;}
const q=(queryKey:any[],data:any)=>({queryKey,state:{data}});
const games=()=>page([q(['OwnedGames',owner],[{appid:1,name:'Real Game',playtime_forever:120,has_community_visible_stats:true}]),q(['OwnedGames',other],[{appid:2,name:'Wrong player'}]),q(['AchievementGroupsProgress',owner],{1:{unlocked:1,achievable:2}}),q(['FollowedGamesList',owner],[3])],{steamid:owner,listData:{rgRecentlyPlayedGames:[{appid:1,name:'Real Game'}],mapFollowedUnownedGames:{v:[[3,{appid:3,name:'Followed Game'}]]}}});
const achievements=()=>page([q(['achievements',1,'schema_v2'],{groups:[{ispublic:true,achievements:[{internal_key:1,name:'Rare earned',description:'Real description',icon_achieved:'a.jpg'},{internal_key:2,name:'Secret spoiler',description:'Spoiler',hidden:true,icon_achieved:'b.jpg'}]}]}),q(['achievements',1,'user_achievements',other],{achievements:{2:{unlocked:true}}}),q(['achievements',1,'user_achievements',owner],{achievements:{1:{unlocked:true,unlock_time:1000}}}),q(['achievements',1,'globalpercentages'],{percentages:{1:3,2:1}})],{targetSteamId:owner,appid:1});
let stop=()=>{};
afterEach(()=>{stop();localStorage.clear();document.body.innerHTML='';vi.restoreAllMocks();});
function setup(fetcher:any=vi.fn(async(url:string)=>({ok:true,url,text:async()=>new XMLSerializer().serializeToString(url.includes('/achievements/')?achievements():games())}))){
 document.body.innerHTML='<section class="ghp-shell"><header class="ghp-hero">Identity</header><nav class="ghp-nav"><div class="ghp-tabs">'+['Overview','Games','Achievements','Friends','Groups','Inventory','Reviews'].map(x=>`<a data-ghp-focus href="${base}">${x}</a>`).join('')+'</div></nav><div class="overview">Profile identity</div></section><section data-ghp-remaining>Comments</section>';
 Object.defineProperty(document,'hidden',{configurable:true,value:false});const loc={hash:'',href:base};const history={replaceState:vi.fn((_a:any,_b:any,h:string)=>{loc.hash=h;})};
 const api=new Function('location','history','fetch',script+';return {connect:connectGameHubProfileTabs,games:gameHubProfileGames,achievements:gameHubProfileAchievements};')(loc,history,fetcher);
 const shell=document.querySelector('.ghp-shell')!,nav=document.querySelector('nav')!,tabs=document.querySelector('.ghp-tabs')!;
 const make=(tag:string,cls?:string,text?:string)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};const focusable=(n:HTMLElement)=>{n.dataset.ghpFocus='';return n;};
 stop=api.connect({doc:document,win:window,shell,nav,tabs,base:new URL(base),make,focusable,options:()=>({motion:true})});
 const click=(i:number)=>(tabs.children[i] as HTMLElement).click();return {...api,click,loc,history,fetcher,shell};
}
it('selects only the viewed player’s games and real followed titles',()=>{const x=setup(),g=x.games(games());expect(g.all.map((x:any)=>x.name)).toEqual(['Real Game']);expect(g.followed.map((x:any)=>x.name)).toEqual(['Followed Game']);expect(g.all[0].progress).toEqual({unlocked:1,achievable:2});});
it('uses the viewed player’s unlocks, hides locked secrets and does not invent global rarity',()=>{const x=setup(),rows=x.achievements(achievements(),1);expect(rows[0]).toMatchObject({unlocked:true,percent:3});expect(rows[1]).toMatchObject({name:'Hidden achievement',unlocked:false,icon:''});});
it('opens an achievement game picker and gives only an earned rare achievement the diamond',async()=>{const x=setup();x.click(2);await vi.waitFor(()=>expect(document.querySelectorAll('.ghp-trophy-game')).toHaveLength(1));(document.querySelector('.ghp-trophy-game') as HTMLElement).click();await vi.waitFor(()=>expect(document.querySelectorAll('.gha-row')).toHaveLength(2));expect(document.querySelectorAll('.gha-gem-rare')).toHaveLength(1);expect(document.querySelectorAll('.gha-row')[1].textContent).not.toContain('Spoiler');});
it('LB/RB switches tabs once per press and releases ownership on disposal',()=>{const x=setup();const emit=(name:string,b=6,repeat=false)=>window.dispatchEvent(new CustomEvent(name,{cancelable:true,detail:{button:b,is_repeat:repeat}}));emit('vgp_onbuttondown');emit('vgp_onbuttondown');expect(x.shell.getAttribute('data-tab')).toBe('Games');emit('vgp_onbuttonup');emit('vgp_onbuttondown');expect(x.shell.getAttribute('data-tab')).toBe('Achievements');stop();const before=x.history.replaceState.mock.calls.length;emit('vgp_onbuttonup');emit('vgp_onbuttondown');expect(x.history.replaceState).toHaveBeenCalledTimes(before);});
it('B returns to overview without exposing the native document and restores on dispose',()=>{const x=setup();x.click(5);window.dispatchEvent(new CustomEvent('vgp_oncancel',{cancelable:true,detail:{}}));expect(x.shell.getAttribute('data-tab')).toBe('Overview');expect((document.querySelector('.overview') as HTMLElement).hidden).toBe(false);stop();expect(document.querySelector('.ghp-pane')).toBeNull();expect((document.querySelector('[data-ghp-remaining]') as HTMLElement).hidden).toBe(false);});
it('does not take bumpers from text entry',()=>{const x=setup();const input=document.createElement('input');document.body.append(input);input.focus();window.dispatchEvent(new CustomEvent('vgp_onbuttondown',{detail:{button:6}}));expect(x.history.replaceState).not.toHaveBeenCalled();});
it('keeps stale fetch completion from replacing a newer tab and reports private data honestly',async()=>{let resolve:any;const x=setup(vi.fn(()=>new Promise(r=>resolve=r)));x.click(1);x.click(5);resolve({ok:true,url:base+'/games/',text:async()=>'<html>Private</html>'});await new Promise(r=>setTimeout(r,10));expect(document.querySelector('.ghp-pane h1')?.textContent).toBe('Inventory');});
it('shows retry and a native fallback when Steam changes its schema',async()=>{const x=setup(vi.fn(async()=>({ok:true,url:base+'/games/',text:async()=>'<html>Private</html>'})));x.click(1);await vi.waitFor(()=>expect(document.querySelector('.ghp-empty')?.textContent).toContain('not shared'));expect(document.querySelector('.ghp-pane')?.textContent).toContain('Retry');});
it('uses the actual selectable-overlay friend URL rather than the avatar container',async()=>{const x=setup(vi.fn(async()=>({ok:true,url:base+'/friends/',text:async()=>'<div class="friend_block_v2 online"><a class="selectable_overlay" href="https://steamcommunity.com/id/friend"></a><div class="friend_block_link_overlay"><img src="https://avatars.steamstatic.com/a.jpg"></div><div class="friend_block_content">Friend<br><span class="friend_small_text">Online</span></div></div>'})));x.click(3);await vi.waitFor(()=>expect(document.querySelector('.ghp-person')).not.toBeNull());expect((document.querySelector('.ghp-person') as HTMLAnchorElement).href).toBe('https://steamcommunity.com/id/friend');});

it('compares only the signed-in player with the viewed profile without fetching friends',async()=>{
 (window as any).g_steamID=other;const x=setup();x.click(2);await vi.waitFor(()=>expect(document.querySelector('.ghp-trophy-game')).not.toBeNull());(document.querySelector('.ghp-trophy-game') as HTMLElement).click();await vi.waitFor(()=>expect(document.querySelectorAll('.gha-row')).toHaveLength(2));
 (Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='Compare with me') as HTMLElement).click();await vi.waitFor(()=>expect(document.querySelector('.ghp-compare-status')?.textContent).toContain('You: 1 / 2 (50%)'));
 expect(x.fetcher).toHaveBeenCalledWith('https://steamcommunity.com/profiles/'+other+'/achievements/1',expect.any(Object));expect(x.fetcher.mock.calls.some((args:any)=>args[0].includes('/friends/'))).toBe(false);expect(document.querySelector('.ghp-person')).toBeNull();expect(document.querySelector('.gha-compare-cell')?.textContent).toContain('You: Unlocked');delete (window as any).g_steamID;
});

it('keeps identity and navigation outside the scrolling section across tabs and restores the document',()=>{const x=setup();const hero=document.querySelector('.ghp-hero') as HTMLElement,nav=document.querySelector('.ghp-nav')!,content=document.querySelector('.ghp-scroll-content')!;x.click(5);expect(hero.hidden).toBe(false);expect(hero.parentElement).toBe(x.shell);expect(nav.parentElement).toBe(x.shell);expect(content.contains(document.querySelector('.ghp-pane'))).toBe(true);expect(content.contains(document.querySelector('[data-ghp-remaining]'))).toBe(true);stop();expect(document.querySelector('.ghp-scroll-content')).toBeNull();expect(document.querySelector('[data-ghp-remaining]')?.parentElement).toBe(document.body);});

it('opens the controller keyboard once, filters games, and contains bumper input during search',async()=>{const x=setup();const keyboard=vi.fn();(window as any).GPShowVirtualKeyboard=keyboard;x.click(2);await vi.waitFor(()=>expect(document.querySelector('.ghp-search')).not.toBeNull());const input=document.querySelector('.ghp-search') as HTMLInputElement;input.click();input.click();expect(keyboard).toHaveBeenCalledTimes(1);expect(keyboard).toHaveBeenCalledWith(true);input.value='no matching game';input.dispatchEvent(new Event('input'));expect(document.querySelectorAll('.ghp-trophy-game')).toHaveLength(0);window.dispatchEvent(new CustomEvent('vgp_onbuttondown',{cancelable:true,detail:{button:6}}));expect(x.shell.getAttribute('data-tab')).toBe('Achievements');window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',cancelable:true}));expect(keyboard).toHaveBeenLastCalledWith(false);expect(document.documentElement.dataset.ghProfileEditing).toBeUndefined();delete (window as any).GPShowVirtualKeyboard;});

it('focusing search does not start typing or lock controller navigation',async()=>{const x=setup();x.click(2);await vi.waitFor(()=>expect(document.querySelector('.ghp-search')).not.toBeNull());const input=document.querySelector('.ghp-search') as HTMLInputElement;input.focus();expect(input.readOnly).toBe(true);expect(document.documentElement.dataset.ghProfileEditing).toBeUndefined();});
it('does not rebuild a tab when its current label is activated again',async()=>{const x=setup();x.click(2);await vi.waitFor(()=>expect(document.querySelector('.ghp-search')).not.toBeNull());const input=document.querySelector('.ghp-search');x.click(2);expect(document.querySelector('.ghp-search')).toBe(input);});

it('returns from content to the selected tab before returning to Overview',async()=>{const x=setup();x.click(1);await vi.waitFor(()=>expect(document.querySelector('.ghp-game-card')).not.toBeNull());(document.querySelector('.ghp-game-card') as HTMLElement).focus();window.dispatchEvent(new CustomEvent('vgp_oncancel',{cancelable:true}));expect(x.shell.getAttribute('data-tab')).toBe('Games');expect(document.activeElement?.textContent).toBe('Games');await new Promise(resolve=>setTimeout(resolve,270));window.dispatchEvent(new CustomEvent('vgp_oncancel',{cancelable:true}));expect(x.shell.getAttribute('data-tab')).toBe('Overview');});

it.each([[10,10,true],[84,100,false],[85,100,true],[99,100,true],[0,0,false],[11,10,false],[null,null,false]])('shows the Platinum indicator from 85% through full completion %s/%s',async(unlocked,total,visible)=>{
 const parsed=games(),node=parsed.querySelector('#valve-ssr-data')!,data=JSON.parse(node.textContent!),query=JSON.parse(data.renderContext.queryData);query.queries.find((q:any)=>q.queryKey[0]==='AchievementGroupsProgress').state.data={1:{unlocked,achievable:total}};data.renderContext.queryData=JSON.stringify(query);node.textContent=JSON.stringify(data);
 const x=setup(vi.fn(async()=>({ok:true,url:base+'/games/',text:async()=>new XMLSerializer().serializeToString(parsed)})));x.click(2);await vi.waitFor(()=>expect(document.querySelector('.ghp-trophy-game')).not.toBeNull());
 const row=document.querySelector('.ghp-trophy-game')!;
 expect(row.querySelectorAll('.ghp-grade-slot')).toHaveLength(3);
 const icon=row.querySelector('.ghp-grade-platinum');
 if(visible){
  expect(icon?.getAttribute('aria-label')).toBe('Platinum earned');
  expect(icon?.nextElementSibling?.textContent).toBe(Math.floor(Number(unlocked)*100/Number(total))+'%');
 }else expect(icon).toBeNull();
 expect(row.querySelector('[tabindex]')).toBeNull();
});
it('opens with the most recently played game and filters platinum progress inclusively',async()=>{
 const owned=[89,90,99,100].map(n=>({appid:n,name:'Game '+n,rtime_last_played:n,playtime_forever:101-n}));
 const parsed=page([q(['OwnedGames',owner],owned),q(['AchievementGroupsProgress',owner],Object.fromEntries(owned.map(g=>[g.appid,{unlocked:g.appid,achievable:100}])) )],{steamid:owner});
 const x=setup(async()=>({ok:true,url:base+'/games/',text:async()=>new XMLSerializer().serializeToString(parsed)}));x.click(2);
 const ids=()=>Array.from(document.querySelectorAll<HTMLElement>('.ghp-trophy-game'),n=>n.dataset.appid);
 await vi.waitFor(()=>expect(ids()).toEqual(['100','99','90','89']));
 expect(document.querySelector('.ghp-trophy-summary > :first-child strong')?.textContent).toBe('4');
 const toggle=Array.from(document.querySelectorAll('button')).find(n=>n.textContent?.includes('85–100%'))!;toggle.click();expect(ids()).toEqual(['100','99','90','89']);toggle.click();expect(ids()).toHaveLength(4);
});

it('shows real earned grades for the viewed player in console order',async()=>{
 setup().click(2);
 await vi.waitFor(()=>expect(Array.from(document.querySelectorAll('.ghp-grade-slot b'),n=>n.textContent)).toEqual(['1','0','0']));
 expect(Array.from(document.querySelectorAll<HTMLElement>('.ghp-grade-slot'),n=>n.title)).toEqual(['Gold','Silver','Bronze']);
 expect(document.querySelector('.ghp-trophy-earned > .ghp-trophy-progress:first-child')?.textContent).toBe('50%');
});

it('requests square artwork for visible trophy rows and retains the Steam cover on failure',async()=>{
 const registerInput=vi.fn();
 const post=vi.fn();
 vi.stubGlobal('SteamClient',{BrowserView:{PostMessageToParent:post,RegisterForMessageFromParent:registerInput}});
 vi.stubGlobal('IntersectionObserver',class{
  constructor(private callback:(rows:unknown[])=>void){}
  observe(target:Element){queueMicrotask(()=>this.callback([{target,isIntersecting:true}]));}
  unobserve(){} disconnect(){}
 });
 try{
  setup().click(2);
  await vi.waitFor(()=>expect(post).toHaveBeenCalledWith('GameHubProfileCover',JSON.stringify({id:1,name:'Real Game'})));
  const image=document.querySelector<HTMLImageElement>('.ghp-trophy-game>img')!;
  const fallback=image.src;
  expect(registerInput).not.toHaveBeenCalled();
  document.dispatchEvent(new CustomEvent('gamehub-profile-cover',{detail:{id:1,src:'https://cdn2.steamgriddb.com/grid/example.png'}}));
  expect(image.src).toContain('/grid/example.png');
  image.dispatchEvent(new Event('error'));expect(image.src).toBe(fallback);
 }finally{vi.unstubAllGlobals();}
});

it('recognizes a new Platinum after Steam updates progress and retains it after DLC',async()=>{
 let unlocked=84,total=100;
 const x=setup(async(url:string)=>{
  const parsed=page([q(['OwnedGames',owner],[{appid:1,name:'Game'}]),q(['AchievementGroupsProgress',owner],{1:{unlocked,achievable:total}})],{steamid:owner});
  return {ok:true,url,text:async()=>new XMLSerializer().serializeToString(parsed)};
 });
 x.click(2);
 const count=()=>document.querySelector('.ghp-platinum-total strong')?.textContent;
 await vi.waitFor(()=>expect(count()).toBe('0'));
 unlocked=85;document.dispatchEvent(new Event('visibilitychange'));
 await vi.waitFor(()=>expect(count()).toBe('1'));
 total=200;document.dispatchEvent(new Event('visibilitychange'));
 await vi.waitFor(()=>expect(document.querySelector('.ghp-trophy-progress')?.textContent).toBe('42%'));
 expect(count()).toBe('1');
});
