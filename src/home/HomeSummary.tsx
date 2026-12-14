import {TrophyArt} from '../TrophyArt';
import {useEffect,useState} from 'react';
import {MdEmojiEvents,MdSportsEsports} from 'react-icons/md';
import {callable} from '@decky/api';
import {useAchievements} from './upstream/gameinfo';
import type {App} from './upstream/steam';
import type {SystemData} from './welcome-data';

const tiers=['Platinum','Gold','Silver','Bronze'];
export {TrophyArt} from '../TrophyArt';

export function HomeTrophies({app}:{app:App}){
 const result=useAchievements(app);
 const stats=result.state==='done'?result.value:null;
 return <><span className="gh-summary-heading"><MdEmojiEvents aria-hidden="true" color="white"/>Trophies
 <span className="gh-summary-count">Total: {stats?stats.done+stats.medals[0]:'—'}</span></span>
 <span className="gh-summary-medals">{tiers.map((name,i)=><span key={name} title={name} aria-label={name+' trophies: '+(stats?.medals[i]??'unavailable')}><TrophyArt tier={i}/>{stats?.medals[i]??'—'}</span>)}</span></>;
}

const system=callable<[],SystemData>('welcome_system');
let cached:SystemData|undefined,at=0,pending:Promise<SystemData>|undefined;
function devices(){
 if(cached&&Date.now()-at<15000)return Promise.resolve(cached);
 return pending??=system().then(value=>{at=Date.now();cached=value;return value}).finally(()=>{pending=undefined});
}
export function HomeController(){
 const [device,setDevice]=useState(cached?.controllers?.[0]);
 const [pad,setPad]=useState(false);
 useEffect(()=>{let live=true;const refresh=()=>{if(document.hidden)return;
  setPad(Array.from(navigator.getGamepads?.()??[]).some(p=>p?.connected));
  void devices().then(result=>{if(live)setDevice(result.controllers?.[0])}).catch(()=>{});
 };refresh();const timer=setInterval(refresh,15000);return()=>{live=false;clearInterval(timer)}},[]);
 return <><span className="gh-device-ring" data-connected={!!device||pad}><MdSportsEsports/></span>
 <span>{device?'Controller '+device.index:'Controller'}<small>{device?.wired?'Wired connection':device?.level?'Battery: '+device.level:pad||device?'Controller connected':'Connect a controller'}</small></span></>;
}
