import {findModuleExport} from '@decky/ui';
import {ownedProduct,requestFreeLicense} from './store-account';

type Folder={nFolderIndex:number;strUserLabel?:string;strDriveName?:string;nCapacity:number;nFreeSpace:number;bIsDefaultFolder:boolean;bIsMounted:boolean};
export function installFolders():Folder[]{
 return Array.from((window as any).installFolderStore?.MountedInstallFolders??[]).filter((f:any)=>f?.bIsMounted&&Number.isInteger(f.nFolderIndex)) as Folder[];
}
function discover(test:(v:any)=>boolean):any{
 try{
  const scope=(window as any).DFL?.findModuleScopeByVar?.(test);
  return Object.values(scope??{}).find(test)??findModuleExport(test);
 }catch{return undefined}
}
export async function installFreeGame(id:number,folder:number|undefined,current:()=>boolean,status:(s:string)=>void,added:()=>void=()=>{}){
 const host=window as any,api=host.SteamClient?.Installs;
 const manager=discover(v=>typeof v?.InstallApp==='function'&&typeof v?.GetInstallManager==='function');
 const states=discover(v=>typeof v?.k_EInstallMgrStateShowConfig==='number');
 if(!api?.OpenInstallWizard)throw Error('This Steam client does not expose local installation.');
 const active=manager?.GetInstallManager();
 const terminal=states&&[states.k_EInstallMgrStateNone,states.k_EInstallMgrStateCanceled,states.k_EInstallMgrStateComplete,states.k_EInstallMgrStateFailed];
 if(!current()||(active&&!terminal?.includes(active.eInstallState)))throw Error('Finish the current Steam installation dialog and try again.');
 status('Checking library access…');
 if(!await ownedProduct(id)){
  if(!current())return;
  status('Acquiring free license…');
  await requestFreeLicense(id);
  if(current())added();
 }
 if(!current())return;
 const drive=installFolders().find(f=>f.nFolderIndex===folder);
 if(folder!==undefined&&!drive)throw Error('The selected Steam library is no longer mounted.');
 status('Preparing installation…');
 // Only configure a single matching app in Steam’s storage stage. Steam owns all other stages.
 let sub:any,configured=false;
 const stop=()=>sub?.unregister?.();
 if(drive&&states&&api.RegisterForShowInstallWizard&&api.SetInstallFolder&&api.ContinueInstall){
  sub=api.RegisterForShowInstallWizard(async(info:any)=>{
   if(!current()||[states.k_EInstallMgrStateNone,states.k_EInstallMgrStateFailed,states.k_EInstallMgrStateCanceled,states.k_EInstallMgrStateComplete].includes(info?.eInstallState)){stop();return}
   if(configured||info?.eInstallState!==states.k_EInstallMgrStateShowConfig||info.rgApps?.length!==1||info.rgApps[0].nAppID!==id)return;
   configured=true;
   try{
    if(info.iUnmountedFolder>=0||info.strPeerContentServer||!info.bCanChangeInstallFolder||!drive.bIsMounted)return;
    const result=await api.SetInstallFolder(drive.nFolderIndex);
    if(!current()||result?.eInstallState!==states.k_EInstallMgrStateShowConfig||result.iInstallFolder!==drive.nFolderIndex||result.rgApps?.length!==1||result.rgApps[0].nAppID!==id)return;
    if(result.nDiskSpaceRequired>=result.nDiskSpaceAvailable){status('Not enough storage. Choose another Steam library.');return}
    await api.ContinueInstall();
   }catch{status('Continue installation in the Steam installation dialog.')}finally{stop()}
  });
 }
 try{if(manager)await manager.InstallApp(id,'0');else await api.OpenInstallWizard([id],'0')}catch(e){stop();throw e}
 return stop;
}
