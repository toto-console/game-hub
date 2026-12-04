import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {SteamcordQuickMenu} from '../src/SteamcordQuickMenu';
import {browserControls} from '../preview/controls';
import {steamcordCall} from '../src/steamcord-adapter';

vi.mock('../src/steamcord-adapter',async original=>({
 ...await original<typeof import('../src/steamcord-adapter')>(),
 steamcordAvailable:()=>true,steamcordCall:vi.fn(),subscribeSteamcord:()=>()=>{}
}));
afterEach(cleanup);
function openMenu(fullscreen?:()=>void){
 let muted=false;
 vi.mocked(steamcordCall).mockImplementation(async(method,id,value)=>{
  switch(method){
   case 'get_state':return {loaded:true,logged_in:true,me:{id:'1',username:'Me'},vc:{channel_id:'7',users:[{id:'2',username:'Guest'}]}};
   case 'get_dm_channels':return [{id:'8',name:'Guest'}];
   case 'get_messages':return [];
   case 'get_profile':return {id,username:'discord_guest',global_name:'Discord Guest',bio:'Playing Portal'};
   case 'get_local_mute':return muted;
   case 'set_local_mute':muted=value===true;return true;
  }
 });
 render(<SteamcordQuickMenu fullscreen={fullscreen} controls={browserControls} drafts={new Map()} native={()=>{}} rail={()=>{}}/>);
}
it('opens the composer separately from the scrollable history and keyboard editing preserves the draft',async()=>{
 openMenu();fireEvent.click(await screen.findByText('Direct Messages'));fireEvent.click(await screen.findByText('Guest'));
 const input=await screen.findByRole('textbox');
 expect(input.closest('.sc-body')).toBeNull();
 fireEvent.click(input);expect(screen.getByRole('group',{name:'Chat keyboard'})).toBeTruthy();
 fireEvent.change(input,{target:{value:'Draft'}});
 fireEvent.keyDown(input,{key:'Escape'});
 expect((input as HTMLInputElement).value).toBe('Draft');
 expect((screen.getByText('Send').closest('button') as HTMLButtonElement).disabled).toBe(false);
});
it('opens a participant profile and applies mute only to the selected listener',async()=>{
 openMenu();fireEvent.click(await screen.findByText('Current Discord Call'));fireEvent.click(await screen.findByRole('button',{name:'Guest'}));
 expect(await screen.findByText('@discord_guest')).toBeTruthy();
 expect(await screen.findByText('Playing Portal')).toBeTruthy();
 fireEvent.click(await screen.findByText('Mute player for me'));
 await waitFor(()=>expect(screen.getByText('Unmute player')).toBeTruthy());
 expect(steamcordCall).toHaveBeenCalledWith('set_local_mute','2',true);
 fireEvent.click(screen.getByText('Back'));expect(await screen.findByRole('button',{name:'Guest'})).toBeTruthy();
});

it('opens fullscreen Discord only when its menu entry is activated',async()=>{
 const fullscreen=vi.fn();openMenu(fullscreen);
 const button=await screen.findByRole('button',{name:'Open fullscreen Discord'});
 fireEvent.focus(button);expect(fullscreen).not.toHaveBeenCalled();
 fireEvent.click(button);expect(fullscreen).toHaveBeenCalledTimes(1);
});
