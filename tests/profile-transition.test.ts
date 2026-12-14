// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://steamcommunity.com/id/test/","pretendToBeVisual":true}
import {readFileSync} from 'node:fs';
import {expect,it,vi} from 'vitest';

it('keeps the same overview through cancellation and ignores late editor readiness',()=>{
 document.body.innerHTML='<section><nav><a class="btn_profile_action" href="/id/test/edit/info">Edit Profile</a></nav><div>Most played</div></section>';
 const shell=document.querySelector('section')!,tabs=document.querySelector('nav')!,edit=tabs.querySelector('a')!;
 const stats=shell.lastChild;
 const ready:VoidFunction[]=[];
 const enter=vi.fn(),dispose=vi.fn();
 const install=(_:unknown,css:string,host:any)=>{
  host.win.__ghEditor={enter,dispose};
  ready.push(host.ready);
  return {applied:true};
 };
 const connect=new Function('installProfileEditor','gameHubEditorCSS',readFileSync('store-theme/profile-transition.js','utf8')+'\nreturn connectProfileEditor;')(install,'');
 const cleanup=connect({doc:document,win:window,shell,tabs,axis:{stop:vi.fn()},options:()=>({motion:false})});
 const frames:FrameRequestCallback[]=[];
 const raf=vi.spyOn(window,'requestAnimationFrame').mockImplementation(fn=>frames.push(fn));
 const back=()=>window.dispatchEvent(new CustomEvent('vgp_oncancel',{cancelable:true}));
 const load=()=>{
  edit.click();
  const f=document.querySelector('iframe')!;
  f.contentWindow!.focus=vi.fn();
  f.dispatchEvent(new Event('load'));
  return f;
 };
 try{
  const first=load();
  expect(first.style.opacity).toBe('0');
  back();
  expect(first.isConnected).toBe(false);
  const second=load();
  ready[0]();
  expect(frames).toHaveLength(0);
  ready[1]();
  frames.shift()!(0);
  expect(enter).toHaveBeenCalledOnce();
  expect(second.style.opacity).toBe('1');
  expect(shell.lastChild).toBe(stats);
  expect(shell.inert).toBe(true);
 }finally{cleanup();raf.mockRestore()}
 expect(document.activeElement).toBe(edit);
 expect(shell.inert).toBe(false);
 expect(document.querySelector('iframe')).toBeNull();
});
