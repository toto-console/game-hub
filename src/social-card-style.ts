/** Scroll only genuinely overflowing rows, never recenter visible cards. */
export function revealSocialCard(card:HTMLElement,smooth:boolean){
 const row=card.closest<HTMLElement>('.gcc-card-row');if(!row||row.scrollWidth<=row.clientWidth+1)return;
 const a=card.getBoundingClientRect(),b=row.getBoundingClientRect();
 const delta=a.left<b.left?a.left-b.left:a.right>b.right?a.right-b.right:0;
 if(delta)row.scrollBy({left:delta,behavior:smooth?'smooth':'auto'});
}
export const socialCardCSS=`
/* Four columns fit at full expansion. The news wrapper owns its own size. */
#game-hub-control-center .gcc-cards>.gcc-preview[data-preview="social"]{left:4vw;right:auto;width:85vw;max-width:none;height:100%;padding:0}
#game-hub-control-center .gcc-preview[data-preview="social"] .gcc-card-row{align-items:flex-end!important;justify-content:center!important;gap:.9vw!important;width:100%!important;padding:0 0 .3vh!important;overflow:visible!important}
#game-hub-control-center .gcc-preview[data-preview="social"] .gcc-card-row>.gcc-card,#game-hub-control-center .gcc-preview[data-preview="social"] .gcc-news-wrap{
 flex:none!important;width:calc(18.75vw + 3.85vw * var(--cc-expand,0))!important;
 height:calc(37vh + 11.3vh * var(--cc-expand,0))!important;min-width:0!important;border-radius:1.04vw!important}
#game-hub-control-center .gcc-preview[data-preview="social"] .gcc-card{transform:none!important;padding:clamp(14px,1.3vw,26px)!important}
#game-hub-control-center .gcc-preview[data-preview="social"] .gcc-card small{font-size:clamp(16px,1.25vw,25px)}
#game-hub-control-center .gcc-preview[data-preview="social"] .gcc-card strong{font-size:clamp(18px,1.55vw,30px)}
#game-hub-control-center .gcc-preview[data-preview="social"] .gcc-news{isolation:isolate;border-radius:inherit!important}
#game-hub-control-center .gcc-preview[data-preview="social"] .gcc-news-art{z-index:0;opacity:.9;object-fit:cover;object-position:center;width:22.6vw;height:48.3vh;inset:auto auto 0 50%;transform:translateX(-50%);transition:opacity 160ms ease}
#game-hub-control-center .gcc-preview[data-preview="social"] .gcc-news[data-gh-focus] .gcc-news-art{opacity:1}
#game-hub-control-center .gcc-preview[data-preview="social"] .gcc-news-shade{position:absolute;inset:0;z-index:1;pointer-events:none;background:linear-gradient(180deg,#050a130a 20%,#050a132b 40%,#050a13d9 76%,#050a13f2)}
#game-hub-control-center .gcc-preview[data-preview="social"] .gcc-news-label{z-index:2;position:absolute;top:clamp(14px,1.3vw,26px);left:clamp(14px,1.3vw,26px);font-size:clamp(13px,.95vw,18px)!important;text-shadow:0 1px 4px #000}
#game-hub-control-center .gcc-preview[data-preview="social"] .gcc-news-content{z-index:2;gap:5px;max-height:62%}
#game-hub-control-center .gcc-preview[data-preview="social"] .gcc-news-content:before{display:none}
#game-hub-control-center .gcc-preview[data-preview="social"] .gcc-news-content strong{font-size:clamp(18px,1.25vw,25px);line-height:1.2;margin:0;-webkit-line-clamp:2}
#game-hub-control-center .gcc-preview[data-preview="social"] .gcc-news-category{font-size:clamp(11px,.7vw,14px);letter-spacing:.09em;text-transform:uppercase;color:#cbd4e3}
#game-hub-control-center .gcc-preview[data-preview="social"] .gcc-news-headline{font-size:clamp(14px,.95vw,19px);line-height:1.3;-webkit-line-clamp:2}
#game-hub-control-center .gcc-preview[data-preview="social"] .gcc-news-date{font-size:clamp(12px,.75vw,15px);color:#b9c2d0}
#game-hub-control-center .gcc-preview[data-preview="social"] [data-news-expanded=true] .gcc-news-content{max-height:calc(100% - 32px);overflow-y:auto}
#game-hub-control-center .gcc-preview[data-preview="social"] [data-news-expanded=true] .gcc-news-headline{display:block;-webkit-line-clamp:unset}
#game-hub-control-center .gcc-preview[data-preview="social"] [data-news-expanded=true] .gcc-news-shade{background:#050a13d9}
`;
