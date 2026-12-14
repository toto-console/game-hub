import {useEffect,useState} from 'react';
import {accountOf} from './trophy-ledger';
import {SETTINGS_KEY} from './settings';

export const palettes = {
  'Midnight Black':['#030405','#101318'],
  'Silver Black':['#08090a','#191a1c'],
  'PlayStation Blue':['#071536','#214e92'],
  'Deep Purple':['#170e24','#523668'],
  'Crimson Red':['#1e090f','#642534'],
  'Emerald Green':['#061b15','#225942'],
  'Ocean Teal':['#06191f','#225963'],
  'Pearl White':['#d9dde1','#faf9f6']
} as const;
export type Background = {name:keyof typeof palettes|'Custom';color:string;brightness:number};
export const defaultBackground:Background={name:'Silver Black',color:'#315879',brightness:80};
const key=(account:string)=>SETTINGS_KEY+'.background.'+account;

export function readBackground(account:string):Background {
  try {
    const p=JSON.parse(localStorage.getItem(key(account))||'null');
    if(p && (p.name==='Custom'||Object.prototype.hasOwnProperty.call(palettes,p.name)) &&
      /^#[0-9a-f]{6}$/i.test(p.color) && Number.isFinite(p.brightness))
      return {name:p.name,color:p.color,brightness:Math.max(0,Math.min(100,p.brightness))};
  } catch {}
  return defaultBackground;
}
export function backgroundColors(p:Background){
  const channels=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const hex=(rgb:number[])=>'#'+rgb.map(n=>Math.round(n).toString(16).padStart(2,'0')).join('');
  const rgb=channels(p.color).map(c=>c*p.brightness/100);
  const [base,glow]=p.name==='Custom'?[hex(rgb.map(c=>c*.85)),hex(rgb.map(c=>c+(255-c)*.08))]:palettes[p.name];
  const luminance=channels(base).map(n=>n/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  return {base,glow,light:luminance[0]*.2126+luminance[1]*.7152+luminance[2]*.0722>.18};
}
export function useBackground(){
  const owner=()=>accountOf(window);
  const [state,setState]=useState(()=>({account:owner(),value:readBackground(owner())}));
  const [error,setError]=useState('');
  useEffect(()=>{
    const sync=()=>{const account=owner();setState({account,value:readBackground(account)});setError('')};
    const storage=(e:StorageEvent)=>{if(e.key===key(owner())||e.key===null)sync()};
    const sub=window.SteamClient?.User?.RegisterForLoginStateChange?.(sync);
    window.addEventListener('focus',sync);window.addEventListener('storage',storage);
    return()=>{sub?.unregister?.();window.removeEventListener('focus',sync);window.removeEventListener('storage',storage)};
  },[]);
  const change=(value:Background)=>{
    const account=owner();setState({account,value});
    try {
      if(!account)throw Error();
      localStorage.setItem(key(account),JSON.stringify(value));setError('');
    }catch{setError('Preview only. Your background preference could not be saved.')}
  };
  return {value:state.account===owner()?state.value:readBackground(owner()),change,error};
}
