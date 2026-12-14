import {consoleMotion} from './console-motion';
export const storeStyle=`
.cs-store .cs-browse-tile{aspect-ratio:1.65;border:1px solid #ffffff16;border-radius:1vw;background:linear-gradient(140deg,#33485c,#192332 80%);gap:.9vw}
.cs-store .cs-browse-tile:nth-child(4n+2){background:linear-gradient(145deg,#3e405d,#212637)}
.cs-store .cs-browse-tile:nth-child(4n+3){background:linear-gradient(145deg,#2e4e51,#192831)}
.cs-browse-heading{display:flex;justify-content:space-between;gap:2vw;align-items:center;margin-bottom:3vh}
.cs-browse-heading h1{font-size:clamp(24px,3vw,72px);font-weight:400;margin:0}
.cs-browse-heading .cs-actions{align-items:center}
.cs-browse-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1.2vw}
.cs-store .cs-browse-item{display:flex;flex-direction:column;justify-content:center;min-height:9vh;padding:1.1vw;gap:.4vw;border-radius:.8vw;background:linear-gradient(145deg,#243346,#18212b);border:1px solid #ffffff18}
.cs-browse-item strong{font-size:1.2vw;font-weight:500}.cs-browse-item small{font-size:1vw;color:#c6d5e2}
.cs-store .cs-browse-item.has-art{padding:0 0 .9vw;overflow:hidden;justify-content:flex-start}
.cs-browse-item.has-art strong,.cs-browse-item.has-art small{padding:0 .85vw}
.cs-browse-art{position:relative;aspect-ratio:1}.cs-browse-article{max-width:70ch;white-space:pre-line;line-height:1.6}

.cs-store{position:fixed;inset:0;z-index:20;background:radial-gradient(ellipse at 85% 80%,#2c2e2e,transparent 54%),linear-gradient(112deg,#0b1011,#151718 65%,#101011);color:#f5f5f5;font-family:inherit}
.cs-store header{position:relative;height:12vh;display:flex;align-items:center;gap:2.3vw;padding-left:2.5vw;font-size:2.2vw;font-weight:300}.cs-store header svg,.cs-store header img{width:4.2vw;height:4.2vw;object-fit:cover}
.cs-store nav{position:relative;margin:0 8.9vw;height:8vh;display:flex;align-items:center;gap:2.4vw}.cs-store nav aside{flex:1}.cs-store nav .cs-control{font-size:1.45vw;color:#aaa}.cs-store nav .active,.cs-store nav .cs-focus{color:white}
.cs-control{position:relative;cursor:pointer;border-radius:3px}.cs-focus,.cs-control:focus-visible{outline:2px solid #edf2f8;outline-offset:3px}.cs-scroll{position:absolute;inset:21vh 0 0;padding:0 8.9vw 10vh;overflow:auto;scrollbar-width:none;scroll-padding:4vh}.cs-store:has(article) .cs-scroll{top:14vh}
.cs-scroll section{margin:3vh 0 5vh}.cs-store h2{font-size:1.55vw;font-weight:400;margin:0 0 1.7vh}.cs-layout{display:grid;gap:1.6vw}.mosaic{grid-template-columns:2.13fr 1fr 2.13fr 1fr;grid-template-rows:repeat(2,12.35vw);grid-auto-flow:column}.mosaic>:is(:first-child,:nth-child(4)){grid-row:span 2}.cs-layout img{width:100%;height:100%;object-fit:cover;display:block}.cs-game span,.cs-editorial strong{position:absolute;inset:auto 0 0;padding:2vw 1vw .8vw;background:linear-gradient(transparent,#080808df);font-size:1.3vw}.cs-game:not(.cs-focus):not(:hover) span{opacity:0}.strip{display:flex;overflow:auto;scrollbar-width:none;padding:4px;margin:-4px;width:calc(100% + 8vw)}.strip>*{flex:none;width:26.3vw;aspect-ratio:1}.three,.four,.five,.two{grid-template-columns:repeat(3,1fr)}.four{grid-template-columns:repeat(4,1fr)}.five{grid-template-columns:repeat(5,1fr);gap:1vw}.two{grid-template-columns:repeat(2,1fr)}.three>*,.four>*,.five>*{aspect-ratio:1;background:#272829}.banner>*{height:31vw}.cs-editorial{overflow:hidden}/* TrailerHero attaches to the artwork parent and applies relative positioning.
   Keep that host behind Store controls at the full viewport size. */
.cs-store>.cs-product-backdrop{position:absolute!important;inset:0;width:100%;height:100%;overflow:hidden;pointer-events:none;isolation:isolate;z-index:-1}
.cs-store:has(>.cs-product-backdrop){isolation:isolate}
.cs-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.72}.cs-store:has(.cs-bg){background:#050607}.cs-scroll article{position:relative;padding:11vh 0 8vh;min-height:56vh;text-shadow:0 1px 6px black}.cs-logo{display:block;width:29vw;height:16vh;object-fit:contain;object-position:left center}.cs-scroll article p{width:43vw}.cs-actions{display:flex;gap:1vw}.cs-actions>*{padding:1vw 2vw;border-radius:99px;background:#242529}.cs-actions>.cs-focus{background:white;color:#111}.cs-scroll summary{position:absolute;right:0;bottom:10vh;background:#111b;padding:1vw}.cs-viewer{position:absolute;inset:0;background:#050505;display:grid;place-items:center}.cs-viewer img{max-width:100%;max-height:100vh}.legal{background:#171819;padding:2vw}

.cs-cover{position:absolute;inset:0;overflow:hidden;background:#24282c center/cover;display:grid;place-items:center}.cs-cover b{position:absolute;bottom:12%;text-align:center;padding:0 6%;color:white;text-shadow:0 1px 5px black}.cs-store .cs-cover .cs-capsule{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}.cs-store .cs-cover img[hidden]{display:none}.cs-story{background:#212326;padding:1em;margin-bottom:.6em}.cs-story small{float:right;color:#bbb}.cs-excerpt{overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.cs-account-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:1.4vw}.cs-account-art{aspect-ratio:1}.cs-account-action{padding:.5em .8em;background:#292c30;margin:.25em}.cs-toast{position:fixed;right:4vw;top:4vh;background:#191b20;padding:1em;z-index:3}.cs-store .strip>.cs-trailer-preview{width:46.75vw;aspect-ratio:16/9;align-self:center;background:black}
.cs-trailer-preview img{position:absolute;inset:0}
.cs-trailer-preview b{position:absolute;bottom:.75em;left:.75em;padding:.3em .8em;border-radius:2em;background:#080808c9;color:white}
.cs-viewer:has(video){box-sizing:border-box;padding-bottom:10vh}
.cs-viewer video{width:min(96vw,152vh);aspect-ratio:16/9;height:auto;object-fit:contain;background:black}.cs-media-tools{position:absolute;bottom:3vh;display:flex;background:#191a1b}.cs-media-tools>*{padding:.8em}.cs-query{max-width:45vw}

.cs-store header img{object-fit:contain}.cs-store:has(nav) .cs-scroll{top:22vh}.cs-store:not(:has(nav)) .cs-scroll{top:14vh}.cs-scroll{overscroll-behavior:contain;padding-top:1vh;box-sizing:border-box}.cs-scroll article .cs-actions>:first-child{min-width:9vw;text-align:center}.cs-scroll article [aria-label="More options"]{width:3.5vw;height:3.5vw;padding:0;display:grid;place-items:center}.cs-scroll article small{text-transform:capitalize}.cs-account-grid h3{font-size:1.2vw;line-height:1.3;height:2.6em;margin:.7em 0 .2em;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.cs-account-grid p{margin:.3em 0;min-height:1.4em}.cs-account-grid .cs-account-action,.cs-recent .cs-control{display:inline-block;border-radius:2em;padding:.45em .8em;font-size:.85em}.cs-store .cs-category{display:grid;align-content:center;justify-items:center;gap:1em;background:radial-gradient(at 50% 25%,#334255,#19202a 80%);text-align:center}.cs-category svg{font-size:4vw}.cs-recent{display:flex;gap:.6em;align-items:center;margin:1em 0}.cs-recent .cs-control{background:#292c30}.cs-store input:focus-visible{outline:2px solid white}.cs-scroll article p{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.cs-filter-options{flex-wrap:wrap}.cs-store [aria-pressed=true]{box-shadow:inset 0 0 0 1px #c5d3e4}.cs-store .cs-account-art{overflow:visible}

.cs-store .cs-scroll{contain:paint}.cs-editions{display:flex;flex-wrap:wrap}.cs-editions .cs-control{max-width:36em;background:#242529;padding:.8em 1.4em;border-radius:2em}
.cs-store .cs-story{width:fit-content;max-width:min(56vw,52em);box-sizing:border-box}
.cs-store .cs-story small{float:none;margin-inline-start:1em}
.cs-store .cs-story:is([data-story-focus],.cs-focus,:focus,:focus-visible){outline:0;box-shadow:inset 3px 0 #edf2f8;background:#30353c}
.cs-store .cs-control:focus{outline:2px solid #edf2f8;outline-offset:2px}
.cs-store .cs-actions>.cs-toast{position:fixed;max-width:32vw;padding:.65em 1em;pointer-events:none}
@media (prefers-reduced-motion:no-preference){
 .cs-store[data-motion=true] .cs-game .cs-cover{transition:transform ${consoleMotion.tileMs}ms ${consoleMotion.easeOut};border-radius:inherit}
 .cs-store[data-motion=true] .cs-game:is(.cs-focus,:focus-visible){z-index:1;outline:0}
 .cs-store[data-motion=true] .cs-game:is(.cs-focus,:focus-visible) .cs-cover{outline:2px solid #f1f4f8;outline-offset:2px}
 .cs-store[data-motion=true] nav .cs-control{transition:color 140ms ease-out}
 .cs-store[data-motion=true] .cs-game span{transition:opacity ${consoleMotion.focusMs}ms ease-out}
 .cs-store[data-motion=true] .cs-viewer{animation:cs-reveal 230ms ease-out}
}
@keyframes cs-reveal{from{opacity:0} }
.cs-game .cs-discount{position:absolute;z-index:1;top:.55em;left:.55em;padding:.18em .45em;border-radius:.25em;background:#b6ed84;color:#15220d;font-weight:700;line-height:1.2;pointer-events:none}

.cs-points .cs-actions{margin-bottom:1.4vw}
.cs-store .cs-points .cs-reward{display:flex;flex-direction:column;gap:.35em;align-items:stretch;text-align:left;height:auto;aspect-ratio:auto;padding:.7vw;background:#20252b;border-radius:.5vw}
.cs-store .cs-reward :is(img,video){position:static;width:100%;height:9vw;object-fit:contain;background:#16191d}
.cs-reward strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cs-reward small{color:#c6d6e7}
.cs-reward-preview :is(img,video){max-width:60vw;height:28vh;object-fit:contain}
.cs-points [aria-disabled=true]{opacity:.55}

.cs-store .cs-chips{display:flex;gap:.7em;overflow-x:auto;scrollbar-width:none;padding:.45em .25em}
.cs-store .cs-chip{border-radius:2em;background:#292b2e;padding:.45em .9em;white-space:nowrap;flex:none}
.cs-store .cs-chip.active{box-shadow:inset 0 0 0 1px silver;background:#414449}
.cs-store .cs-discovery-shelf>header{position:static;display:flex;align-items:center;justify-content:space-between;height:auto;padding:0;margin:0 0 .6em}
.cs-store .cs-discovery-shelf>header .cs-chip{font-size:clamp(12px,1.1vw,22px);margin-left:auto}
.cs-store .cs-discovery-shelf small,.cs-gift-person small{display:block;font-size:.85em;color:#d3d5da}
.cs-store .cs-shelf-loading{height:12vw;background:linear-gradient(105deg,#242629,#333639,#242629);border-radius:.5em}
.cs-store .cs-game .cs-friend-avatar{position:static;width:1.4em;height:1.4em;border-radius:50%;object-fit:cover}
.cs-store .cs-scroll article summary{background:transparent;text-shadow:0 1px 5px #111;border-inline-start:2px solid #ccc;padding:.4em .85em}
.cs-store .cs-scroll article>p{background:radial-gradient(ellipse at left,#0008,transparent);text-shadow:0 1px 4px #111}
.cs-store .cs-gift{display:grid;place-items:center;background:#090b10da;z-index:8}
.cs-store .cs-gift-panel{box-sizing:border-box;background:linear-gradient(130deg,#30343a,#15171b 60%);border-radius:1.2em;width:min(88vw,42em);max-height:88vh;overflow:auto;padding:1.4em 2em;box-shadow:0 1em 4em #0008}
.cs-store .cs-gift-menu .cs-gift-panel{width:max-content;max-width:90vw}
.cs-store .cs-gift-panel .cs-control{padding:.6em 1em;margin:.2em;border-radius:.7em}
.cs-store .cs-gift-panel .cs-gift-art{position:static;width:100%;height:16vh;object-fit:cover;border-radius:.6em}
.cs-store .cs-gift-person{display:flex;align-items:center;gap:.65em;text-align:left}
.cs-store .cs-gift-panel .cs-gift-person img{position:static;width:2.4em;height:2.4em;border-radius:50%}

.cs-store .cs-chips>.cs-chip{width:auto;aspect-ratio:auto;min-height:2.2em;font-size:clamp(12px,1.2vw,24px)}
.cs-store .cs-discovery .cs-game{width:clamp(130px,16.8vw,450px);aspect-ratio:1}
.cs-store .cs-expanded .cs-actions{display:flex;flex-wrap:wrap;gap:.4em}
.cs-store .cs-discovery .five .cs-game{width:100%}
.cs-store .cs-discovery .cs-game span{opacity:1;background:linear-gradient(transparent,#0a0b0ee8 55%);padding:2.3em .7em .55em}
.cs-store .cs-discovery .cs-game small{font-size:.75em}
.cs-store .cs-gift-panel [aria-disabled=true]{opacity:.55}

.cs-install{position:fixed;inset:0;z-index:100;display:grid;place-items:center;background:#05070bd9;color:#fafafa}
.cs-install-panel{width:min(36rem,88vw);max-height:89vh;overflow:auto;padding:clamp(1rem,3vh,2rem);border:1px solid #88919b;border-radius:1.25rem;background:linear-gradient(150deg,#30343b,#101216 75%);box-shadow:0 1rem 4rem #0008;animation:cs-install-in .18s ease-out}
.cs-install-panel>img{width:100%;max-height:22vh;object-fit:cover;border-radius:.65rem}.cs-install-panel h2{margin:.6em 0 .25em}.cs-install-panel .cs-control{display:inline-flex;margin:.25em;padding:.5em 1.1em;border-radius:2em;background:#343940;color:white}.cs-install-panel [aria-pressed=true]{box-shadow:inset 0 0 0 1px #c5cbd1}.cs-install-panel footer{display:flex;justify-content:flex-end}.cs-install-panel .cs-focus,.cs-install-panel .cs-control:focus{outline:3px solid white}.cs-install-panel [aria-disabled=true]{opacity:.55}@keyframes cs-install-in{from{opacity:0;transform:translateY(.5rem)}to{opacity:1;transform:none}}@media(prefers-reduced-motion:reduce){.cs-install-panel{animation:none}}

.cs-store:not([data-product]){background:radial-gradient(ellipse at 75% 88%,#30282788,transparent 68%),linear-gradient(128deg,#040507,#0c0d10 48%,#201d1e)}
.cs-store:not([data-product])>header{height:14vh;gap:2.25vw;font-size:1.58vw;color:#e1e1e3;font-weight:300}
.cs-store:not([data-product])>header svg{box-sizing:border-box;padding:1.05vw;border-radius:.7vw;background:linear-gradient(140deg,#11151b,#090b0f);color:#4ab6ef}
.cs-store nav{height:6vh;gap:1vw}
.cs-store nav .cs-control{font-weight:300;font-size:1.55vw;padding:.8vw 1.2vw;display:flex;align-items:center;color:#aaa9ae}
.cs-store nav .cs-control:first-child{margin-left:-1.2vw}
.cs-store nav .cs-control:is(.active,:focus,.cs-focus,:hover){color:white}
.cs-store>nav .cs-control{border-bottom:0;text-decoration:none;box-shadow:none;border-radius:.28vw}
.cs-store>nav .cs-control:is(.active,:focus,.cs-focus,:hover){background:linear-gradient(135deg,#ffffff33,#ffffff0e)}
.cs-store nav svg{color:#eee;font-size:1.85vw}
.cs-store:not([data-product]) h2{font-size:1.29vw;font-weight:300;color:#dedde0;margin-bottom:2.3vh}
.cs-store:not([data-product]) .cs-scroll section{margin:2.4vh 0 6vh}
.cs-store .cs-tile,.cs-poster{position:absolute;inset:0;overflow:hidden;border-radius:2px;background:#181a20}
.cs-store .cs-game:has(.cs-tile):is(:focus,.cs-focus,:hover),.cs-store .cs-promotion:is(:focus,.cs-focus,:hover){outline:2px solid #e9e4d9;outline-offset:2px}
.cs-store .cs-poster img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.cs-store .cs-poster img:first-child{object-fit:cover;filter:blur(16px) brightness(.55);transform:scale(1.14)}
.cs-store .cs-tile .cs-capsule[data-wide=true]{object-fit:contain;backdrop-filter:blur(22px) brightness(.55)}
.cs-store .cs-tile .cs-capsule{position:absolute;inset:0;object-fit:cover;object-position:center 44%}
.cs-store .cs-tile .cs-reveal .cs-friend-avatar{display:inline-block;width:1.5vw;height:1.5vw;margin-left:.4vw;border-radius:50%}
.cs-store .cs-account-art .cs-tile img{width:100%;height:100%}
.cs-store .cs-cart-list>div{display:flex;align-items:center;gap:2vw;border-bottom:1px solid #ffffff25;padding:1vw 0}
.cs-store .cs-cart-list>div>img{width:12vw;aspect-ratio:2.14;object-fit:contain}
.cs-store .cs-cart-list h3{flex:1;font-weight:400;font-size:1.3vw}
.cs-store .cs-cart-list+.cs-control{margin-top:2vw;padding:1vw 2vw;border-radius:2vw;background:#f3f5fa;color:#12151b}
.cs-store .cs-event-art .cs-poster img:last-child{object-fit:contain}
.cs-store .cs-promotion strong{opacity:0}
.cs-store .cs-promotion:is(:hover,:focus,.cs-focus) strong,.cs-store .cs-promotion:not(:has(img)) strong{opacity:1}

.cs-caption,.cs-promotion strong{position:absolute;inset:auto 0 0;padding:4vw 1.2vw 1.35vw;background:linear-gradient(transparent,#060609e0);color:white;font-size:1.22vw;font-weight:400;text-shadow:0 1px 4px black}
.cs-price{display:flex;align-items:center;gap:.42vw;font-size:max(12px,.98vw);font-weight:600;min-height:1.25em}
.cs-price[data-sale=true]{color:#ffdb46}.cs-price b{background:#ffda36;color:#191a20;padding:.12em .4em;text-shadow:none;font-size:.88em}.cs-price del{color:#c2c2c2;font-weight:400}
.cs-reveal{opacity:0;margin-bottom:1vw;transform:translateY(.4vw)}
.cs-reveal>div,.cs-promotion strong{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cs-reveal small{display:inline-block;background:#eee;color:#141416;text-shadow:none;padding:.2em .6em;border-radius:2px;font-size:.8vw;letter-spacing:.12em;margin-bottom:.8vw;font-weight:600}
.cs-game:is(:focus,.cs-focus,:hover) .cs-reveal{opacity:1;transform:none}
.cs-game:not(:focus,:hover,.cs-focus) .cs-caption{background:linear-gradient(transparent 45%,#070709df)}
.cs-store .cs-deals>*{aspect-ratio:4/3}
.cs-store .cs-promotions>*{width:19.35vw;aspect-ratio:4/5}
.cs-event-art{position:relative;height:34vh;margin-top:1.2vh}
.cs-event h1{font-size:2vw;font-weight:400;margin:1vw 0 .3vw}
.cs-event p{font-size:1.1vw;color:#d6d8de;max-width:65vw;line-height:1.4}
.cs-event-actions,.cs-options{display:flex;gap:1vw}
.cs-options{flex-direction:column;width:35vw}
.cs-event-actions .cs-control,.cs-options .cs-control{display:flex;gap:.8vw;align-items:center;background:#ffffff15;border-radius:.4vw;padding:.9vw 1.5vw;font-size:1.2vw}
.cs-event-actions .cs-control:focus,.cs-options .cs-control:focus{background:#ffffff30}
@media(prefers-reduced-motion:no-preference){.cs-store[data-motion=true] .cs-reveal{transition:opacity .15s,transform .18s}}

.cs-store .cs-tile .cs-stable{background:linear-gradient(145deg,#232830,#10131b);transform:none;transition:none}
.cs-store .cs-tile .cs-stable .cs-capsule{width:100%;height:100%;object-fit:cover;transform:none;transition:none}
.cs-store .cs-tile .cs-stable[data-wide=true] .cs-capsule{object-fit:contain}
.cs-store .cs-tile .cs-extension{position:absolute;inset:0;object-fit:cover;width:100%;height:100%;filter:blur(14px) brightness(.7);transform:scale(1.12)}
.cs-store .cs-tile .cs-stable b{bottom:auto;font-size:1.2vw;overflow-wrap:anywhere}
.cs-store .cs-tile .cs-platform{display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;width:clamp(39px,3.24vw,128px);height:clamp(14px,1.14vw,46px);background:#f5f6f8;color:#13161b;padding:0;border-radius:.14vw;box-sizing:border-box;margin:0 .38vw .66vw 0;flex:none;line-height:1}
.cs-store .cs-platform svg{width:82%;height:auto;display:block}
.cs-store .cs-platform svg g{stroke-width:2.4}
.cs-store .cs-reveal,.cs-store .cs-game:is(:focus,.cs-focus,:hover) .cs-reveal{transform:none;transition-property:opacity}
.cs-store .cs-caption{pointer-events:none}
.cs-store .cs-price{height:1.45em;white-space:nowrap}
.cs-store .cs-scroll[hidden]{display:none!important}
`;
