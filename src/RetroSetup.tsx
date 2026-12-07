import {useEffect,useState} from 'react';
import {DialogButton,ModalRoot,TextField,showModal} from '@decky/ui';
import {accountOf} from './trophy-ledger';
import {clearRetroCatalog,nativeRetro,retroLinkKey,retroProvider} from './retro-achievements';

function Setup({id,close}:{id:number;close:()=>void}){
 const account=accountOf(window),link=retroLinkKey(account,id);
 const [username,setName]=useState(''),[key,setKey]=useState(''),[game,setGame]=useState(()=>localStorage.getItem(link)??'');
 const [status,setStatus]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{let active=true;void retroProvider(window,account).then(p=>{if(active&&p)setStatus('Connected as '+p.username);}).catch(()=>{});return()=>{active=false};},[account]);
 async function save(){
  if(busy)return;
  if(!account||accountOf(window)!==account){setStatus('Sign in to Steam first.');return;}
  if(game&&!/^[1-9]\d{0,8}$/.test(game)){setStatus('Enter the numeric game ID from the RetroAchievements game URL.');return;}
  if((username||key)&&(!username.trim()||!key.trim())){setStatus('Enter both your username and Web API key.');return;}
  setBusy(true);
  try{
   if(key)await nativeRetro(window)('retro_connect',account,username.trim(),key.trim());
   if(game)localStorage.setItem(link,game);else localStorage.removeItem(link);
   clearRetroCatalog();setKey('');close();
  }catch{setStatus('Connection failed. Check your username, Web API key and network connection.');}finally{setBusy(false);}
 }
 return <><h2>RetroAchievements</h2><p>GameHub can use your connected Achievement Companion account. To connect directly, enter your RetroAchievements credentials.</p>
 <TextField label="RetroAchievements username" value={username} onChange={e=>setName(e.target.value)}/>
 <label style={{display:"grid",gap:6}}>Web API key<input type="password" autoComplete="off" spellCheck={false} value={key} onChange={e=>setKey(e.target.value)} style={{font:"inherit",padding:"0.5em"}}/></label>
 <TextField label="Game ID (optional for a unique matching title in your RA library)" value={game} onChange={e=>setGame(e.target.value.trim())}/>
 {status&&<p role="status">{status}</p>}<DialogButton disabled={busy} onClick={()=>void save()}>Save</DialogButton>
 <DialogButton disabled={busy} onClick={async()=>{try{await nativeRetro(window)('retro_query',account,'disconnect',0);clearRetroCatalog();close();}catch{setStatus('Could not disconnect.');}}}>Disconnect GameHub account</DialogButton></>;
}
export function openRetroSetup(id:number,done:()=>void){
 let modal:ReturnType<typeof showModal>;
 const close=()=>modal?.Close();
 modal=showModal(<ModalRoot onCancel={close}><Setup id={id} close={close}/></ModalRoot>,window,{bNeverPopOut:true,strTitle:'RetroAchievements',fnOnClose:done});
}
