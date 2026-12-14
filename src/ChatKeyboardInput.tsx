import {useId,useLayoutEffect,useRef,useState} from 'react';
import type {Controls} from './Panel';
import {focusControl} from './navigation';
import {createPortal} from 'react-dom';

import {compactKeyboard} from '../store-theme/compact-keyboard.js';
const {shortcuts,labels,layout,editText,style}=compactKeyboard();

type Props={Target?:Controls['Message'];label:string;placeholder:string;value:string;disabled?:boolean;onChange:(s:string)=>void;limit:number};
export function ChatKeyboardInput({Target,label,placeholder,value,onChange,disabled,limit}:Props){
 const field=useRef<HTMLInputElement>(null),panel=useRef<HTMLDivElement>(null);
 const [open,setOpen]=useState(false),[shift,setShift]=useState(false),[symbol,setSymbol]=useState(false);
 const [caps,setCaps]=useState(false);
 const [[y,x],select]=useState([1,0]);const id=useId();
 const rows=layout(symbol,shift,caps);
 const Control=Target??'div';
 function close(){setOpen(false);focusControl(field.current?.closest('.gh-chat-target'))}
 function show(){if(disabled)return;field.current?.focus({preventScroll:true});select([1,0]);setSymbol(false);setShift(false);setCaps(false);setOpen(true)}
 function press(key:string){
  const el=field.current;if(!el)return;
  if(key==='Done'){close();return}
  if(key==='CapsLock'){setCaps(active=>!active);setShift(false);return}
  if(key==='Shift'){setShift(!shift);return}
  if(key==='Symbols'||key==='Letters'){setSymbol(!symbol);setShift(false);return}
  if(!editText(el,value,key,limit))return;
  onChange(el.value);
  if(shift&&key!=="Space"&&key!=="Delete"&&key.trim())setShift(false);
 }
 const actions=useRef({show,press,close,rows,y,x,open,disabled});
 actions.current={show,press,close,rows,y,x,open,disabled};
 useLayoutEffect(()=>{
  const el=field.current,win=el?.ownerDocument.defaultView;if(!el||!win)return;
  const handle=(event:Event)=>{
   const s=actions.current;if(s.disabled||(!s.open&&event.target!==el&&event.target!==el.closest('.gh-chat-target')))return;
   const key=(event as KeyboardEvent).key,d=(event as CustomEvent).detail;
   if(s.open&&(event.type==='vgp_onbuttondown'||event.type==='vgp_onbuttonup')){
    const action=shortcuts[d?.button];
    if(!action)return;
    event.preventDefault();event.stopImmediatePropagation();
    if(event.type==='vgp_onbuttondown'&&(!d.is_repeat||action==='Delete'))s.press(action);
    return;
   }
   if(s.open&&(event.type==='vgp_onsecondaryaction'||event.type==='vgp_onoptions')){
    // The raw press already edited the draft. Keep the derived action inside the keyboard.
    event.preventDefault();event.stopImmediatePropagation();return;
   }
   const direction=event.type==='vgp_ondirection'?d?.button:({ArrowUp:9,ArrowDown:10,ArrowLeft:11,ArrowRight:12} as Record<string,number>)[key];
   const ok=event.type==='vgp_onok'||key==='Enter',back=event.type==='vgp_oncancel'||key==='Escape';
   if((!s.open&&!ok)||(!ok&&!back&&!direction&&key!=='Tab'))return;
   if((event as KeyboardEvent).isComposing)return;
   event.preventDefault();event.stopImmediatePropagation();
   if(ok){if(!(event as KeyboardEvent).repeat&&!d?.is_repeat){if(s.open)s.press(s.rows[s.y][s.x]);else s.show()}return}
   if(back||key==='Tab'){s.close();return}
   const row=Math.max(0,Math.min(s.rows.length-1,s.y+(direction===9?-1:direction===10?1:0)));
   const col=direction===11?s.x-1:direction===12?s.x+1:Math.round(s.x*(s.rows[row].length-1)/(s.rows[s.y].length-1));
   select([row,Math.max(0,Math.min(s.rows[row].length-1,col))]);
  };
  const events=['vgp_onbuttondown','vgp_onbuttonup','vgp_onsecondaryaction','vgp_onoptions','keydown','vgp_ondirection','vgp_onok','vgp_oncancel'];
  events.forEach(n=>win.addEventListener(n,handle,true));return()=>events.forEach(n=>win.removeEventListener(n,handle,true));
 },[]);
 useLayoutEffect(()=>{
  const el=field.current,p=panel.current,win=el?.ownerDocument.defaultView;if(!open||!el||!p||!win)return;
  const place=()=>{const r=el.getBoundingClientRect();p.style.left=Math.max(6,Math.min(r.left,win.innerWidth-p.offsetWidth-6))+'px';
   p.style.bottom=Math.max(0,win.innerHeight-r.top+5)+'px';};
  const outside=(e:Event)=>{if(e.target!==el&&!p.contains(e.target as Node))setOpen(false)};
  place();win.addEventListener('resize',place);win.addEventListener('scroll',place,true);win.addEventListener('pointerdown',outside,true);
  return()=>{win.removeEventListener('resize',place);win.removeEventListener('scroll',place,true);win.removeEventListener('pointerdown',outside,true)};
 },[open]);
 return <Control className="gbs-text-field gh-chat-target" tabIndex={disabled?-1:0} aria-label={label} aria-disabled={!!disabled} onKeyDown={e=>{if(!disabled&&e.target===e.currentTarget&&e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey)field.current?.focus({preventScroll:true})}}><style>{css}</style><input ref={field} className="gh-chat-input" aria-label={label} placeholder={placeholder}
  tabIndex={-1} inputMode="none" autoComplete="off" disabled={disabled} maxLength={limit} value={value} onChange={e=>onChange(e.target.value)}
  aria-controls={open?id:undefined} onClick={()=>{if(!open)show()}}/>
 {open&&field.current&&createPortal(<div id={id} ref={panel} role="group" aria-label="Chat keyboard" className="gh-chat-keys">
 {rows.map((row,i)=><div className="gh-key-row" key={i}>{row.map((k,j)=><button type="button" key={j} tabIndex={-1} aria-label={k}
 data-wide={k==='Space'||undefined} data-selected={i===y&&j===x||undefined} aria-pressed={k==='Shift'?shift:undefined}
 onMouseDown={e=>e.preventDefault()} onClick={()=>{select([i,j]);press(k)}}>{labels[k]??k}</button>)}</div>)}</div>,field.current.ownerDocument.body)}</Control>;
}

const css=`
.gh-chat-input{box-sizing:border-box;width:100%;padding:.65em .85em;border:1px solid #718092;border-radius:.35em;background:#1e2632;color:white;font:inherit}
.gh-chat-target:focus .gh-chat-input,.gh-chat-target.gbs-message-focus .gh-chat-input,.gh-chat-input:focus{outline:2px solid #e5efff;outline-offset:1px}
${style}
`;
