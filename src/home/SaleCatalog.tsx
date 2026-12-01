import {useEffect,useState,type ReactNode} from 'react';
import {StoreAction} from './StoreAction';
import {pageSize,salePage} from './store-search';

type Games=Awaited<ReturnType<typeof salePage>>['games'];
export function SaleCatalog({grid,page,changePage,back}:{grid:(games:Games)=>ReactNode;page:number;changePage:(page:number)=>void;back:()=>void}){
 const [result,setResult]=useState<Awaited<ReturnType<typeof salePage>>>();
 const [error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  let active=true;
  setResult(undefined);setError(false);
  salePage(page*pageSize).then(data=>{if(active)setResult(data)}).catch(()=>{if(active)setError(true)});
  return ()=>{active=false};
 },[page,attempt]);
 const button=(label:string,action:()=>void,disabled=false)=><StoreAction className="cs-control" focusClassName="cs-focus" aria-label={label} aria-disabled={disabled} onActivate={action}>{label}</StoreAction>;
 return <section><h1>Sale Event</h1><div className="cs-actions">
  {button('Back to Store',back)}{button('Previous page',()=>changePage(page-1),page===0)}{button('Next page',()=>changePage(page+1),!result?.more)}
 </div><h2>Page {page+1}</h2>
 {error?<><p role="alert">Steam could not load these deals.</p>{button('Retry',()=>setAttempt(n=>n+1))}</>:!result?<p role="status">Loading discounted games…</p>:result.games.length?<div className="cs-layout five">{grid(result.games)}</div>:<p>No discounted games on this page.</p>}
 </section>;
}
