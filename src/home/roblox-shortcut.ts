import {callable} from '@decky/api';

export async function refreshRobloxShortcut(host:any, appid:number) {
 const overview=host.appStore?.GetAppOverviewByAppID(appid);
 if(overview?.display_name?.toLowerCase()!=='roblox')return;
 const details=host.appDetailsStore?.GetAppDetails?.(appid);
 const previous=details?.strShortcutExe?.replace(/^"|"$/g,'');
 if(!previous || !previous.toLowerCase().endsWith('\\robloxplayerbeta.exe'))return;
 const current=await callable<[previous:string],string|null>('current_roblox_player')(previous);
 if(!current || current.toLowerCase()===previous.toLowerCase())return;
 const directory=(file:string)=>file.slice(0,file.lastIndexOf('\\'));
 if(details.strShortcutStartDir?.replace(/^"|"$/g,'').toLowerCase()===directory(previous).toLowerCase())
  await host.SteamClient.Apps.SetShortcutStartDir(appid,directory(current));
 await host.SteamClient.Apps.SetShortcutExe(appid,'"'+current+'"');
}
