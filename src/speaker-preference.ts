import {useSyncExternalStore} from 'react';
const key='gamehub.party.showSpeakers';
const watchers=new Set<()=>void>();
function preference(){try{return localStorage.getItem(key)==='on';}catch{return false;}}
function subscribe(fn:()=>void){watchers.add(fn);return ()=>{watchers.delete(fn);};}
export const useSpeakerPreference=()=>useSyncExternalStore(subscribe,preference);
export function toggleSpeakerPreference(){
 localStorage.setItem(key,preference()?'off':'on');
 watchers.forEach(fn=>fn());
}
