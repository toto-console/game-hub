import {canResumeGame,resumeRunningGame} from './resume-running-game';
import {downloadSource,useDownloadTick} from './downloads-live';
import {useEffect,useState} from 'react';
import {gameAction,openGameDownloads} from './game-action';
import {type LibraryApp} from './library-data';
import {launch,openDetails,openGameHubDetails} from './home/upstream/steam';
import {Button} from './home/upstream/components';
export function useGameAction(app:LibraryApp){
 const read=()=>gameAction(window as any,(window as any).appStore?.GetAppOverviewByAppID(app.appid)??app,canResumeGame(app.appid),downloadSource.getSnapshot());
 const [record,setState]=useState(()=>({id:app.appid,state:read()}));
 useDownloadTick(()=>{const next=read();setState(old=>old.id===app.appid&&JSON.stringify(old.state)===JSON.stringify(next)?old:{id:app.appid,state:next});},[app.appid]);
 return record.id===app.appid?record.state:read();
}
type Props={app:LibraryApp;onFocus?:()=>void;playLabel?:string};
export function GameAction(props:Props){
 const state=useGameAction(props.app);
 return <ResolvedGameAction {...props} state={state}/>;
}
export function ResolvedGameAction({app,onFocus,playLabel,activity=false,resume=false,state}:Props&{activity?:boolean;resume?:boolean;state:ReturnType<typeof gameAction>}){
 const [error,setError]=useState('');
 useEffect(()=>setError(''),[app.appid]);
 const activate=async(anchor:HTMLElement|null)=>{setError('');try{
  const host=window as any,current=host.appStore?.GetAppOverviewByAppID(app.appid)??app;
  const now=gameAction(host,current,canResumeGame(app.appid));
  if(activity&&state.kind==='details'){openDetails(current);return}
  if(activity&&state.kind==='running'&&now.kind!=='running')throw Error('This session has ended.');
  if(now.kind==='downloads')openGameDownloads(app.appid,anchor as HTMLElement);
  else if(now.kind==='install'){
   if(!anchor?.closest('.gh-post-game,.gh-library-detail'))openGameHubDetails(app);
   if(typeof host.SteamClient?.Installs?.OpenInstallWizard!=='function')throw Error('Steam install dialog is unavailable.');
   await host.SteamClient.Installs.OpenInstallWizard([app.appid], '0');
  }
  else if(now.kind==='running'){if(activity&&!resume){openDetails(app);return}if(!resumeRunningGame(anchor?.ownerDocument??document,app.appid))throw Error('Steam could not resume this game.');}
  else if(now.kind==='details')openDetails(app);
  else await launch(current);
 }catch(e){setError(e instanceof Error?e.message:'Action unavailable.');}};
 const label=activity&&state.kind==='running'?(resume?'Resume Game':'View Game'):state.kind==='play'&&playLabel?playLabel:state.label;
 return <div className="gh-primary-action"><Button preferredFocus label={label} onActivate={activate} onFocus={onFocus}><span>{label}</span>{state.kind==='downloads'&&<progress aria-label={state.label} max={100} value={state.percent}/>}</Button>{error&&<small role="alert">{error}</small>}<style>{`.gh-primary-action{display:flex;flex-direction:column;max-width:40vw}.gh-primary-action .ghd-button{display:flex;flex-direction:column;gap:.6vh;min-width:18vw}.gh-primary-action progress{width:100%;height:3px;appearance:none;border:0;background:#ffffff35}.gh-primary-action progress::-webkit-progress-bar{background:#ffffff35}.gh-primary-action progress::-webkit-progress-value{background:currentColor}.gh-primary-action small{font-size:1vw;margin-top:1vh}`}</style></div>;
}
