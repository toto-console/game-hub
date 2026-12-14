/** Local layers follow the actual focus boxes, including during native scrolling.
 * No document mutation observer, floating rect, or continuously repainting shine. */
export function connectFocusGloss(doc:Document,enabled:()=>boolean,scopeOverride?:string){
 const style=doc.createElement('style');
 style.dataset.ghMaterial='silver';
 const targets=scopeOverride
  ?scopeOverride+' :is(a,button,[tabindex="0"],[role=button]):is(:focus-visible,.gpfocus)'
  :'.gh-home-module :is(.ghd-button,.ghl-control,.ghd-icon-button,.ghd-chip,.ghd-card,.ghd-infocard,.gh-detail-control).ghd-focused,.cs-store .cs-control.cs-focus,.gh-home-module .ghd-tile.ghd-focused>.ghd-tile-box';
 style.textContent=`
 :is(${targets}){
  outline:1px solid #f9fcffe0!important;outline-offset:2px!important;
  box-shadow:inset 0 1px #fff7,inset 0 -1px #d5eaff30,0 0 9px #deebff33,0 2px 6px #0006!important
 }
 ${scopeOverride?'':`
 .gh-home-module .ghd-tile.ghd-focused .ghd-tile-ring{opacity:0!important}
 .gh-home-module :is(.ghd-tile-small,.ghd-tile-normal,.ghd-infocard).ghd-focused{transform:none!important}
 .gh-home-module :is(.ghd-icon-button,.ghd-button).ghd-focused,
 .gh-home-module .ghd-scroller[data-game-hub] .ghd-buttons .ghd-button.ghd-focused,
 .cs-store>nav .cs-control.cs-focus{
  color:white!important;background:linear-gradient(145deg,#7278819e,#272d36ba 48%,#363942a8)!important;transform:none!important
 }
 .cs-store>nav .cs-control::after,.gh-home-module .ghd-buttons .ghd-button.ghd-focused::after{display:none!important}
 .cs-store>nav .cs-control{border-bottom:0!important;text-decoration:none!important}
 .gh-home-module .ghd-tile-box::before,.cs-store :is(.cs-tile,.cs-promotion)::before{
  content:"";position:absolute;inset:0;pointer-events:none;z-index:5;border-radius:inherit;opacity:0;
  background:linear-gradient(136deg,#ffffff26,transparent 44%,#ffffff0a 78%,#d9e8ff1a);
  box-shadow:inset 0 1px #fff9,inset 0 -1px #fff3
 }
 .gh-home-module .ghd-focused>.ghd-tile-box::before,.cs-store .cs-focus .cs-tile::before,.cs-store .cs-promotion.cs-focus::before{opacity:1}
 .cs-store .cs-game.cs-focus .cs-cover{outline:none!important}
 ${enabled()?`@media(prefers-reduced-motion:no-preference){
 .gh-home-module .ghd-tile-box::before,.cs-store[data-motion=true] :is(.cs-tile,.cs-promotion)::before{transition:opacity 160ms ease}
 }`:''}
 @media(prefers-reduced-transparency:reduce){
 .gh-home-module .ghd-tile-box::before,.cs-store :is(.cs-tile,.cs-promotion)::before{display:none}
 }
 `}
 `;
 doc.head.append(style);
 return ()=>{style.remove()};
}
