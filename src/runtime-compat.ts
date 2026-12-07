import {createElement,isValidElement} from 'react';
/** Shape-based adapters for the Steam window registry and Decky's two discovery APIs. */
type SteamWindow = {BrowserWindow?:{document?:Document}};
export function windowForDocument<T extends SteamWindow>(store:{SteamUIWindows?:T[];GamepadUIMainWindowInstance?:T}|undefined,doc?:Document){
 if(!doc)return;
 const main=store?.GamepadUIMainWindowInstance;
 if(main?.BrowserWindow?.document===doc)return main;
 return store?.SteamUIWindows?.find?.(w=>w?.BrowserWindow?.document===doc);
}
type Lookup=(match:(value:any)=>boolean)=>unknown;
export function libraryMenuComponent(modern?:Lookup,legacy?:Lookup){
 const match=(value:any)=>typeof value?.prototype?.render==='function'&&
  (typeof value.prototype.GetTargetApps==='function'||typeof value.prototype.BuildManageSubmenu==='function');
 for(const lookup of [modern,legacy]){
  if(typeof lookup!=='function')continue;
  try{
   const scope=lookup(match);
   if(match(scope))return scope;
   if(scope&&typeof scope==='object'){
    for(const key of Object.keys(scope)){try{const value=(scope as any)[key];if(match(value))return value;}catch{/* Uninitialized ESM export. */}}
   }
  }catch{/* The other discovery API may already be ready. */}
 }
 // Stable's Webpack module keeps the class private and exports a React wrapper.
 // Return the wrapper for React to mount so its context hooks run normally.
 try {
  const scope=legacy?.(value=>typeof value==='function'&&Function.prototype.toString.call(value).includes('.LibraryContextMenu'));
  if(scope&&typeof scope==='object'){
   const wrappers=Object.values(scope).filter(value=>{
    if(typeof value!=='function')return false;
    const source=Function.prototype.toString.call(value);
    return /navigator\s*:/.test(source)&&/instance\s*:/.test(source)&&source.includes('...');
   });
   if(wrappers.length===1){
    const factory=wrappers[0] as (props:any)=>any;
    let original:any, adapted:any;
    return function LegacyGameMenu(props:any){
     // Execute the exported function component during React render with its real contexts.
     const element=factory(props);
     if(!isValidElement(element))return element;
     const type:any=element.type;
     if(typeof type?.prototype?.GetCollectionManagementActions!=='function')return element;
     if(type!==original){
      original=type;
      adapted=class extends type{
       GetCollectionManagementActions(...args:any[]){
        // Steam Stable may throw from its computed userCollections getter while
        // drawing this submenu. Keep the rest of this menu instance usable.
        try{void (window as any).collectionStore?.userCollections;}
        catch{return {rgCanAdd:[],rgCanRemove:[]};}
        return super.GetCollectionManagementActions(...args);
       }
      };
     }
     return createElement(adapted,element.props as any);
    };
   }
  }
 }catch{/* A partially initialized menu module can be retried on next open. */}
}
export type CompatEvent='initializing'|'main-ready'|'overlay-ready'|'route-native'|'route-gamehub'|'game-start'|'game-stop'|'settings-unavailable'|'menu-native'|'menu-fallback'|'home-recovered'|'post-game-return'|'window-bind-failed'|'center-hook-failed'|'route-registration-failed';
const events:{event:CompatEvent;at:number}[]=[];
export function recordCompat(event:CompatEvent){events.push({event,at:Date.now()});if(events.length>48)events.shift();}
export function recentCompat(){return events.slice();}
