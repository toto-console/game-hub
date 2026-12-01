import {Router} from '@decky/ui';
import {launchGameId} from './home/launch-id';

const origins=new WeakMap<Document,number>();
export function rememberHomeGame(doc:Document|undefined,appid:number|undefined){
 if(doc&&appid)origins.set(doc,appid);
}
export function resumeRunningGame(doc:Document,requested?:number){
 const owner=Router.WindowStore?.SteamUIWindows.find(w=>w.BrowserWindow?.document===doc) as any;
 const games=Router.RunningApps??[];
 const id=requested??origins.get(doc)??owner?.params?.appid??Router.MainRunningApp?.appid??(games.length===1?games[0].appid:undefined);
 const game=games.find(a=>Number(a.appid)===Number(id));
 if(!game){origins.delete(doc);return false;}
 const details=(window as any).appStore?.GetAppOverviewByAppID(Number(id));
 const gameid=launchGameId({...details,appid:Number(id),gameid:(game as any).gameid,app_type:details?.app_type??(game as any).app_type});
 const client=(window as any).SteamClient;
 if(!gameid||!client?.Apps?.RaiseWindowForGame)return false;
 if(owner?.IsGamepadUIOverlayWindow?.()&&Number(owner.params?.appid)===Number(id)){
  owner.NavigateToRunningApp?.();
  client.Overlay?.SetOverlayState?.(gameid,0);
 }
 client.Apps.RaiseWindowForGame(gameid);
 return true;
}
