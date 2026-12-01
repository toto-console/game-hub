import {useId,useLayoutEffect,useRef,useState} from 'react';
import type {Controls} from './Panel';
import {focusControl} from './navigation';
import {createPortal} from 'react-dom';

// Steam GamepadButton values: SECONDARY, OPTIONS and LSTICK_CLICK.
const shortcuts:Record<number,string>={3:'Delete',4:'Space',15:'CapsLock'};
const letters=['1234567890','qwertyuiop','asdfghjkl','zxcvbnm'];
const symbols=['1234567890','!@#$%&*()?',"+-=/:;'\"_", '[]{}<>~'];
const labels:Record<string,string>={Shift:'⇧',Delete:'⌫',Left:'◀',Right:'▶',Symbols:'#+=',Letters:'ABC'};

type Props={Target?:Controls['Message'];label:string;placeholder:string;value:string;disabled?:boolean;onChange:(s:string)=>void;limit:number};
export function ChatKeyboardInput({Target,label,placeholder,value,onChange,disabled,limit}:Props){
 const field=useRef<HTMLInputElement>(null),panel=useRef<HTMLDivElement>(null);
 const [open,setOpen]=useState(false),[shift,setShift]=useState(false),[symbol,setSymbol]=useState(false);
 const [caps,setCaps]=useState(false);
 const [[y,x],select]=useState([1,0]);const id=useId();
 const rows=(symbol?symbols:letters).map(row=>Array.from((shift!==caps)&&!symbol?row.toUpperCase():row));
 rows[2].push('Delete');rows[3].unshift('Shift');rows[3].push(',','.');
 rows.push([symbol?'Letters':'Symbols','Left','Space','Right','Done']);
 const Control=Target??'div';
 function close(){setOpen(false);focusControl(field.current?.closest('.gh-chat-target'))}
 function show(){if(disabled)return;field.current?.focus({preventScroll:true});select([1,0]);setSymbol(false);setShift(false);setCaps(false);setOpen(true)}
 function press(key:string){
  const el=field.current;if(!el)return;
  if(key==='Done'){close();return}
  if(key==='CapsLock'){setCaps(active=>!active);setShift(false);return}
  if(key==='Shift'){setShift(!shift);return}
  if(key==='Symbols'||key==='Letters'){setSymbol(!symbol);setShift(false);return}
  let a=el.selectionStart??value.length,b=el.selectionEnd??a;
  if(key==='Left'||key==='Right'){
   const split=key==='Left'?Array.from(value.slice(0,a)).pop():Array.from(value.slice(b))[0];
   const pos=key==='Left'?(a!==b?a:a-(split?.length??0)):(a!==b?b:b+(split?.length??0));
   el.setSelectionRange(pos,pos);return;
  }
  if(key==='Delete'&&a===b)a-=Array.from(value.slice(0,a)).pop()?.length??0;
  const insert=key==='Delete'?'':key==='Space'?' ':key;
  if(value.length-(b-a)+insert.length>limit)return;
  // Update the actual field and its selection together before the controlled render.
  el.setRangeText(insert,a,b,'end');onChange(el.value);
  if(shift&&insert.trim())setShift(false);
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
.gh-chat-keys{position:fixed;z-index:2147482000;box-sizing:border-box;width:min(47vw,610px);max-width:96vw;padding:.55em;background:linear-gradient(150deg,#323b48,#202832 75%);border:1px solid #768295;border-radius:4px;box-shadow:0 5px 18px #0007;color:white;font:500 clamp(12px,1.35vw,24px)/1.1 sans-serif}
.gh-key-row{display:flex;gap:3px;margin:3px 0}
.gh-key-row button{flex:1;min-width:0;height:clamp(23px,4.3vh,50px);padding:0;border:1px solid #65707e;border-radius:2px;background:#404955;color:#fff;font:inherit;cursor:pointer}
.gh-key-row button[data-wide]{flex:4}.gh-key-row button[data-selected],.gh-key-row button:hover{background:#ebeff5;color:#17202b;box-shadow:0 0 0 1px white}
@media(max-width:700px){.gh-chat-keys{width:min(92vw,430px)}}
`;
