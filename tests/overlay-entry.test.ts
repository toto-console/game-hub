import {OVERLAY_COMPOSITION} from '../src/overlay-compatibility';
import {afterEach,expect,it,vi} from 'vitest';
import {createControlCenter,type CenterWindow} from '../src/control-center-entry';
import type {PatchFunction} from '../src/social-entry';
const original=Symbol('original');
const patch:PatchFunction=(target,key,fn)=>{const object=target as Record<string,Function>,before=object[key];object[key]=function(...args:unknown[]){const result=fn(args);return result===original?before.apply(this,args):result;};return {unpatch(){object[key]=before;}};};
const stores:ReturnType<typeof createControlCenter>[]=[];
function setup(overlay=true){
 const native=vi.fn(),add=vi.fn(),remove=vi.fn(),unsubscribe=vi.fn();let activated:((pid:number,app:number,active:boolean,userInitiated:boolean)=>void)|undefined;
 const windowInstance:CenterWindow={BrowserWindow:window,LocationPathName:overlay?'/apprunning':'/library/home',params:{appid:750920,browserInfo:{m_unPID:42}},MainRunningAppID:overlay?750920:undefined,BCanNavigate:()=>true,IsGamepadUIOverlayWindow:()=>overlay,MenuStore:{OpenSideMenu:native,CloseSideMenus:vi.fn()},CompositionStateStore:{AddMinimumCompositionStateRequest:add,RemoveMinimumCompositionStateRequest:remove}};
 windowInstance.MenuStore.ToggleSideMenu=function(n,force){if(force!==false)this.OpenSideMenu(n);};
 const store=createControlCenter(windowInstance,patch,original,()=>true,undefined,overlay?{mode:OVERLAY_COMPOSITION,subscribe:fn=>{activated=fn;return unsubscribe;}}:undefined);stores.push(store);store.mount(document);
 return {store,windowInstance,native,add,remove,unsubscribe,activate:(pid:number,app:number,active:boolean,userInitiated=true)=>activated?.(pid,app,active,userInitiated)};
}
afterEach(()=>{stores.splice(0).forEach(s=>s.dispose());document.head.innerHTML='';document.body.innerHTML='';vi.restoreAllMocks();});
it('permits a foreground desktop fallback without acquiring overlay composition',()=>{
 const x=setup(false);x.windowInstance.MainRunningAppID=42;x.windowInstance.LocationPathName='/apprunning';
 vi.spyOn(document,'hasFocus').mockReturnValue(false);expect(x.store.showDesktopFallback()).toBe(false);
 vi.mocked(document.hasFocus).mockReturnValue(true);expect(x.store.show()).toBe(false);expect(x.store.showDesktopFallback()).toBe(true);expect(x.add).not.toHaveBeenCalled();
});
it('toggles the same menu request and releases composition only after modal removal',()=>{
 const x=setup();x.windowInstance.MenuStore.OpenSideMenu(1);expect(x.store.getSnapshot()).toBe(true);expect(x.native).not.toHaveBeenCalled();x.store.show();expect(x.add).toHaveBeenCalledTimes(1);
 x.windowInstance.MenuStore.OpenSideMenu(1);expect(x.store.getSnapshot()).toBe(false);expect(x.remove).not.toHaveBeenCalled();x.store.modalClosed();x.store.modalClosed();expect(x.remove).toHaveBeenCalledTimes(1);
});
it('keeps the explicit native recovery and restores the instance method on unload',()=>{
 const x=setup();x.store.show();x.store.native();expect(x.native).toHaveBeenCalledWith(1);x.store.modalClosed();x.store.show();x.store.dispose();expect(x.remove).toHaveBeenCalledTimes(2);expect(x.unsubscribe).toHaveBeenCalledTimes(1);expect(x.windowInstance.MenuStore.OpenSideMenu).toBe(x.native);
});
it('ignores other games and closes only its own deactivated overlay',()=>{
 const x=setup();x.store.show();x.activate(42,750920,false,false);expect(x.store.getSnapshot()).toBe(true);x.activate(43,750920,false);expect(x.store.getSnapshot()).toBe(true);x.activate(42,750920,false);expect(x.store.getSnapshot()).toBe(false);x.store.modalClosed();expect(x.remove).toHaveBeenCalledTimes(1);
});
it('leaves unsupported routes native and preserves the main-window path',()=>{
 const x=setup();x.windowInstance.LocationPathName='/steamweb';x.windowInstance.MenuStore.OpenSideMenu(1);expect(x.native).toHaveBeenCalledWith(1);expect(x.add).not.toHaveBeenCalled();x.store.dispose();const main=setup(false);main.windowInstance.MenuStore.OpenSideMenu(1);expect(main.store.getSnapshot()).toBe(true);expect(main.add).not.toHaveBeenCalled();expect(main.store.owns(document.implementation.createHTMLDocument())).toBe(false);
});

it('ignores native forced-open focus restoration while allowing the next Guide toggle',()=>{
 const x=setup();x.windowInstance.MenuStore.ToggleSideMenu!(1);
 expect(x.store.getSnapshot()).toBe(true);
 x.windowInstance.MenuStore.ToggleSideMenu!(1,true);
 expect(x.store.getSnapshot()).toBe(true);
 x.windowInstance.MenuStore.ToggleSideMenu!(1);
 expect(x.store.getSnapshot()).toBe(false);x.store.modalClosed();
 x.windowInstance.MenuStore.ToggleSideMenu!(1,true);
 expect(x.store.getSnapshot()).toBe(false);
 x.windowInstance.MenuStore.ToggleSideMenu!(1);
 expect(x.store.getSnapshot()).toBe(true);expect(x.native).not.toHaveBeenCalled();
});

it('retains modal/composition ownership until the registered exit transition completes',()=>{
 const x=setup(),exit=vi.fn();const stop=x.store.setExitTransition(exit);x.store.show();x.windowInstance.MenuStore.OpenSideMenu(1);
 expect(exit).toHaveBeenCalledWith(true);expect(x.store.getSnapshot()).toBe(true);expect(x.remove).not.toHaveBeenCalled();
 x.store.close();expect(x.remove).not.toHaveBeenCalled();x.store.modalClosed();expect(x.remove).toHaveBeenCalledTimes(1);stop();
});
it('native handoff bypasses decorative closing motion',()=>{
 const x=setup(),exit=vi.fn();x.store.setExitTransition(exit);x.store.show();x.store.native();expect(exit).not.toHaveBeenCalled();expect(x.store.getSnapshot()).toBe(false);expect(x.native).toHaveBeenCalledOnce();
});

it('expires close restoration suppression so later native open requests work',()=>{
 vi.useFakeTimers();try{
  const x=setup();x.store.show();x.store.close();x.store.modalClosed();
  x.windowInstance.MenuStore.ToggleSideMenu!(1,true);expect(x.store.getSnapshot()).toBe(false);
  vi.advanceTimersByTime(750);
  x.windowInstance.MenuStore.ToggleSideMenu!(1,true);expect(x.store.getSnapshot()).toBe(true);
 }finally{vi.useRealTimers();}
});

it('routes normal QAM requests into the center but preserves explicit native handoff',()=>{
 const x=setup(false);x.windowInstance.MenuStore.OpenSideMenu(2);
 expect(x.store.getSnapshot()).toBe(true);expect(x.native).not.toHaveBeenCalled();
 x.store.close(false);x.store.runNative(()=>x.windowInstance.MenuStore.OpenSideMenu(2));
 expect(x.native).toHaveBeenCalledWith(2);expect(x.store.getSnapshot()).toBe(false);
 x.windowInstance.MenuStore.OpenSideMenu(2);expect(x.store.getSnapshot()).toBe(true);
});
it('native bypass expires even when a native action throws',()=>{
 const x=setup(false);expect(()=>x.store.runNative(()=>{throw Error('failed');})).toThrow();
 x.windowInstance.MenuStore.OpenSideMenu(2);expect(x.store.getSnapshot()).toBe(true);expect(x.native).not.toHaveBeenCalled();
});

it('retains Decky and Friends adapters rather than trapping optional plugin settings',()=>{
 const x=setup(false);
 for(const tab of [999,3]){x.windowInstance.MenuStore.GetQuickAccessTab=()=>tab;x.windowInstance.MenuStore.OpenSideMenu(2);}
 expect(x.native).toHaveBeenCalledTimes(2);expect(x.store.getSnapshot()).toBe(false);
});

it('recovers activation subscription after the overlay bridge becomes ready and never intercepts early',()=>{
 const x=setup();x.store.dispose();let available=false;const stop=vi.fn(),subscribe=vi.fn(()=>{if(!available)throw Error('not ready');return stop;});
 const store=createControlCenter(x.windowInstance,patch,original,()=>true,undefined,{mode:OVERLAY_COMPOSITION,subscribe});stores.push(store);
 expect(()=>store.mount(document)).not.toThrow();
 x.windowInstance.MenuStore.OpenSideMenu(1);expect(x.native).toHaveBeenCalledOnce();expect(store.diagnostic().lastResult).toBe('overlay-activation-unavailable');
 available=true;x.windowInstance.MenuStore.OpenSideMenu(1);expect(store.getSnapshot()).toBe(true);expect(x.native).toHaveBeenCalledOnce();
 expect(store.diagnostic().lastAction).toBe('native-menu-request');expect(store.diagnostic().lastResult).toBe('opened');
 store.close();store.modalClosed();store.show();expect(subscribe).toHaveBeenCalledTimes(3);store.dispose();expect(stop).toHaveBeenCalledOnce();
});
it('reports absent integration and leaves the native menu usable',()=>{
 const x=setup();x.store.dispose();const store=createControlCenter(x.windowInstance,patch,original,()=>true);stores.push(store);store.mount(document);
 x.windowInstance.MenuStore.OpenSideMenu(1);expect(store.getSnapshot()).toBe(false);expect(x.native).toHaveBeenCalledOnce();expect(store.diagnostic().reason).toBe('overlay-activation-unavailable');store.native();expect(x.native).toHaveBeenCalledTimes(2);
});
it('cleans up and remounts after overlay disappearance without accumulating subscriptions',()=>{
 const x=setup();x.store.dispose();const stop=vi.fn(),subscribe=vi.fn(()=>stop);
 const store=createControlCenter(x.windowInstance,patch,original,()=>true,undefined,{mode:OVERLAY_COMPOSITION,subscribe});stores.push(store);
 const unmount=store.mount(document);store.show();unmount();expect(stop).toHaveBeenCalledOnce();
 x.windowInstance.MenuStore.OpenSideMenu(1);expect(x.native).toHaveBeenCalledOnce();
 const remount=store.mount(document);store.show();expect(store.getSnapshot()).toBe(true);remount();expect(stop).toHaveBeenCalledTimes(2);
});
it('does not require a particular controller or launcher when Steam exposes a valid overlay',()=>{
 const x=setup();x.windowInstance.params!.gameid='shortcut identifier never exported';x.windowInstance.MenuStore.OpenSideMenu(1);
 expect(x.store.getSnapshot()).toBe(true);expect(JSON.stringify(x.store.diagnostic())).not.toContain('shortcut');
 x.store.close();x.store.modalClosed(); // A reconnected controller produces the same native menu request.
 x.windowInstance.MenuStore.OpenSideMenu(1);expect(x.store.getSnapshot()).toBe(true);
});

it('survives missing composition methods then uses real methods after they become ready',()=>{
 const x=setup();const composition=x.windowInstance.CompositionStateStore;x.windowInstance.CompositionStateStore=undefined;
 x.windowInstance.MenuStore.OpenSideMenu(1);expect(x.native).toHaveBeenCalledOnce();expect(x.store.diagnostic().reason).toBe('overlay-composition-unavailable');
 x.windowInstance.CompositionStateStore=composition;x.windowInstance.MenuStore.OpenSideMenu(1);expect(x.store.getSnapshot()).toBe(true);expect(x.add).toHaveBeenCalledWith(2,'Game Hub Control Center');
 x.store.close();x.store.modalClosed();expect(x.remove).toHaveBeenCalledWith(2,'Game Hub Control Center');
});
it('keeps cleanup failures from escaping into Steam during a game transition',()=>{
 const x=setup();vi.spyOn(console,'error').mockImplementation(()=>{});x.store.show();x.remove.mockImplementation(()=>{throw Error('window gone');});x.unsubscribe.mockImplementation(()=>{throw Error('bridge gone');});
 expect(()=>x.store.dispose()).not.toThrow();expect(x.windowInstance.MenuStore.OpenSideMenu).toBe(x.native);
});

it('falls back to native Steam on a render failure and does not claim the center is ready',()=>{
 const x=setup();x.store.show();expect(()=>x.store.fail()).not.toThrow();expect(x.native).toHaveBeenCalledOnce();expect(x.store.getSnapshot()).toBe(false);expect(x.store.diagnostic().lastResult).toBe('render-failed');
 x.windowInstance.MenuStore.OpenSideMenu(1);expect(x.native).toHaveBeenCalledTimes(2);
});

it.each([true,false])('opens Guide on the Game Hub game menu with a running game (overlay %s)',overlay=>{
 const x=setup(overlay);x.windowInstance.MainRunningAppID=750920;x.windowInstance.LocationPathName='/game-hub/post-game/750920';
 x.windowInstance.MenuStore.OpenSideMenu(1);
 expect(x.store.getSnapshot()).toBe(true);expect(x.native).not.toHaveBeenCalled();
});
