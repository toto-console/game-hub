import {expect,it,vi} from 'vitest';
import {libraryMenuComponent,windowForDocument} from '../src/runtime-compat';

it('recognizes the main window before Steam publishes the list and distinguishes overlay documents',()=>{
 const main={BrowserWindow:{document}},other={BrowserWindow:{document:document.implementation.createHTMLDocument()}};
 expect(windowForDocument({GamepadUIMainWindowInstance:main},document)).toBe(main);
 expect(windowForDocument({SteamUIWindows:[other]},other.BrowserWindow.document)).toBe(other);
 expect(windowForDocument({},document)).toBeUndefined();
});
it('finds the native menu through either discovery architecture without invoking a component',()=>{
 class Menu {render(){} GetTargetApps(){}}
 const legacy=vi.fn(()=>({default:Menu}));
 expect(libraryMenuComponent(()=>{throw Error('not ready');},legacy)).toBe(Menu);
 expect(libraryMenuComponent(()=>({unrelated:42}),legacy)).toBe(Menu);
 expect(libraryMenuComponent(()=>Menu)).toBe(Menu);
 expect(libraryMenuComponent(()=>({default:class {render(){}}}))).toBeUndefined();
});
it('returns the Stable menu wrapper without invoking React hooks during discovery',()=>{
 const factory=(props:object)=>({navigator:1,instance:2,...props});
 const marker=()=>({LibraryContextMenu:true}).LibraryContextMenu;
 const legacy=(predicate:(value:any)=>boolean)=>predicate(marker)?{factory,marker}:undefined;
 expect(typeof libraryMenuComponent(undefined,legacy)).toBe('function');
 expect(libraryMenuComponent(undefined,predicate=>predicate(marker)?{factory,duplicate:factory}:undefined)).toBeUndefined();
});
