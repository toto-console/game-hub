import {accountOf} from './trophy-ledger';
type Preferences={enabled:boolean;sound:boolean;duration:number};
export function noticePreferences():Preferences{
 try{const p=JSON.parse(localStorage.getItem('gh-trophy-settings:'+accountOf(window))||'{}');return {enabled:p.enabled!==false,sound:p.sound!==false,duration:[4,6,8].includes(p.duration)?p.duration:6};}catch{return {enabled:true,sound:true,duration:6};}
}
export function setNoticePreferences(value:Preferences){try{const account=accountOf(window);if(!account)return false;localStorage.setItem('gh-trophy-settings:'+account,JSON.stringify(value));return true;}catch{return false;}}
