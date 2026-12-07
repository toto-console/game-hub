import {DialogButton,ModalRoot,Router,showModal} from '@decky/ui';
import {useRef,useState} from 'react';
import {exitGameAndConfirm} from './game-exit';

export function isGameRunning(id:number){
 return !!Router?.RunningApps?.some(app=>Number(app.appid)===id);
}

function CloseGameDialog({id,name,close,done}:{id:number;name:string;close:()=>void;done:()=>void}){
 const pending=useRef(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const cancel=()=>{if(!pending.current)close()};
 const confirm=async()=>{
  if(pending.current)return;
  pending.current=true;setBusy(true);setError('');
  try{
   await exitGameAndConfirm(Router,window.SteamClient,id,appid=>(window as any).appStore?.GetAppOverviewByAppID(appid));
   close();done();
  }catch(e){setError(e instanceof Error?e.message:'Steam could not close the game.')}
  finally{pending.current=false;setBusy(false)}
 };
 return <ModalRoot onCancel={cancel} bHideCloseIcon><h2>Close {name}?</h2>
  <DialogButton disabled={busy} onClick={cancel}>Cancel</DialogButton>
  <DialogButton disabled={busy} onClick={confirm}>{busy?'Closing…':'Close Game'}</DialogButton>
  {error&&<p role="alert">{error}</p>}
 </ModalRoot>;
}

export function confirmCloseGame(id:number,name:string,owner:Window,done=()=>{}){
 const modal=showModal(<CloseGameDialog id={id} name={name} close={()=>modal.Close()} done={done}/>,owner,{bNeverPopOut:true,strTitle:'Close Game'});
}
