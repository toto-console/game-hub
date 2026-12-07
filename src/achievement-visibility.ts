import {useSyncExternalStore} from 'react';
import type {Achievement} from './game-adapter';

const key='gamehub.revealHiddenAchievements';
const listeners=new Set<()=>void>();
let revealed=false;
try{revealed=localStorage.getItem(key)==='true'}catch{/* Session preference only. */}
const subscribe=(listener:()=>void)=>{listeners.add(listener);return ()=>{listeners.delete(listener)}};
export function useRevealHidden(){return useSyncExternalStore(subscribe,()=>revealed)}
export function setRevealHidden(value:boolean){
 revealed=value;
 try{localStorage.setItem(key,String(value))}catch{/* Session preference only. */}
 listeners.forEach(notify=>notify());
}
export function visibleAchievement<T extends Achievement>(a:T,reveal:boolean):T{
 return reveal&&a.hidden&&a.secret?{...a,...a.secret}:a;
}
