import React from 'react';
import {afterEach,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render} from '@testing-library/react';
const state=vi.hoisted(()=>({route:undefined as any,stop:vi.fn(),open:vi.fn(),profile:vi.fn(),friends:[] as any[]}));
vi.mock('@decky/api',()=>({callable:()=>vi.fn()}));
vi.mock('@decky/ui',()=>({Navigation:{Navigate:vi.fn()},Router:{WindowStore:{SteamUIWindows:[{BrowserWindow:window,LocationPathName:'/game-hub/home',m_history:{listen:(fn:any)=>{state.route=fn;return state.stop;}}}]}},Focusable:React.forwardRef(({children,flowChildren,focusClassName,noFocusRing,preferredFocus,onActivate,...props}:any,ref:any)=><div ref={ref} {...props}>{children}</div>)}));
vi.mock('../src/home/welcome-data',()=>({useWelcomeData:()=>({friends:{kind:'ready',friends:state.friends},inbox:{conversations:[]},controllers:[],system:{},news:[],store:[]})}));
vi.mock('../src/home/welcome-services',()=>({welcomeServices:()=>({bridge:{openProfile:state.profile}})}));
vi.mock('../src/home/upstream/components',()=>({Art:()=>null,useFocusHook:()=>React.useRef(null)}));
vi.mock('../src/home/upstream/steam',()=>({openAchievements:state.open,openStore:vi.fn(),openDetails:vi.fn(),heroUrls:()=>[],portraitUrls:()=>[],landscapeUrls:()=>[]}));
import {WelcomeHub} from '../src/home/WelcomeHub';
import {defaults,rememberWelcome,welcomePosition,welcomeReturn} from '../src/home/welcome-layout';
afterEach(()=>{cleanup();rememberWelcome(undefined);vi.clearAllMocks();});
it('restores widget and both scroll axes on remount and retained-route POP, and detaches history',()=>{
 window.matchMedia=vi.fn().mockReturnValue({matches:false});HTMLElement.prototype.scrollBy=vi.fn();
 const back=vi.fn(),focused=vi.fn(),app:any={appid:42,display_name:'Test'};
 const tree=()=> <div className="ghd-scroller"><WelcomeHub active app={app} back={back} onContentFocus={focused} initialSettings={defaults()} backgroundManaged/></div>;
 const first=render(tree());const widget=first.getByRole('button',{name:'Achievements'});
 first.container.querySelector('.ghd-scroller')!.scrollTop=180;first.container.querySelector('.ghw-viewport')!.scrollLeft=260;
 fireEvent.click(widget);expect(state.open).toHaveBeenCalledWith(app);expect(welcomeReturn).toBe('achievements');expect(welcomePosition).toEqual({top:180,left:260});first.unmount();
 const second=render(tree());expect(document.activeElement).toBe(second.getByRole('button',{name:'Achievements'}));
 expect(second.container.querySelector('.ghd-scroller')!.scrollTop).toBe(180);expect(second.container.querySelector('.ghw-viewport')!.scrollLeft).toBe(260);
 for(let i=0;i<3;i++){second.container.querySelector('.ghd-scroller')!.scrollTop=0;act(()=>state.route({pathname:'/game-hub/home'},'POP'));expect(second.container.querySelector('.ghd-scroller')!.scrollTop).toBe(180);}
 fireEvent.keyDown(document.activeElement!,{key:'Escape'});expect(back).not.toHaveBeenCalled();
 for(let i=0;i<4&&!back.mock.calls.length;i++)fireEvent.keyDown(document.activeElement!,{key:'ArrowUp'});
 expect(back).toHaveBeenCalledOnce();
 second.unmount();expect(state.stop).toHaveBeenCalledTimes(2);
});

it('cycles Friend Activity with both bumpers and opens the displayed profile with Square',()=>{
 state.friends=[{id:'101',name:'Nina',state:'playing',game:'Portal'},{id:'102',name:'Jules',state:'playing',game:'Hades'}];
 const page=render(<WelcomeHub active back={()=>{}} initialSettings={defaults()} backgroundManaged/>);
 const card=page.getByRole('button',{name:'Friend Activity'});
 const press=(type:string,button:number)=>fireEvent(card,new CustomEvent(type,{bubbles:true,cancelable:true,detail:{button}}));
 press('vgp_onbuttondown',6);expect(card.textContent).toContain('Jules');
 press('vgp_onsecondaryaction',3);expect(state.profile).toHaveBeenCalledWith('102');
 press('vgp_onbuttondown',5);expect(card.textContent).toContain('Nina');
 state.friends=[];
});

it('starts a fresh ten seconds after a bumper press and wraps to the first friend',()=>{
 vi.useFakeTimers();
 state.friends=[{id:'101',name:'Nina',state:'playing'},{id:'102',name:'Jules',state:'playing'}];
 try{
  const page=render(<WelcomeHub active back={()=>{}} initialSettings={defaults()} backgroundManaged/>);
  const card=page.getByRole('button',{name:'Friend Activity'});
  const visible=()=>card.querySelector('.ghw-activity-slide[aria-hidden="false"]')!;
  const tick=(ms:number)=>act(()=>vi.advanceTimersByTime(ms));
  tick(9000);
  fireEvent(card,new CustomEvent('vgp_onbuttondown',{bubbles:true,detail:{button:5}}));
  expect(visible().getAttribute('data-direction')).toBe('-1');
  tick(9999);expect(visible().textContent).toContain('Jules');
  tick(1);expect(visible().textContent).toContain('Nina');
  expect(visible().getAttribute('data-direction')).toBe('1');
  tick(10000);expect(visible().textContent).toContain('Jules');
  page.unmount();
 }finally{state.friends=[];vi.useRealTimers();}
});

it('preloads both pictures and keeps the current friend visible until the destination is ready',async()=>{
 state.friends=[{id:'101',name:'Nina',state:'playing'},{id:'102',name:'Jules',state:'playing',game:'Zenless Zone Zero'}];
 try{
  const page=render(<WelcomeHub active back={()=>{}} initialSettings={defaults()} backgroundManaged/>);
  const card=page.getByRole('button',{name:'Friend Activity'});
  const next=card.querySelector<HTMLElement>('[data-activity-friend="102"]')!;
  const images=Array.from(next.querySelectorAll<HTMLImageElement>('img[data-warming]'));
  const press=()=>fireEvent(card,new CustomEvent('vgp_onbuttondown',{bubbles:true,detail:{button:6}}));
  expect(images).toHaveLength(2);expect(next.hidden).toBe(true);
  press();
  for(const img of images){
   expect(next.hidden).toBe(true);
   img.decode=vi.fn().mockResolvedValue(undefined);
   await act(async()=>{fireEvent.load(img);});
  }
  expect(next.getAttribute('aria-hidden')).toBe('false');
  press();press();expect(next.querySelector('img')).toBe(images[0]);
 }finally{state.friends=[];}
});
