import {Router} from '@decky/ui';
import {rememberWelcome} from './welcome-layout';
import {clearHomeHubReturn} from './home-hub-data';

export function homeHistory(){
 try{return (Router?.WindowStore?.GamepadUIMainWindowInstance as any)?.m_history}catch{return undefined}
}
function owner(){return String((window as any).App?.m_CurrentUser?.strSteamID??'')}

export type StoreOrigin={part:'tile'|'brand'|'card';path?:string;left?:number};
let pending:{origin:StoreOrigin;account:string;key?:string}|undefined;
export function rememberStore(origin:StoreOrigin){
 rememberWelcome(undefined);
 clearHomeHubReturn();
 pending={origin,account:owner(),key:homeHistory()?.location?.key};
}
export function storeReturn(){
 const key=homeHistory()?.location?.key;
 if(pending&&pending.account===owner()&&(!pending.key||!key||pending.key===key))return pending.origin;
}
export function clearStoreReturn(){pending=undefined}
