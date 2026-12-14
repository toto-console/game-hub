// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://steamcommunity.com/id/example/edit/info","pretendToBeVisual":true}
import {readFileSync} from 'node:fs';
import {afterEach,expect,it,vi} from 'vitest';

afterEach(()=>{
 (window as any).__ghEditor?.dispose();
 document.body.replaceChildren();
 vi.restoreAllMocks();
 vi.unstubAllGlobals();
});

it('handles Steam browser messages without DOM input, pairs duplicate delivery and releases the bridge',()=>{
 document.body.innerHTML='<div id="ProfileEditShell"><div><nav><a href="/">Back</a><a aria-current="page" href="/id/example/edit/info">General</a><a href="/id/example/edit/avatar">Avatar</a><a href="/id/example/edit/theme">Theme</a><a href="/id/example/edit/settings">Privacy</a></nav><section><input></section></div></div>';
 let listener:(channel:string,value:string)=>void;
 const unregister=vi.fn(),post=vi.fn();
 vi.stubGlobal('SteamClient',{BrowserView:{PostMessageToParent:post,RegisterForMessageFromParent(fn:typeof listener){listener=fn;return {unregister}}}});
 vi.stubGlobal('IntersectionObserver',class {disconnect(){}});
 vi.stubGlobal('matchMedia',()=>({matches:false}));
 const focused=vi.spyOn(document,'hasFocus').mockReturnValue(false);
 vi.spyOn(HTMLElement.prototype,'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
 const frames:FrameRequestCallback[]=[];
 vi.stubGlobal('requestAnimationFrame',(fn:FrameRequestCallback)=>frames.push(fn));
 const flush=()=>frames.splice(0).forEach(fn=>fn(0));
 const script=readFileSync('store-theme/compact-keyboard.js','utf8').replace('export function','function')+'\n'+readFileSync('store-theme/profile-editor.js','utf8');
 new Function('createScrollAxis','followVertical','consoleMotion',script+'\ninstallProfileEditor({enabled:true,motion:false},"")')(()=>({stop(){}}),()=>{},{scrollRate:{y:17}});
 const send=(button:number)=>listener('GamepadInput',JSON.stringify({type:'ForwardedGameEventDetail',data:{event:'vgp_onbuttondown',details:{button,source:1}}}));
 expect(post).toHaveBeenCalledWith('GameHubEditorFocus',location.href);
 (document.activeElement as HTMLElement).blur();
 send(10);flush();
 expect(document.activeElement?.textContent).toBe('Avatar');
 focused.mockReturnValue(true);
 send(10);
 for(const type of ['vgp_onbuttondown','vgp_ondirection'])document.activeElement!.dispatchEvent(new CustomEvent(type,{bubbles:true,detail:{button:10}}));
 flush();
 expect(document.activeElement?.textContent).toBe('Theme');
 send(9);flush();send(9);flush();send(12);flush();
 const field=document.querySelector('input')!;
 expect(field.hasAttribute('data-ghe-target')).toBe(true);
 expect(document.activeElement).not.toBe(field);
 expect(document.querySelector('.gh-chat-keys')).toBeNull();
 send(1);flush();
 expect(document.querySelector('.gh-chat-keys')).toBeTruthy();
 expect(document.activeElement).not.toBe(field);
 expect(document.querySelectorAll('.gh-key-row')).toHaveLength(5);
 send(1);flush();expect(field.value).toBe('q');
 send(4);flush();expect(field.value).toBe('q ');
 send(3);flush();expect(field.value).toBe('q');
 send(2);flush();expect(field.value).toBe('');
 expect(document.querySelector('.gh-chat-keys')).toBeNull();
 expect(post.mock.calls.some(([channel])=>channel.includes('Keyboard'))).toBe(false);
 send(2);flush();
 expect(document.activeElement?.textContent).toBe('General');
 (window as any).__ghEditor.dispose();
 expect(unregister).toHaveBeenCalledOnce();
});