import {advanceMotion} from './home/scroll-engine';
import {consoleMotion} from './home/console-motion';
import {useLayoutEffect,type RefObject} from 'react';

// Inline style mutations can make Steam observers synchronously measure the
// whole window. Reuse one CSS rule per simultaneously moving/expanded card.
let nextSlot=0;
export function expansionStyles(doc:Document){
 const node=doc.createElement('style');
 const used=new Map<HTMLElement,{id:string;style:CSSStyleDeclaration}>();
 const free:{id:string;style:CSSStyleDeclaration}[]=[];
 function get(card:HTMLElement){
  let slot=used.get(card);
  if(slot)return slot.style;
  try{
   if(!node.isConnected)doc.head.append(node);
   const sheet=node.sheet;
   if(!sheet)return card.style;
   slot=free.pop();
   if(!slot){
    const id=String(++nextSlot);
    const i=sheet.insertRule('[data-gh-expand="'+id+'"]{--cc-expand:0}',sheet.cssRules.length);
    slot={id,style:(sheet.cssRules[i] as CSSStyleRule).style};
   }
   card.dataset.ghExpand=slot.id;
   used.set(card,slot);
   return slot.style;
  }catch{return card.style}
 }
 function release(card:HTMLElement){
  const slot=used.get(card);
  if(!slot)return;
  card.removeAttribute('data-gh-expand');
  slot.style.setProperty('--cc-expand','0');
  used.delete(card);free.push(slot);
 }
 return {get,release,dispose(){for(const card of used.keys())release(card);node.remove()}};
}
const targets='button,[role="button"],input,select,textarea,[role="slider"],[data-gh-control],.gbs-message';
/** One painted target per owned document subtree. Hover never changes controller focus. */
export function useFocusPresentation(root:RefObject<HTMLElement|null>){
 useLayoutEffect(()=>{
  const el=root.current;if(!el)return;
  el.setAttribute('data-gh-focus-scope','');
  let active:HTMLElement|null=null;
  const win=el.ownerDocument.defaultView!;
  const styles=expansionStyles(el.ownerDocument);
  const moving=new Map<HTMLElement,{position:number;velocity:number;target:number}>();
  let frame=0,last=0;
  const step=(time:number)=>{
   frame=0;
   const dt=Math.min(.05,Math.max(0,(time-last)/1000));last=time;
   for(const [card,state] of moving){
    if(!card.isConnected){moving.delete(card);styles.release(card);continue}
    const next=advanceMotion(state.position,state.velocity,state.target,consoleMotion.scrollRate.x*1.35,dt);
    const settled=Math.abs(next.position-state.target)<.003&&Math.abs(next.velocity)<.08;
    state.position=settled?state.target:next.position;
    state.velocity=settled?0:next.velocity;
    styles.get(card).setProperty('--cc-expand',state.position.toFixed(4));
    if(settled){moving.delete(card);if(!state.target)styles.release(card);}
   }
   if(moving.size)frame=win.requestAnimationFrame(step);
  };
  const expand=(button:HTMLElement|null,target:number)=>{
   if(!button?.matches('.gcc-card')||!el.contains(button))return;
   const card=button.closest<HTMLElement>('.gcc-news-wrap')??button;
   if(!motionAllowed(card)){moving.delete(card);styles.get(card).setProperty('--cc-expand',String(target));if(!target)styles.release(card);return}
   const state=moving.get(card)??{position:Number(styles.get(card).getPropertyValue('--cc-expand')),velocity:0,target};
   state.target=target;moving.set(card,state);
   if(!frame){last=win.performance.now();frame=win.requestAnimationFrame(step)}
  };
  const mark=(target:EventTarget|null)=>{
   const next=(target as HTMLElement|null)?.closest?.<HTMLElement>(targets)??null;
   if(next===active)return;
   if(active&&!active.isConnected)styles.release(active.closest<HTMLElement>(".gcc-news-wrap")??active);
   expand(active,0);expand(next,1);
   active?.removeAttribute('data-gh-focus');active=next&&el.contains(next)?next:null;
   active?.setAttribute('data-gh-focus','');
   if(active&&!active.matches('input,textarea,select,.gcc-card')&&!active.closest('[data-plugin-host]'))active.setAttribute('data-gh-gloss','');
   el.dataset.ghHint=active?.closest('.ga-game')?'Options':active?.closest('.ga-achievement')?'Details':'';
  };
  const focus=(e:Event)=>mark(e.target);
  const blur=(e:FocusEvent)=>{if(!el.contains(e.relatedTarget as Node|null))mark(null);};
  el.addEventListener('focusin',focus);el.addEventListener('vgp_onfocus',focus);
  el.addEventListener('focusout',blur);mark(el.ownerDocument.activeElement);
  return()=>{win.cancelAnimationFrame(frame);moving.clear();styles.dispose();el.removeEventListener('focusin',focus);el.removeEventListener('vgp_onfocus',focus);el.removeEventListener('focusout',blur);active?.removeAttribute('data-gh-focus');el.removeAttribute('data-gh-focus-scope');};
 },[root]);
}
export function motionAllowed(el:HTMLElement){return el.closest('[data-motion="false"]')===null&&!el.ownerDocument.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches;}

export const focusMotionCSS=`
@property --cc-expand{syntax:"<number>";inherits:false;initial-value:0}
#game-hub-control-center .ga-track,#game-hub-control-center .gcc-card-row{contain:layout style}
#game-hub-control-center .gcc-card{contain:layout style}

:is(#game-hub-control-center,.gbs-root)[data-gh-focus-scope] [data-gh-gloss]{position:relative!important}
:is(#game-hub-control-center,.gbs-root)[data-gh-focus-scope] [data-gh-gloss]::after{content:""!important;display:block!important;position:absolute;inset:1px;border-radius:inherit;pointer-events:none;z-index:4;background:linear-gradient(138deg,#ffffff29,#e9f4ff13 24%,transparent 51%,#dce8ff13);box-shadow:inset 0 1px 0 #e7f4ff80,inset 0 -1px #dae9ff35;opacity:0;transition:opacity 150ms ease-out!important}
:is(#game-hub-control-center,.gbs-root)[data-gh-focus-scope] [data-gh-gloss][data-gh-focus]::after{opacity:1;transition-duration:200ms!important}
@media(prefers-reduced-motion:reduce){:is(#game-hub-control-center,.gbs-root)[data-gh-focus-scope] [data-gh-gloss]::after{transition:none!important}}
:is(#game-hub-control-center,.gbs-root)[data-motion=false] [data-gh-gloss]::after{transition:none!important}

:is(#game-hub-control-center,.gbs-root)[data-gh-focus-scope]{--gh-focus-time:240ms;--gh-focus-ease:cubic-bezier(.2,.75,.25,1);--gh-focus-shadow:0 0 0 1px #ffffffbf,0 0 9px #d7ecff38;--gh-card-lift:-12px;--gh-card-scale:1.045}
:is(#game-hub-control-center,.gbs-root)[data-gh-focus-scope] :is(button,[role=button],input,textarea,[role=slider],[data-gh-control]){transition:transform var(--gh-focus-time) var(--gh-focus-ease),box-shadow var(--gh-focus-time) ease,border-color var(--gh-focus-time) ease!important;transform-origin:center center}
:is(#game-hub-control-center,.gbs-root)[data-gh-focus-scope] :is(button,[role=button],input,textarea,[role=slider],[data-gh-control]):not([data-gh-focus]){outline:none!important}
:is(#game-hub-control-center,.gbs-root)[data-gh-focus-scope] :is(.gbs-focus,.gbs-message-focus,.gpfocus):not([data-gh-focus]){box-shadow:none!important;outline:none!important}
:is(#game-hub-control-center,.gbs-root)[data-gh-focus-scope] [data-gh-focus]{outline:1px solid #ecf5ff!important;outline-offset:2px!important;box-shadow:0 0 12px #a9d4ff45!important;position:relative;z-index:2}
/* One shell for social, news, activity and trophy cards. Leave the bottom
   edge anchored during expansion. Lighting stays above cover art. */
#game-hub-control-center[data-gh-focus-scope] .gcc-cards .gcc-card {
 --cc-rim:#d3e3f52b;
 --cc-depth:0 .15vw .3vw #02050b38,0 .55vw 1vw -.32vw #01030a69;
 --cc-shine:.42;
 isolation:isolate;
 border:1px solid var(--cc-rim)!important;
 border-radius:1.04vw!important;
 background:linear-gradient(155deg,#232933f5,#191d25f5 48%,#14171ef7)!important;
 box-shadow:var(--cc-depth)!important;
 outline:none!important;
 transition:none!important;
}
#game-hub-control-center[data-gh-focus-scope] .gcc-cards .gcc-card::after {
 content:""!important;display:block!important;position:absolute;inset:0;z-index:4;
 pointer-events:none;border-radius:calc(1.04vw - 1px);
 background:radial-gradient(ellipse 105% 55% at 8% -12%,#e2f3ff3d,transparent 85%),
            linear-gradient(115deg,#ecf7ff09,transparent 38%,transparent 76%,#accaff08);
 box-shadow:inset 0 1px #f9fdff96,inset 1px 0 #e1eeff47,inset -1px 0 #bedbff38,
            inset 0 -1px #05081180,inset 0 .18vw .48vw #cdf0ff30;
 opacity:var(--cc-shine);transition:none!important;
}
@media(hover:hover){
 #game-hub-control-center .gcc-cards .gcc-card:where(:hover:not(:disabled)){
  --cc-rim:#d8eaff69;--cc-shine:.74;
  --cc-depth:0 .24vw .42vw #02050b44,0 .72vw 1.25vw -.32vw #01030a80;
 }
}
#game-hub-control-center .gcc-cards .gcc-card:is([data-gh-focus],.ga-origin):not(:disabled){
 --cc-rim:#d8edffa6;--cc-shine:1;
 --cc-depth:0 .32vw .58vw #02050b58,0 .92vw 1.55vw -.32vw #01030a91,0 0 .64vw #bbdeff26;
 z-index:3;
}
@media(prefers-reduced-motion:no-preference){
 #game-hub-control-center[data-gh-focus-scope][data-motion=true] .gcc-cards .gcc-card{
  transition:border-color 155ms ease-out,box-shadow 220ms var(--gh-focus-ease)!important;
 }
 #game-hub-control-center[data-gh-focus-scope][data-motion=true] .gcc-cards .gcc-card::after{
  transition:opacity 210ms var(--gh-focus-ease)!important;
 }
}
/* Keep a fixed contact shadow in Performance mode. Only the soft
   directional light and rim need to fade as focus moves. */
#game-hub-control-center[data-material=Performance] .gcc-cards .gcc-card{
 box-shadow:0 .32vw .65vw -.12vw #01030a85,0 .08vw .18vw #0004!important;
}
@media(prefers-reduced-transparency:reduce){
 #game-hub-control-center[data-gh-focus-scope] .gcc-cards .gcc-card::after{display:none!important}
}
#game-hub-control-center[data-gh-focus-scope] :is(.gcc-card,.gcc-dock-item){transform:none!important;border-color:#d3dfef42!important;outline:none!important}
#game-hub-control-center[data-gh-focus-scope] .gcc-dock-item{border-color:transparent!important;box-shadow:none!important}
#game-hub-control-center[data-gh-focus-scope] .gcc-dock-item[data-gh-focus]{transform:none!important;border-color:#fff!important;box-shadow:var(--gh-focus-shadow)!important;outline:none!important}
#game-hub-control-center[data-gh-focus-scope] .gcc-dock-label{opacity:0;transform:translateX(-50%);transition:none;max-width:15vw;overflow:hidden;text-overflow:ellipsis}
#game-hub-control-center[data-gh-focus-scope] .gcc-dock-item[data-gh-focus] .gcc-dock-label{opacity:1;transform:translate(-50%,0)}
#game-hub-control-center[data-gh-focus-scope] :is(.gcc-utility,.gcc-setting-row)[data-gh-focus]{border-radius:5px!important;outline-offset:-2px!important;background-color:#d8eaff12!important}
#game-hub-control-center .gcc-dock-item>.gcc-start-glyph{position:absolute;top:-12%;right:-12%;z-index:5;width:38%!important;height:38%!important;fill:#15171d;stroke:white;stroke-width:1.7;opacity:0;transition:opacity 200ms ease;pointer-events:none}
#game-hub-control-center .gcc-dock-item:is(:hover,:focus-visible,.gpfocus,[data-gh-focus])>.gcc-start-glyph{opacity:1}
#game-hub-control-center:has(.ga-carousel:not([inert]) .ga-game:hover) .ga-options-hint{opacity:1}
#game-hub-control-center .ga-options-hint{opacity:0;transition:opacity 180ms ease;bottom:calc(var(--gh-footer-clearance,0px) + 44px)!important}
#game-hub-control-center[data-gh-hint="Options"] .ga-options-hint,#game-hub-control-center[data-gh-hint="Details"] .ga-options-hint{opacity:1}
#game-hub-control-center .ga-options-hint::after{content:attr(data-label)}
#game-hub-control-center[data-gh-hint="Details"] .ga-options-hint::after{content:'Details'}
#game-hub-control-center .gcc-bottom>footer[data-cc-row="2"]{bottom:max(2.5vh,12px,env(safe-area-inset-bottom))!important;opacity:.85!important;font-size:clamp(10px,.85vw,20px)!important}
#game-hub-control-center[data-game] .gcc-bottom>footer[data-cc-row="2"]{
 left:auto;right:2.5%;bottom:3.5vh!important;opacity:1!important;z-index:5
}
#game-hub-control-center[data-game] footer:not(:hover,:focus-within,:has([data-gh-focus])) .gcc-utilities{
 position:absolute;right:0;bottom:0;opacity:0;pointer-events:none
}
#game-hub-control-center[data-game] footer:not(:hover,:focus-within,:has([data-gh-focus])):before{
 content:"Options";padding:.55vw;color:#ddd;font-size:1.05vw
}
#game-hub-control-center[data-game]:is([data-gh-hint=Options],[data-gh-hint=Details]) footer:before,
#game-hub-control-center[data-game] footer[inert]{visibility:hidden}
#game-hub-control-center[data-game] footer .gcc-utilities{
 padding:.55vw;gap:.45vw!important;background:#161920fa;border:1px solid #ffffff38;border-radius:.6vw;font-size:1.15vw
}
#game-hub-control-center[data-game] .gcc-bottom>footer[data-cc-row="2"]:is(:hover,:focus-within,:has([data-gh-focus])){bottom:11vh!important}
#game-hub-control-center[data-game] footer:hover:after{content:"";position:absolute;top:100%;height:10vh;right:0;width:7vw}
#game-hub-control-center[data-material=Performance] [data-gh-gloss]::after{background:linear-gradient(150deg,#fff2,transparent)!important;box-shadow:none!important;transition:none!important}
#game-hub-control-center[data-material=Balanced] [data-gh-gloss]::after{box-shadow:inset 0 1px #fff6!important}
@media(prefers-reduced-transparency:reduce){
 #game-hub-control-center [data-gh-gloss]::after{display:none!important}
 #game-hub-control-center .gcc-dock .gcc-dock-selection{background:#42454b!important}
}
#game-hub-control-center footer .gcc-utility{font-size:inherit!important;padding:.45em!important}
#game-hub-control-center .gcc-preview{position:absolute;inset:0;opacity:0;visibility:hidden;pointer-events:none;transform:translateY(12px);transition:opacity 110ms ease,transform 150ms var(--gh-focus-ease),visibility 0s 110ms}
#game-hub-control-center .gcc-preview[data-active=true]{opacity:1;visibility:visible;pointer-events:auto;transform:none;transition:opacity 220ms ease,transform 220ms var(--gh-focus-ease),visibility 0s}
#game-hub-control-center .gcc-preview:not([data-preview=game]){width:min(74vw,100%);height:100%;padding:22px 12px}
#game-hub-control-center .gcc-preview .gcc-section{width:min(50vw,100%);height:100%;max-height:100%;overflow:auto;padding:1.2vw 1.6vw}
#game-hub-control-center .gcc-preview .gcc-section-list{height:auto;max-height:65%}
#game-hub-control-center .gcc-preview .gcc-section h2{margin:0 0 1vh}
#game-hub-control-center .gcc-preview .gcc-section-item{font-size:clamp(13px,1.35vw,28px)!important}
#game-hub-control-center .gcc-preview .gcc-section-item span{font-size:clamp(11px,1vw,21px)}
@media(max-height:650px){#game-hub-control-center .gcc-dock{top:79%!important}#game-hub-control-center .gcc-cards{top:30%!important}#game-hub-control-center .ga-options-hint{bottom:calc(var(--gh-footer-clearance,0px) + 41px)!important}#game-hub-control-center footer{left:3%;right:3%}}
@media(prefers-reduced-motion:reduce){:is(#game-hub-control-center,.gbs-root)[data-gh-focus-scope]{--gh-card-lift:0px;--gh-card-scale:1}:is(#game-hub-control-center,.gbs-root)[data-gh-focus-scope] *{transition:none!important;animation:none!important}#game-hub-control-center[data-gh-focus-scope] .gcc-dock-item[data-gh-focus]{transform:none!important}}
:is(#game-hub-control-center,.gbs-root)[data-motion=false]{--gh-card-lift:0px;--gh-card-scale:1}
:is(#game-hub-control-center,.gbs-root)[data-motion=false] *{transition:none!important;animation:none!important}
#game-hub-control-center[data-motion=false] .gcc-dock-item[data-gh-focus]{transform:none!important}
`;
