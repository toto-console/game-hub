import {useEffect,useState} from 'react';
import {TrophyArt} from './TrophyArt';
import {accountOf} from './trophy-ledger';
import {friendTrophies,type FriendTrophyStats} from './friend-trophies';

export function FriendTrophies({id}:{id:string}){
 const [stats,setStats]=useState<FriendTrophyStats>({});
 const [loading,setLoading]=useState(true);
 const viewer=accountOf(window);
 useEffect(()=>{
  const request=new AbortController();
  setStats({});setLoading(true);
  
   friendTrophies(id,request.signal,value=>{if(!request.signal.aborted)setStats(value)},viewer)
    .catch(()=>{}).finally(()=>{if(!request.signal.aborted){setLoading(false);request.abort()}});

  return ()=>{request.abort()};
 },[id,viewer]);
 const placeholder=loading?'…':'—';
 return <div className="gbs-friend-trophies" aria-label="Player trophies" aria-busy={loading}>
  <div className="gbs-level-row">
   <span className="gbs-level-badge" aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
     <path d="M7 3h10v6a5 5 0 0 1-10 0ZM7 5H3v3a5 5 0 0 0 5 5M17 5h4v3a5 5 0 0 1-5 5M12 14v6m-5 1h10"/>
    </svg>
   </span>
   <strong aria-label={'Level '+(stats.level??'unavailable')}>{stats.level??placeholder}</strong>
   <small>{loading?'Syncing…':stats.partial?'Partial':stats.level===undefined?'Unavailable':''}</small>
   <span className="gbs-level-progress">{stats.percent===undefined?placeholder:stats.percent+'%'}
    <progress aria-label="Level progress" max={100} value={stats.percent??0}/>
   </span>
  </div>
  <div className="gbs-tier-row">{(['Platinum','Gold','Silver','Bronze'] as const).map((grade,i)=>
   <span key={grade} title={grade} aria-label={grade+': '+(stats[grade]??'unavailable')}><TrophyArt tier={i}/>{stats[grade]?.toLocaleString()??placeholder}</span>
  )}</div>
 </div>;
}
