import {DialogButton,ModalRoot,showModal} from '@decky/ui';
import {focusControl} from '../navigation';
import type {LibraryApp} from '../library-data';
import type {Achievements} from './upstream/gameinfo';
import type {resolveActivity} from './activity-manager';

export function openActivity(anchor:HTMLElement|null,app:LibraryApp,a:ReturnType<typeof resolveActivity>,stats?:Achievements|null){
 const close=()=>{modal.Close();requestAnimationFrame(()=>{if(anchor?.isConnected)focusControl(anchor)})};
 const note=!a.available?'Check Steam for access and platform requirements.':a.remote?'Installed on another device. Use Steam for remote play or install locally.':a.action.kind==='downloads'?a.action.label:a.action.kind==='install'?'Install this game in Steam to play.':
  a.resume?'Resume Game returns to the running game.':a.running?'Return to your game through Steam.':
  'Play Game starts the game normally. Choose your save in the game.';
 const modal=showModal(<ModalRoot bHideCloseIcon onCancel={close} className="gh-activity-modal">
  <section className="gh-activity-sheet">
   <style>{`
    .gh-activity-modal,.gh-activity-modal .DialogContent_InnerWidth{background:transparent!important;padding:0!important;box-shadow:none!important;border:none!important;width:auto!important}
    .gh-activity-sheet{background:linear-gradient(145deg,#252933,#101319 85%);border:1px solid #ffffff20;border-radius:.8rem;color:white;padding:1.6rem;width:min(31rem,78vw);font-size:1rem;line-height:1.35}
    .gh-activity-sheet h2{font-size:1.65rem;font-weight:400;margin:.4rem 0 1rem}
    .gh-activity-sheet p{color:#ccd4de;margin:.6rem 0 1rem}
    .gh-activity-sheet div{display:flex;justify-content:space-between;border-top:1px solid #ffffff18;padding:.55rem 0}
    .gh-activity-sheet article{display:flex;align-items:center;gap:.7rem;margin:.55rem 0}
    .gh-activity-sheet img{width:2rem;height:2rem}
   `}</style>
   <small>{app.display_name}{a.type&&' · '+a.type}</small>
   <h2>{a.line}</h2>
   {a.observed&&<p>Steam Rich Presence · {new Date(a.observed).toLocaleString()}<br/>Last observed status. Your save may differ.</p>}
   <div>Session<span>{a.running?'Running':'Not running locally'}</span></div>
   {a.date&&!a.line.startsWith('Last played:')&&<div>Last played<span>{a.date}</span></div>}
   {a.minutes&&<div>Playtime<span>{Math.floor(a.minutes/60)}h {a.minutes%60}m</span></div>}
   {stats&&a.options.achievements&&<><div>Achievements<span>{stats.done} / {stats.total}</span></div>
    {!a.options.spoilers&&stats.recent.slice(0,2).map((m,i)=><article key={i}>{m.image&&<img src={m.image} alt=""/>}{m.name}</article>)}</>}
   <p>{note}</p>
   <DialogButton onClick={close}>Back</DialogButton>
  </section>
 </ModalRoot>,anchor?.ownerDocument.defaultView??window,{bNeverPopOut:true,bHideActionIcons:true,strTitle:'Activity Details'});
}