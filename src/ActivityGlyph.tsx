import {Router} from '@decky/ui';
import {useLayoutEffect,useRef,useState} from 'react';

type Action = 'resume'|'menu';
type Pad = {eControllerType?:number;bNintendoLayout?:boolean;bUseReversedLayout?:boolean;bUseUniversalFaceButtonGlyphs?:boolean};

export function activityGlyph(pad:Pad|undefined, action:Action) {
 const type=pad?.eControllerType;
 const ps=[33,34,45,47,48].includes(type??0);
 const nintendo=[38,39,40,41,42,44].includes(type??0);
 const reversed=!!pad?.bUseReversedLayout;
 if(action==='menu'){
  if(ps&&type!==33)return {asset:type===45||type===48?'ps5_button_options':'ps4_button_options',label:'Options'};
  if(nintendo)return {asset:'switchpro_button_plus',label:'+'};
  if(type===2||type===3)return {asset:'sc_button_r_arrow',label:'▶'};
  if(type===4)return {asset:'sd_button_menu',label:'☰'};
  return {asset:type===31||type===33?'xbox360_button_start':'xbox_button_start',label:'☰'};
 }
 if(pad?.bUseUniversalFaceButtonGlyphs||type===39||type===40)
  return {asset:'',label:reversed?'⬆':'⬅'};
 if(ps)return reversed?{asset:'ps_button_triangle',label:'△'}:{asset:'ps_button_square',label:'□'};
 const y=(pad?.bNintendoLayout??nintendo)!==reversed;
 return y?{asset:'shared_button_y',label:'Y'}:{asset:'shared_button_x',label:'X'};
}

function browserPadType(name:string){
 if(/dualsense|054c.*(?:0ce6|0df2)/i.test(name))return 45;
 if(/dualshock|playstation|wireless controller.*054c|054c/i.test(name))return 34;
 if(/nintendo|switch|057e/i.test(name))return 38;
 if(/steam deck|steam virtual gamepad/i.test(name))return 4;
 if(/xbox|xinput|x-box/i.test(name))return 32;
}

export function resolveActivityPad(indexed:Pad|undefined,recent:Pad|undefined,pads:readonly Gamepad[],lastIndex?:number){
 const known=pads.filter(p=>p.connected&&browserPadType(p.id)!==undefined);
 const moving=known.find(p=>p.buttons.some(b=>b.pressed)||p.axes.some(a=>Math.abs(a)>.55));
 const native=indexed?.eControllerType?indexed:recent;
 const device=moving??known.find(p=>p.index===lastIndex);
 if(device)return {pad:{...native,eControllerType:browserPadType(device.id)},index:device.index};
 if(native?.eControllerType)return {pad:native,index:undefined};
 const only=known.length===1?known[0]:undefined;
 return {pad:only?{eControllerType:browserPadType(only.id)}:undefined,index:undefined};
}

function activePad(doc:Document,last:{current:number|undefined}):Pad|undefined{
 const router=Router as typeof Router & {MostRecentlyActiveController?:Pad;ActiveControllerIndex?:number};
 const store=(window as any).ControllerStore;
 const index=router?.ActiveControllerIndex??store?.m_nLastValidActiveControllerIndex;
 const recent=router?.MostRecentlyActiveController;
 const indexed=index!==undefined&&index>=0?store?.GetController?.(index):undefined;
 let pads:Gamepad[]=[];
 for(const view of [doc.defaultView,window]){
  try{pads=Array.from(view?.navigator.getGamepads?.()??[]).filter((p):p is Gamepad=>!!p&&p.connected);if(pads.some(p=>browserPadType(p.id)!==undefined))break;}catch{/* Steam Input remains available in restricted views. */}
 }
 const result=resolveActivityPad(indexed,recent,pads,last.current);
 last.current=result.index;
 return result.pad;
}

export function profileShoulders(){
 try{
  const type=activePad(document,{current:undefined})?.eControllerType??0;
  if([33,34,45,47,48].includes(type))return 'L1';
  if([38,39,40,41,42,44].includes(type))return 'L';
  if(type)return 'LB';
 }catch{/* The community browser can detect a local pad instead. */}
}

export function ActivityGlyph({action}:{action:Action}){
 const el=useRef<HTMLSpanElement>(null);
 const last=useRef<number|undefined>(undefined);
 const read=()=>activityGlyph(activePad(el.current?.ownerDocument??document,last),action);
 const [glyph,setGlyph]=useState(read),[failed,setFailed]=useState('');
 useLayoutEffect(()=>{
  const doc=el.current?.ownerDocument;
  const update=()=>{const next=read();setGlyph(prev=>prev.asset===next.asset&&prev.label===next.label?prev:next);};
  let mounted=true;
  const onChange=()=>queueMicrotask(()=>{if(mounted)update();});
  const input=window.SteamClient?.Input as unknown as {RegisterForActiveControllerChanges?:(cb:()=>void)=>{unregister?:()=>void}}|undefined;
  const sub=typeof input?.RegisterForActiveControllerChanges==='function'?input.RegisterForActiveControllerChanges(()=>{last.current=undefined;onChange()}):undefined;
  doc?.addEventListener('vgp_onbuttondown',onChange,true);
  doc?.addEventListener('vgp_ondirection',onChange,true);
  const refresh=()=>{last.current=undefined;onChange()};
  const views=new Set([window,doc?.defaultView]);
  for(const view of views){view?.addEventListener('gamepadconnected',refresh);view?.addEventListener('gamepaddisconnected',refresh)}
  update();
  return ()=>{for(const view of views){view?.removeEventListener('gamepadconnected',refresh);view?.removeEventListener('gamepaddisconnected',refresh)}mounted=false;sub?.unregister?.();doc?.removeEventListener('vgp_onbuttondown',onChange,true);doc?.removeEventListener('vgp_ondirection',onChange,true);};
 },[action]);
 if(action==='resume')return <span ref={el} className="ga-controller-glyph ga-resume-button" aria-hidden="true" title={glyph.label}>{glyph.label.replace('⬆','↑').replace('⬅','←')}</span>;
 return <span ref={el} className="ga-controller-glyph" aria-hidden="true" title={glyph.label}>{glyph.asset&&failed!==glyph.asset?
  <img src={'/steaminputglyphs/'+glyph.asset+'.svg'} alt="" onError={()=>setFailed(glyph.asset)}/>:glyph.label}</span>;
}
