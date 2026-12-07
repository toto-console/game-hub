import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {StoreAction} from './StoreAction';
import {installFolders,installFreeGame} from './store-install';
import {focusControl} from '../navigation';
import {installNotice,watchInstall} from './install-notices';
import {formatBytes} from '../downloads';
import {useDownloadsSnapshot} from '../downloads-live';

export function InstallDialog({id,title,art,requirements,close,downloads,acquired}:{id:number;title:string;art?:string;requirements?:string;close:()=>void;downloads:()=>void;acquired:()=>void}){
 const [folders]=useState(installFolders),[folder,select]=useState(()=>folders.find(f=>f.bIsDefaultFolder)?.nFolderIndex??folders[0]?.nFolderIndex);
 const [status,update]=useState(''),[error,fail]=useState(''),root=useRef<HTMLDivElement>(null),busy=useRef(false),live=useRef(true),cleanup=useRef<(()=>void)|undefined>(undefined);
 const owner=useRef((window as any).App?.m_CurrentUser?.strSteamID);
 const current=()=>live.current&&!!owner.current&&owner.current===(window as any).App?.m_CurrentUser?.strSteamID;
 const row=useDownloadsSnapshot().rows.find(r=>r.appid===id&&r.section!=='uploads'&&r.section!=='completed');
 useLayoutEffect(()=>{live.current=true;focusControl(root.current?.querySelector('[data-cancel]'));return()=>{live.current=false;cleanup.current?.()}},[]);
 useEffect(()=>{if(row&&busy.current){watchInstall(id,title,art);acquired();downloads()}},[!!row]);
 const start=async()=>{
  if(busy.current)return;
  busy.current=true;fail('');
  try{const stop=await installFreeGame(id,folder,current,s=>{if(current())update(s)},()=>installNotice(id,title,art,'Added to library'));if(!current()){stop?.();return}cleanup.current=stop;acquired();update('Installation requested. Steam will show any required agreements.')}
  catch(e){if(current()){fail(e instanceof Error?e.message:'Steam could not start the installation.');update('');busy.current=false}}
 };
 const published=requirements?.match(/(?:storage|hard (?:drive|disk)(?: space)?)\s*:\s*([\d,.]+\s*(?:GB|MB|TB))/i)?.[1];
 const selected=folders.find(f=>f.nFolderIndex===folder);
 return <div ref={root} className="cs-install" role="dialog" aria-modal="true" aria-label="Install game"><div className="cs-install-panel">
 {art&&<img src={art} alt=""/>}<h2>Install game</h2><p>Would you like to install {title}?</p>
 {folders.length>0&&<div aria-label="Installation drive">{folders.map(f=><StoreAction key={f.nFolderIndex} className="cs-control" aria-pressed={folder===f.nFolderIndex} aria-disabled={!!status} onActivate={()=>select(f.nFolderIndex)}>{f.strUserLabel||f.strDriveName||'Steam library'}{f.bIsDefaultFolder?' · Default':''}</StoreAction>)}</div>}
 {published&&<p>Published storage requirement · {published}</p>}{selected&&<p>{formatBytes(selected.nFreeSpace)} available of {formatBytes(selected.nCapacity)} · {formatBytes(Math.max(0,selected.nCapacity-selected.nFreeSpace))} used</p>}
 {error&&<p role="alert">{error}</p>}{status&&<p role="status">{status}</p>}
 <footer><StoreAction className="cs-control" data-cancel onActivate={close}>{status?'Close':'No'}</StoreAction><StoreAction className="cs-control" aria-disabled={!!status} onActivate={start}>Yes</StoreAction></footer>
 </div></div>
}
