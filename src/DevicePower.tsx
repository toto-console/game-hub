import {callable} from '@decky/api';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {Controls} from './Panel';
import {focusControl} from './navigation';

type Device={name:string;deck?:boolean;index?:number;wired?:boolean;wireless?:boolean;percent?:number|null;level?:string|null};
const read=callable<[],Device[]>('controller_power');
type SteamPad={strName?:string;nControllerIndex?:number;nXInputIndex?:number;bWireless?:boolean;bBluetooth?:boolean;ucBatteryLevel?:number;unVendorID?:number;unProductID?:number};
function combinePower(rows:Device[],pads:SteamPad[]):Device[]{
 if(!Array.isArray(pads)||!pads.length)return rows;
 const handheld=rows.filter(d=>d.deck),controllers=rows.filter(d=>!d.deck);
 const connected=pads.filter(p=>!(handheld.length&&p.unVendorID===0x28de&&[0x1205,0x1206].includes(p.unProductID??0)));
 if(!connected.length)return rows;
 return [...handheld,...connected.map((p,i)=>{
  const index=(p.nControllerIndex??i)+1;
  const os=controllers.find(d=>d.name===p.strName)||controllers.find(d=>d.index===(p.nXInputIndex??-2)+1);
  const wireless=p.bWireless===true||p.bBluetooth===true;
  const wired=!wireless&&(p.bWireless===false||os?.wired);
  const value=p.ucBatteryLevel;
  return {name:p.strName||os?.name||'Controller '+index,index,wireless,wired,
   percent:os?.percent??(wireless&&typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<=100?value:null),
   level:os?.level};
 })];
}
export function useDevicePower(){
 const [devices,setDevices]=useState<Device[]>([]);
 useEffect(()=>{
  let live=true,pending=false;
  const refresh=async()=>{
   if(!live||pending||document.hidden)return;
   pending=true;
   try{
    let rows:Device[]=[];
    try{rows=await read()}catch{/* Steam can still expose connected gamepads. */}
    try{rows=combinePower(rows,(window as Window & {ControllerStore?:{GetControllers?:()=>SteamPad[]}}).ControllerStore?.GetControllers?.()??[])}catch{/* Use the OS readings when Steam Input is unavailable. */}
    if(!rows.length){
     rows=Array.from(navigator.getGamepads?.()??[]).filter((pad):pad is Gamepad=>!!pad?.connected).map(pad=>({name:pad.id||'Controller',index:pad.index+1}));
    }
    if(live)setDevices(previous=>JSON.stringify(previous)===JSON.stringify(rows)?previous:rows);
   }catch{/* Restricted overlay windows may deny gamepad access. */}finally{pending=false}
  };
  void refresh();const timer=setInterval(refresh,15000);
  window.addEventListener('gamepadconnected',refresh);window.addEventListener('gamepaddisconnected',refresh);document.addEventListener('visibilitychange',refresh);
  return()=>{live=false;clearInterval(timer);window.removeEventListener('gamepadconnected',refresh);window.removeEventListener('gamepaddisconnected',refresh);document.removeEventListener('visibilitychange',refresh)};
 },[]);
 return devices;
}
export function PowerGlyph({device}:{device?:Device}){
 const percent=device?.percent;
 const bars=percent!=null?Math.ceil(percent/33.34):['Empty','Low','Medium','Full'].indexOf(device?.level??'');
 return <svg aria-hidden="true" className="gcc-device-power-icon" viewBox={device?.deck?"-5 -2 58 40":"-11 1 58 40"} overflow="visible" fill="currentColor">
 {device?.deck?<g stroke="currentColor" strokeWidth="2" fill="none"><rect x="3" y="6" width="42" height="24" rx="6"/><rect x="12" y="9" width="23" height="18" rx="1"/><circle cx="8" cy="15" r="1"/><circle cx="40" cy="16" r="1"/></g>:<><text x="18" y="9" fontSize="10" textAnchor="middle">{device?.index}</text><path fillRule="evenodd" d="M10 13h16q5 0 7 14 1 7-7 0H11q-9 8-8 1 2-15 7-15zm1 3v3H8v2h3v3h2v-3h3v-2h-3v-3zm13 1a1.5 1.5 0 1 0 .01 0zm4 4a1.5 1.5 0 1 0 .01 0z"/></>}
 {device?.wired?<path d="M41 22h3v5h4v-5h3v5h2v3a6 6 0 0 1-5 6v3h-3v-3a6 6 0 0 1-5-6v-3h1z"/>:(device?.deck||device?.wireless||percent!=null||bars>=0)&&<g><rect x="29" y="23" width="26" height="14" rx="2" fill="#191c23" stroke="currentColor" strokeWidth="1.6"/><path d="M56 27h2v6h-2z"/>{percent!=null||device?.deck?<text x="42" y="33.5" fill="white" fontSize="9" fontWeight="700" textAnchor="middle">{percent!=null?percent+'%':'—'}</text>:Array.from({length:Math.max(0,bars)},(_,i)=><rect key={i} x={32+7*i} y="26" width="5" height="8" fill="white"/>)}</g>}
 </svg>
}
export function PowerMenu({devices,controls,close,settings}:{devices:Device[];controls:Controls;close:()=>void;settings:()=>void}){
 const {Button,Group}=controls,root=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{focusControl(root.current?.querySelector<HTMLElement>('.gcc-utility'));},[]);
 useEffect(()=>{const el=root.current;if(!el)return;
  const cancel=(e:Event)=>{if(e.type==='keydown'&&(e as KeyboardEvent).key!=='Escape')return;e.stopImmediatePropagation();e.preventDefault();if(!(e as KeyboardEvent).repeat&&!(e as CustomEvent).detail?.is_repeat)close()};
  el.addEventListener('keydown',cancel,true);el.addEventListener('vgp_oncancel',cancel,true);return()=>{el.removeEventListener('keydown',cancel,true);el.removeEventListener('vgp_oncancel',cancel,true)};
 },[close]);
 return <div ref={root} className="gcc-settings gcc-device-menu" role="dialog" aria-label="Battery"><h1>Battery</h1>{devices.map((d,i)=><div className="gcc-power-row" key={i}><PowerGlyph device={d}/><span>{d.name}<small>{d.wired?'Wired connection':d.percent!=null?d.percent+'%':d.level??'Battery level unavailable'}</small></span></div>)}{!devices.length&&<p>No device power information available.</p>}<Group><Button className="gcc-utility" onClick={settings}>Controller settings</Button><Button className="gcc-utility" onClick={close}>Back</Button></Group></div>
}
export const powerCSS=`
#game-hub-control-center .gcc-dock .gcc-dock-item>svg.gcc-device-power-icon{overflow:visible!important;width:3.3vw!important;height:2.5vw!important}
#game-hub-control-center .gcc-device-menu{inset:auto 8% 23% auto;width:27%;height:auto;max-height:58vh;overflow:auto;z-index:4}
.gcc-device-menu .gcc-power-row{display:flex;align-items:center;gap:1vw;margin:1vh 0}.gcc-power-row svg{width:3.8vw}.gcc-power-row small{display:block;opacity:.75}.gcc-device-menu .gcc-utility{width:100%}
`;
