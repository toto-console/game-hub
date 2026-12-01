import {useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';

import {loadingAppearance} from './loading-appearance';

export function LoadingSurface({label,size='panel'}:{label:string;size?:'screen'|'panel'|'compact'|'inline'}){
  const anchor=useRef<HTMLSpanElement>(null);
  const [host,setHost]=useState<HTMLElement|null>(null);
  useLayoutEffect(()=>{
    if(size==='screen'&&anchor.current)setHost(anchor.current.ownerDocument.body);
  },[size]);
  const surface=<span className="gh-loading-surface" data-motion={anchor.current?.closest('[data-motion=false]')?'false':undefined} data-size={size} role="status" aria-label={label}>
    <style>{loadingAppearance}</style><span className="gh-loading-ring" aria-hidden="true"/>
  </span>;
  if(size!=='screen')return surface;
  return <><span ref={anchor} hidden/>{host&&createPortal(surface,host)}</>;
}
