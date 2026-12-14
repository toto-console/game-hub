import {expect,it,vi} from 'vitest';
import {steamExport,capabilities,windowForDocument} from '../src/runtime-compat';
import {expansionStyles} from '../src/focus-motion';
import {loadSettings,saveSettings} from '../src/settings';

it('uses legacy discovery after a failed modern scope and skips uninitialized exports',()=>{
 const service={GetCart:vi.fn()},match=(v:any)=>!!v?.GetCart;
 const legacy=vi.fn(()=>service);
 expect(steamExport(match,legacy,{DFL:{findModuleScopeByVar(){throw Error()}}})).toBe(service);
 const scope={get cold(){throw Error()},service};
 expect(steamExport(match,legacy,{DFL:{findModuleScopeByVar:()=>scope}})).toBe(service);
 expect(legacy).toHaveBeenCalledOnce();
 expect(steamExport(match,undefined,{})).toBeUndefined();
});
it('detects actual channel independently of module generation and missing optional getters',()=>{
 expect(capabilities({settingsStore:{settings:{bIsInClientBeta:false}},DFL:{findModuleScopeByVar(){}}})).toMatchObject({steamChannel:'stable',capabilities:{scopes:true,backend:false}});
 expect(capabilities({get DFL(){throw Error()}}).steamChannel).toBe('unknown');
 const item={BrowserWindow:{document}};
 expect(windowForDocument({SteamUIWindows:[{get BrowserWindow():never{throw Error()}},item]},document)).toBe(item);
});
it('reuses animation slots without writing inline frame styles and removes them on teardown',()=>{
 const a=document.createElement('div'),b=document.createElement('div'),styles=expansionStyles(document);
 const rule=styles.get(a);rule.setProperty('--cc-expand','.6');
 expect(a.hasAttribute('style')).toBe(false);
 styles.release(a);expect(styles.get(b)).toBe(rule);
 expect(rule.getPropertyValue('--cc-expand')).toBe('0');
 styles.dispose();expect(b.hasAttribute('data-gh-expand')).toBe(false);
});
it('preserves existing boolean preferences across schema defaults and a save',()=>{
 const v=loadSettings({getItem:()=>JSON.stringify({motion:false,glassBlur:false,party:'bad'})});
 expect(v).toMatchObject({motion:false,glassBlur:false,party:true});
 saveSettings(v,localStorage);expect(loadSettings(localStorage)).toEqual(v);
});
