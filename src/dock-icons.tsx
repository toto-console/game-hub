// Dock-only silhouettes; social cards retain their original icon renderer.
export function DockIcon({name}:{name:string}){
 if(name==='people')return <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false" className="gcc-console-icon" fill="currentColor">
   <ellipse cx="16" cy="21" rx="14" ry="4.8" fill="none" stroke="currentColor" strokeWidth="2"/>
   <circle cx="13" cy="9" r="3.7"/><circle cx="21" cy="11" r="2.8"/>
   <path d="M6.7 20.6v-1.2a6.3 6.3 0 0 1 12.6 0v1.2c-3 .9-9.6.9-12.6 0Zm14.2-.3v-1c0-1.5-.4-3-1.2-4.3 4.3-1.3 7 1.9 6.8 4.8-1.4.4-3.5.6-5.6.5Z"/>
 </svg>;
 const solid:Record<string,string>={
 home:'M3 10.3 12 2l9 8.3V22h-6v-8H9v8H3Z',
 games:'M6 2h12v2H6ZM4 6h16v2H4ZM2 10h20v12H2Z',
 bell:'M12 2a2 2 0 0 1 2 2v.4c3 .8 4.5 3.3 4.5 6.6v4l2.2 3H3.3l2.2-3v-4c0-3.3 1.5-5.8 4.5-6.6V4a2 2 0 0 1 2-2ZM9.5 20h5a2.5 2.5 0 0 1-5 0Z',
 sound:'M2 8h5l6-5v18l-6-5H2Z',
 controller:'M6 6h12c2.5 0 3.7 5 4.5 12 .3 3-2.5 3-5.5-1H7c-3 4-5.8 4-5.5 1C2.3 11 3.5 6 6 6Zm.5 3v2h-2v2h2v2h2v-2h2v-2h-2V9Zm9.5 1a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4Zm3 3a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4Z',
 profile:'M12 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10ZM3 22v-2a9 9 0 0 1 18 0v2Z'
 };
 const line:Record<string,string>={music:'M9 18V5l12-3v14M9 8l12-3M9 18a3 2 0 1 1-6-1 3 2 0 0 1 6 1Zm12-2a3 2 0 1 1-6-1 3 2 0 0 1 6 1Z',download:'M12 2v13m-5-5 5 5 5-5M3 17v5h18v-5',mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0ZM5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8',power:'M12 2v10M6 5a9 9 0 1 0 12 0'};
 return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="gcc-console-icon">{solid[name]?<path d={solid[name]} fill="currentColor" fillRule="evenodd"/>:<path d={line[name]??line.power} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>}{name==='sound'&&<path d="M16 7a7 7 0 0 1 0 10m3-13a11 11 0 0 1 0 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>}</svg>;
}
export const dockIconCSS=`
/* Buttons are the positioning context. Badges are out of flow. */
#game-hub-control-center .gcc-dock .gcc-dock-item{
 isolation:isolate;flex:1 1 0!important;max-width:5.5vw!important;grid-template-columns:100%;grid-template-rows:100%;padding:0!important
}
#game-hub-control-center .gcc-dock .gcc-dock-item>.gcc-dock-avatar{width:2.28vw!important;height:2.28vw!important}
#game-hub-control-center .gcc-dock .gcc-dock-item>.ga-dock-cover{inset:50% auto auto 50%;transform:translate(-50%,-50%);width:2.7vw!important;height:2.7vw!important}
#game-hub-control-center .gcc-dock .gcc-dock-label{left:50%;transform:translateX(-50%);transition:none;max-width:20vw;text-align:center}
#game-hub-control-center .gcc-dock .gcc-dock-item[data-gh-focus] .gcc-dock-label{transition:opacity 125ms ease-out}
#game-hub-control-center[data-material=Performance] .gcc-dock-selection::after{display:none}

#game-hub-control-center .gcc-dock .gcc-dock-row{position:relative;z-index:1}
#game-hub-control-center .gcc-dock .gcc-dock-selection{position:absolute;left:50%;top:50%;z-index:-1;width:4.2vw;height:4.2vw;transform:translate(-50%,-50%);border-radius:50%;border:1px solid #f1f5ffdd;background:linear-gradient(145deg,#ffffff40,#b9c5d621 54%,#ffffff2c);box-shadow:inset 0 1px #fff8,0 0 9px #ffffff28;pointer-events:none;opacity:0;transition:opacity 85ms ease-out;overflow:hidden}
#game-hub-control-center .gcc-dock-item[data-gh-focus]>.gcc-dock-selection{opacity:1;transition-duration:125ms}
#game-hub-control-center .gcc-dock .gcc-dock-selection::after{content:'';position:absolute;inset:-40%;background:linear-gradient(115deg,transparent 35%,#ffffff65 49%,transparent 63%);transform:translateX(-70%)}
#game-hub-control-center .gcc-dock-item[data-gh-focus]>.gcc-dock-selection::after{animation:gcc-dock-sheen 180ms ease-out 1}
@keyframes gcc-dock-sheen{0%,35%{transform:translateX(-70%);opacity:0}50%{opacity:.5}75%,100%{transform:translateX(70%);opacity:0}}
#game-hub-control-center .gcc-dock .gcc-dock-item,#game-hub-control-center .gcc-dock .gcc-dock-item[data-gh-focus]{transform:none!important;background:transparent!important;border-color:transparent!important;box-shadow:none!important;outline:none!important}
#game-hub-control-center .gcc-dock .gcc-dock-item>svg{width:2.05vw!important;height:2.05vw!important;color:#f8f9fb!important;transition:color 100ms ease!important}
#game-hub-control-center .gcc-dock .gcc-dock-item[data-gh-focus]>svg{color:#fff!important}
#game-hub-control-center .gcc-dock .gcc-dock-item[data-gh-gloss]::after{display:none!important}
#game-hub-control-center[data-motion=false] .gcc-dock-selection,#game-hub-control-center[data-motion=false] .gcc-dock-selection::after{animation:none!important;transition:none!important}
@media(prefers-reduced-motion:reduce){#game-hub-control-center .gcc-dock-selection,#game-hub-control-center .gcc-dock-selection::after{animation:none!important;transition:none!important}}
`;
