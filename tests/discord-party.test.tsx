import {act,cleanup,render,screen,fireEvent} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {PartyView} from '../src/PartyView';
import {browserControls} from '../preview/controls';
import {useDiscordParty} from '../src/discord-party';
import {parseDiscordState,steamcordCall} from '../src/steamcord-adapter';
import type {SocialBridge} from '../src/model';

const menu=vi.hoisted(()=>vi.fn());
vi.mock('@decky/ui',()=>({Menu:'div',MenuItem:'button',showContextMenu:menu}));
vi.mock('../src/discord-party',()=>({useDiscordParty:vi.fn()}));
vi.mock('../src/steamcord-adapter',async importOriginal=>({
 ...await importOriginal<typeof import('../src/steamcord-adapter')>(),
 steamcordCall:vi.fn()
}));
afterEach(cleanup);
it('shows the Discord roster and follows membership changes without leaving the call',()=>{
 const base={loaded:true,logged_in:true,me:{id:'1',username:'Owner'}};
 const users=[base.me,{id:'2',username:'Guest',activity:{type:0,name:'Portal 2'},is_speaking:true}];
 const setUsers=(members:typeof users)=>vi.mocked(useDiscordParty).mockReturnValue(parseDiscordState({...base,vc:{channel_id:'7',channel_name:'Voice lounge',users:members}}));
 const props={bridge:{} as SocialBridge,controls:browserControls,registerBack:()=>{},onParent:()=>{},onMessage:()=>{},liveFriends:false,onGroupMessage:()=>{}};
 setUsers(users);
 const view=render(<PartyView {...props}/>);
 expect(screen.getByText('2 connected participants')).toBeTruthy();
 expect(screen.getByText('Guest')).toBeTruthy();
 expect(screen.getByText('Playing Portal 2')).toBeTruthy();
 const avatar=view.container.querySelector('.gbs-party-avatar[data-speaking=true]');
 expect(avatar).toBeTruthy();
 setUsers([base.me,{...users[1],is_speaking:false}]);view.rerender(<PartyView {...props}/>);
 expect(avatar?.getAttribute('data-speaking')).toBe('false');
 expect(screen.queryByText('Connected')).toBeNull();
 expect(screen.queryByText('Speaking')).toBeNull();
 setUsers([base.me]);view.rerender(<PartyView {...props}/>);
 expect(screen.queryByText('Guest')).toBeNull();
 fireEvent.click(screen.getByText('All parties'));
 fireEvent.click(screen.getByText('Voice lounge · 1 connected'));
 expect(screen.getByText('1 connected participant')).toBeTruthy();
});

it('reads activity from a voice participant profile outside the friends list',async()=>{
 vi.mocked(steamcordCall).mockImplementation(async(method,id)=>{
  if(method==='get_profile'&&id==='42')return {id,activity:{type:0,name:'Portal 2'}};
  throw Error('No profile available');
 });
 vi.mocked(useDiscordParty).mockReturnValue(parseDiscordState({loaded:true,logged_in:true,
  me:{id:'1',username:'Owner'},vc:{channel_id:'7',users:[{id:'42',username:'Server member'}]}}));
 render(<PartyView bridge={{} as SocialBridge} controls={browserControls} registerBack={()=>{}}
  onParent={()=>{}} onMessage={()=>{}} liveFriends={false} onGroupMessage={()=>{}}/>);
 expect(await screen.findByText('Playing Portal 2')).toBeTruthy();
});

it('opens personal call controls on Select or Start only from the local row',async()=>{
 vi.mocked(steamcordCall).mockImplementation(async(method,id)=>method==='get_profile'?{id,username:'discord_handle',global_name:'Discord display name'}:undefined);
 vi.mocked(useDiscordParty).mockReturnValue(parseDiscordState({loaded:true,logged_in:true,
  me:{id:'1',username:'Owner'},vc:{channel_id:'7',users:[{id:'1',username:'Owner'}]}}));
 render(<PartyView bridge={{} as SocialBridge} controls={browserControls} registerBack={()=>{}}
  onParent={()=>{}} onMessage={()=>{}} liveFriends={false} onGroupMessage={()=>{}}/>);
 const row=screen.getByText(/Owner · You/).closest('button')!;
 expect(screen.queryByText('Mute microphone')).toBeNull();
 fireEvent.click(row);
 fireEvent(row,new CustomEvent('vgp_onmenu',{bubbles:true,cancelable:true,detail:{}}));
 expect(menu).toHaveBeenCalledTimes(2);
 for(const [popup,anchor] of menu.mock.calls){
  expect(anchor).toBe(row);
  expect(popup.props.children[1].props.children).toBe('Mute microphone');
  expect(popup.props.children[0].props.children.join('')).toMatch(/In-game speaker overlay/);
 }
 await act(async()=>menu.mock.calls[1][0].props.children[2].props.onSelected());
 expect(await screen.findByText('@discord_handle')).toBeTruthy();
 expect(screen.getByText('Discord display name · You')).toBeTruthy();
 fireEvent.click(screen.getByText('Back to participants'));
 expect(screen.getByText(/Owner · You/)).toBeTruthy();
});
