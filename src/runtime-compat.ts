import {createElement,isValidElement} from 'react';
/** Shape-based adapters for the Steam window registry and Decky's two discovery APIs. */
type SteamWindow = {BrowserWindow?:{document?:Document}};
export function windowForDocument<T extends SteamWindow>(store:{SteamUIWindows?:T[];GamepadUIMainWindowInstance?:T}|undefined,doc?:Document){
 if(!doc)return;
 const main=optional(()=>store?.GamepadUIMainWindowInstance);
 if(optional(()=>main?.BrowserWindow?.document)===doc)return main;
 return optional(()=>store?.SteamUIWindows?.find?.(w=>optional(()=>w?.BrowserWindow?.document)===doc));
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

/** A scope can contain getters for exports that have not initialized yet. */
export function steamExport(match:(v:any)=>boolean,legacy?:Lookup,host:any=window):any{
 const accepts=(v:unknown)=>{try{return !!v&&!!match(v)}catch{return false}};
 for(const resolve of [()=>host.DFL?.findModuleScopeByVar?.(accepts),()=>legacy?.(accepts)]){
  try{
   const scope=resolve();
   if(accepts(scope))return scope;
   if(scope&&typeof scope==='object')for(const key of Object.keys(scope)){
    try{const value=(scope as any)[key];if(accepts(value))return value;}catch{/* Try the next export. */}
   }
  }catch{/* Another resolver may already be ready. */}
 }
}
export function optional<T>(read:()=>T):T|undefined{try{return read()}catch{return undefined}}
export function capabilities(h:any){
 const has=(read:()=>unknown)=>typeof optional(read)==='function';
 const beta=optional(()=>h.settingsStore.settings.bIsInClientBeta);
 return {steamChannel:beta===true?'beta':beta===false?'stable':'unknown',
  capabilities:{
   scopes:has(()=>h.DFL.findModuleScopeByVar),exports:has(()=>h.DFL.findModuleExport),
   backend:has(()=>h.DeckyBackend.call),menu:has(()=>h.DFL.Router.WindowStore.GamepadUIMainWindowInstance.MenuStore.OpenSideMenu),
   overlays:has(()=>h.DFL.Router.WindowStore.GetOverlayInstances),raiseGame:has(()=>h.SteamClient.Apps.RaiseWindowForGame),
   navigation:has(()=>h.FocusNavController.DispatchVirtualButtonClick),gamepads:has(()=>h.navigator.getGamepads),
   audioLoader:optional(()=>h.DeckyPluginLoader.plugins.some((p:any)=>p.name==='Audio Loader'&&typeof p.onDismount==='function'))===true,
   blur:optional(()=>h.CSS.supports('backdrop-filter','blur(1px)'))===true,
   resize:has(()=>h.ResizeObserver)
  }};
}
