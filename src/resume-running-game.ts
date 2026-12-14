import {optional,windowForDocument} from './runtime-compat';
import {Router} from '@decky/ui';
import {launchGameId} from './home/launch-id';

const origins=new WeakMap<Document,number>();
export function rememberHomeGame(doc:Document|undefined,appid:number|undefined){
 if(doc&&appid)origins.set(doc,appid);
}
function runningRecord(id:number){
 return Router.RunningApps?.find(app=>Number(app.appid)===id) ??
   (Number(Router.MainRunningApp?.appid)===id?Router.MainRunningApp:undefined);
}
export function canResumeGame(id:number){
 return !!runningRecord(id) ||
   (window as any).appStore?.GetAppOverviewByAppID(id)?.local_per_client_data?.display_status===4;
}
export function activityGameId(doc:Document,explicit?:number){
 if(explicit)return explicit;
 const remembered=origins.get(doc);
 if(remembered&&canResumeGame(remembered))return remembered;
 const main=Number(Router.MainRunningApp?.appid);
 if(main>0&&canResumeGame(main))return main;
 const games=Router.RunningApps;
 return games?.length===1?Number(games[0].appid)||undefined:undefined;
}
export function resumeRunningGame(doc:Document,requested?:number){
 const router=Router as any;
 const windows=router.WindowStore;
 const owner=optional(()=>windows?.GetWindowInstanceFromWindow?.(doc.defaultView)) ?? windowForDocument<any>(windows,doc);
 const games=Router.RunningApps??[];
 const id=Number(requested??origins.get(doc)??owner?.params?.appid??Router.MainRunningApp?.appid??(games.length===1?games[0].appid:undefined));
 if(!Number.isSafeInteger(id)||id<=0||!canResumeGame(id)){origins.delete(doc);return false;}
 const game=runningRecord(id) as any;
 const details=(window as any).appStore?.GetAppOverviewByAppID(id);
 const gameid=launchGameId({appid:id,app_type:details?.app_type??game?.app_type,
   gameid:game?.gameid??details?.gameid,m_gameid:details?.m_gameid,GetGameID:details?.GetGameID?.bind(details)});
 const client=(window as any).SteamClient;
 if(!gameid||!client?.Apps?.RaiseWindowForGame)return false;
 // Big Picture tracks the selected running app separately from Windows foreground focus.
 optional(()=>router.SetRunningApp?.(id));
 const overlays=optional(()=>new Set<any>(windows?.GetOverlayInstances?.(id)??[]))??new Set<any>();
 if(optional(()=>owner?.IsGamepadUIOverlayWindow?.()&&Number(owner.params?.appid)===id))overlays.add(owner);
 for(const overlay of overlays)optional(()=>overlay.NavigateToRunningApp?.());
 optional(()=>client.Overlay?.SetOverlayState?.(gameid,0));
 client.Apps.RaiseWindowForGame(gameid);
 return true;
}
