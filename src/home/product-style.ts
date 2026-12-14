export const productStyle=`
.cs-store[data-product]{--edge:9.1vw;--action-height:6.8vh;--hero-bottom:3.7vh;isolation:isolate}
.cs-store[data-product]>header{box-sizing:border-box;height:12vh;padding:3.9vh 2.6vw 0;gap:2.3vw;font-size:1.6vw;font-weight:400}
.cs-product-square{position:relative;display:block;width:4.2vw;aspect-ratio:1;border-radius:.55vw;overflow:hidden}
.cs-store[data-product] header .cs-product-square img{width:100%;height:100%;object-fit:cover}
.cs-store[data-product]>.cs-scroll{top:14vh;padding:0 var(--edge) 10vh}
.cs-store[data-product] .cs-product-backdrop{background:radial-gradient(ellipse at 68% 34%,#303745,#10141c 64%,#080a10)}
.cs-store[data-product] .cs-product-backdrop:after{content:'';position:absolute;inset:0;background:
 linear-gradient(90deg,rgba(4,7,13,.77),rgba(6,9,17,.48) 21%,transparent 57%,transparent 76%,rgba(5,7,11,.16)),
 linear-gradient(0deg,rgba(4,6,10,.86),rgba(5,7,11,.35) 23%,transparent 49%,transparent 79%,rgba(6,8,12,.32))}
.cs-store[data-product] .cs-film:after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,#080b10ce,transparent 65%),linear-gradient(0deg,#08090cd4,transparent 49%,#07090b36)}
.cs-store[data-product] .cs-bg{opacity:1;image-rendering:auto;object-fit:cover}
.cs-store[data-product] article.cs-product-hero{box-sizing:border-box;height:73.7vh;min-height:0;padding:0;position:relative;font-weight:400;text-shadow:0 1px 3px #0008}
.cs-product-identity{position:absolute;top:24vh;left:0;width:60vw}
.cs-badges{display:flex;align-items:center;gap:.4vw;white-space:nowrap;height:3vh;font-size:clamp(9px,.83vw,21px)}
.cs-badges>*{box-sizing:border-box;display:grid;place-items:center;height:100%;padding:0 .48vw;border:1px solid #ddd9;border-radius:2px;color:white;background:#0a0d1480}
.cs-badges>b{background:#f2f2f2;color:#14161a;padding-inline:.65em}
.cs-badges svg{display:block;width:5em;height:auto}
.cs-product-logo{height:18vh;display:flex;align-items:center}
.cs-product-logo img{width:24vw;height:14vh;object-fit:contain;object-position:left center}
.cs-product-logo h1{font-weight:500;font-size:clamp(26px,3vw,78px);line-height:1.07;max-width:40vw}
.cs-product-social{margin-top:1.4vh;display:inline-flex;min-height:4.4vh;align-items:center;gap:.85vw;background:#090b10bd;padding:0 .55vw;font-size:clamp(11px,1.1vw,28px)}
.cs-friends-strip{display:inline-flex;align-items:center;padding:.3vh .25vw;background:transparent}
.cs-friends-strip img{width:1.85vw;height:1.85vw;border-radius:50%;object-fit:cover}
.cs-friends-strip img+img{margin-left:-.55vw}.cs-friends-strip img:last-of-type{margin-right:.35vw}
.cs-product-facts{box-sizing:border-box;position:absolute;right:0;top:20vh;bottom:var(--hero-bottom);width:19.4vw;padding:1.35vw;display:flex;flex-direction:column;gap:1.65vh;overflow:auto;background:#101114db;font-size:clamp(11px,.96vw,28px);line-height:1.38;color:#e4e5e7}
.cs-product-facts>strong{font-size:.94em;text-transform:uppercase;font-weight:600}
.cs-fact{display:flex;align-items:flex-start;gap:.8vw}.cs-fact svg{flex:none;width:1.45em;height:1.45em}
.cs-product-facts footer{margin-top:auto;border-top:1px solid #ffffff59;padding-top:1.6vh}
.cs-product-facts footer img{height:7vh;width:auto;vertical-align:middle;margin-right:.55vw}.cs-product-facts footer img:not([hidden])+b{border:0}.cs-product-facts footer b{display:inline-block;border:1px solid currentColor;padding:.32em .5em;border-radius:.2em}
.cs-store[data-product] article .cs-actions{position:absolute;left:0;bottom:var(--hero-bottom);gap:.9vw;align-items:center}
.cs-store[data-product] article .cs-actions>.cs-control{box-sizing:border-box;width:17.4vw;min-width:0;height:var(--action-height);padding:0 .5vw;display:inline-flex;align-items:center;justify-content:center;gap:.5em;text-align:center;font-size:clamp(12px,1.4vw,38px);line-height:1.1;font-weight:500;background:#222429dc;border-radius:999px}
.cs-store[data-product] article .cs-actions>:is([aria-label="More options"],[aria-label="Steam product information"]){width:var(--action-height);padding:0;border-radius:50%}
.cs-store[data-product] article .cs-actions>.cs-focus{color:#13151b;background:#f5f6f7}
.cs-store[data-product] .cs-product-gallery{width:100%;gap:1.7vw;box-sizing:content-box}
.cs-store[data-product] .cs-product-gallery>.cs-control{width:calc((100% - 5.1vw)/4);aspect-ratio:16/9;overflow:hidden;background:#191c22}
.cs-product-gallery b{position:absolute;bottom:.6vw;left:.6vw;padding:.25em .55em;background:#101218cf}
.cs-store[data-product] section:has(>.cs-product-gallery) h2{height:3vh;line-height:3vh;font-size:1.35vw;margin-bottom:1.7vh}
@media(max-aspect-ratio:5/4){.cs-store[data-product]{--edge:5vw}.cs-product-facts{width:29vw}.cs-product-logo img{width:38vw}.cs-product-identity{width:56vw}.cs-product-social{flex-wrap:wrap}.cs-store[data-product] article .cs-actions>.cs-control:not(:last-child){width:22vw}}

.cs-store[data-product] .cs-film{position:absolute;inset:0;z-index:-1;pointer-events:none}
.cs-film video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:black;opacity:0;transition:opacity 380ms ease}
.cs-film video.ready{opacity:1}
.cs-film:after{opacity:0}
.cs-film:has(video.ready):not([data-expanded]):after{opacity:1}
.cs-store[data-product]>header,.cs-store[data-product]>.cs-scroll,.cs-store[data-product] .cs-film:after{transition:opacity 280ms ease}
.cs-store:has(>.cs-film[data-expanded])>header,.cs-store:has(>.cs-film[data-expanded])>.cs-scroll{opacity:0;pointer-events:none}
.cs-store[data-product] .cs-product-gallery>.cs-control img{width:100%;height:100%;object-fit:cover;transform:none}
.cs-store[data-product] .cs-product-gallery>.cs-control{position:relative;flex-shrink:0;transform:none}
.cs-store[data-product] .cs-product-gallery>.cs-control:focus{outline:2px solid white;outline-offset:3px}
.cs-store[data-product] .cs-trailer-preview b{position:absolute;inset:auto 0 0;padding:1.7vw .8vw .65vw;background:linear-gradient(transparent,#03050aba);border-radius:0;display:flex;font-size:1.65vw}
.cs-store .cs-viewer.cs-cinema,.cs-store .cs-viewer.cs-wait{background:transparent;z-index:2;animation:none}
.cs-store .cs-viewer.cs-wait .cs-media-tools{align-items:center;padding:.35em 1em;border-radius:.5em}
@keyframes cs-film-enter{from{opacity:0}to{opacity:1}}
.cs-store[data-motion=true] .cs-film-panel{animation:cs-film-enter 280ms ease}
.cs-film-panel{position:absolute;bottom:0;left:0;right:0;padding:6vh 6vw 4vh;background:linear-gradient(transparent,#06080cc9 36%,#050609ef);font-size:1.4vw;transition:opacity 220ms}
.cs-cinema[data-show=false]{cursor:none}
.cs-cinema[data-show=false] .cs-film-panel{opacity:0}
.cs-transport,.cs-timeline,.cs-transport .cs-control{display:flex;align-items:center;gap:1vw}
.cs-transport,.cs-timeline{font-size:1.1vw;font-variant-numeric:tabular-nums}
.cs-timeline{margin:1vh 0 2vh}
.cs-timeline>div{position:relative;flex:1;height:1.2vw;cursor:pointer;background:linear-gradient(#ffffff44,#ffffff44) center/100% 3px no-repeat}
.cs-timeline i{position:absolute;left:0;top:calc(50% - 1.5px);height:3px;background:#fff6}
.cs-timeline i+i{background:white}
.cs-transport .cs-control{padding:.6vw;border-radius:.4vw;justify-content:center;min-width:2vw;min-height:2vw}
.cs-transport .cs-control:is(:focus,.cs-focus,:hover){background:#ffffff26;outline:1px solid white}
.cs-transport svg{font-size:2vw}
.cs-store[data-motion=false] .cs-film video,.cs-store[data-motion=false] .cs-film:after{transition:none}
`;
