import {consoleMotion} from './console-motion';
export const welcomeCSS=`
.gh-welcome{position:absolute;inset:0;pointer-events:none;color:#f5f5fb;--ghw-panel:#24214fef;--ghw-gap:1.3vw;font-size:1.18vw}
.ghw-background{position:fixed;inset:0;z-index:-1;overflow:hidden;background:radial-gradient(ellipse at 78% 48%,#7d858a 0%,#454b4f 43%,#171b20 80%)}
.ghw-background.ghw-home-background{position:absolute;z-index:0;pointer-events:none}
.ghw-home-background[data-shown=false]{opacity:0}
@media(prefers-reduced-motion:no-preference){
 .gh-home-module[data-motion=true] .ghw-home-background[data-motion=true]{transition:opacity ${consoleMotion.backdropMs}ms ${consoleMotion.crossfade}}
 .gh-home-module[data-motion=true] .gh-welcome[data-motion=true]>.ghw-viewport{animation:gh-welcome-arrive ${consoleMotion.revealMs}ms ${consoleMotion.easeOut} both}
}
@keyframes gh-welcome-arrive{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.ghw-background:after{content:"";position:absolute;inset:0;background:linear-gradient(0deg,#080c10c9,transparent 72%),linear-gradient(180deg,#11151acc,transparent 35%)}
.ghw-background>img,.ghw-background>video,.ghw-background>canvas{width:100%;height:100%;object-fit:cover}.ghw-existing{background:transparent}.ghw-existing .ghw-sculpture{display:none}
.ghw-sculpture{position:absolute;right:-5%;top:40%;width:65vw;height:60vw;border-radius:50%;background:linear-gradient(145deg,#c3cbd1,#66717a 55%,#28313a);box-shadow:inset 0 2vw 4vw #e5ecf04d;transform:rotate(-12deg)}
.ghw-sculpture i{position:absolute;top:-8vw;left:29vw;width:7vw;height:7vw;border:1.2vw solid #abb6c1;border-radius:50%;box-shadow:inset .4vw .4vw .4vw #fff5,.4vw .4vw .8vw #252d39}
.ghw-sculpture b{position:absolute;top:-16vw;left:30vw;width:6vw;height:6vw;border:.8vw solid #aab4bc;transform:rotate(32deg);box-shadow:.4vw .4vw .6vw #2226}
.ghw-sculpture em{position:absolute;top:5vw;left:15vw;width:5vw;height:5vw;border:.7vw solid #96a4b2;transform:rotate(50deg)}
.ghw-toolbar{position:absolute;top:43.5vh;left:6vw;right:4vw;display:flex;align-items:center;gap:1.2vw;pointer-events:auto;height:5vh}
.ghw-control{cursor:pointer;display:flex;align-items:center;justify-content:center;gap:.6vw;border:0;border-radius:2vw;background:var(--ghw-panel);padding:.65vh 1.2vw;min-height:3.7vh;box-sizing:border-box;color:inherit;font:inherit;outline:none}
.ghw-toolbar .ghw-control:nth-child(2){color:#e7c351}.ghw-toolbar .ghw-control:nth-child(3){margin-left:auto;background:#24242c99}
.ghw-control svg{width:1.5em;height:1.5em;flex-shrink:0}.ghw-offline{font-size:.85em;color:#ddd}
.ghw-viewport{position:absolute;left:6vw;right:0;top:50.6vh;height:47vh;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;pointer-events:auto;padding:5px 1.5vw 5px 5px;box-sizing:border-box;overscroll-behavior:contain}
.ghw-grid{display:grid;grid-template-rows:repeat(3,13.75vh);grid-auto-flow:column;gap:2.1vh 1.3vw;width:max-content;padding-right:4vw}
.ghw-widget{position:relative;box-sizing:border-box;min-width:0;overflow:hidden;padding:1.7vh 1.25vw;background:var(--ghw-panel);border-radius:1.05vw;outline:none;cursor:pointer;box-shadow:0 .4vh 1vh #080b171a;isolation:isolate}
.ghw-widget[data-size="1"] .ghw-awards{display:none}.ghw-widget[data-size="1"] .ghw-completion{position:static;margin-top:1vh}.ghw-widget[data-size="1"] .ghw-playing{display:none}.ghw-widget[data-size="1"] .ghw-caption small{display:none}
.ghw-title{display:flex;align-items:center;gap:.6vw;font-weight:600;font-size:1.08vw;position:relative;z-index:2;white-space:nowrap}.ghw-title svg{height:1.5em;width:1.5em;flex-shrink:0}
.ghw-widget.ghd-focused,.ghw-widget:focus,.ghw-control.ghd-focused,.ghw-control:focus{outline:2px solid #fff;outline-offset:3px;box-shadow:0 0 14px #ffffff30}
.ghw-widget.ghd-focused{filter:brightness(1.08)}
.ghw-art{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2}.ghw-favorites:after,.ghw-store:after,.ghw-wishlist:after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,#05070b90,transparent 35%,#04050be6)}
.ghw-caption{position:absolute;left:1.2vw;right:1.2vw;bottom:1.6vh;display:flex;flex-direction:column;gap:.5vh;line-height:1.25}.ghw-caption strong{font-size:1.45vw;font-weight:500}.ghw-caption small{font-size:1.05vw;color:#d3d2df}
.ghw-statline{display:flex;justify-content:space-between;gap:1vw;margin-top:1.6vh;font-size:.98vw;color:#c9c8d9}.ghw-statline span{max-width:70%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ghw-statline b{white-space:nowrap;color:white}
.ghw-awards{display:flex;gap:1.3vw;justify-content:space-between;margin-top:2.4vh;height:12vh;overflow:hidden}.ghw-awards>div{width:22%;text-align:center;min-width:0}.ghw-awards img,.ghw-awards svg{width:4.1vw;height:4.1vw;object-fit:contain}.ghw-awards span{display:block;font-size:.82vw;margin-top:.7vh;overflow:hidden;max-height:3em;line-height:1.4}.ghw-awards .ghw-empty-awards{display:flex;align-items:center;justify-content:center;gap:1vw;width:100%;color:#c1c2df}.ghw-empty-awards span{font-size:1vw}
.ghw-completion{position:absolute;bottom:1.4vh;left:1.2vw;right:1.2vw;font-size:1vw;color:#c7c6db}.ghw-completion span{display:block;text-align:right;margin-bottom:.8vh}
.gh-welcome progress{width:100%;height:.6vh;border:0;border-radius:1vh;overflow:hidden;background:#ffffff30;display:block}.gh-welcome progress::-webkit-progress-bar{background:#ffffff30}.gh-welcome progress::-webkit-progress-value{background:#a7afcb}.ghw-storage-content progress{height:1.4vh;grid-column:1/-1}.ghw-storage-content progress::-webkit-progress-value{background:#4fa6fa}
.ghw-storage-content{display:grid;grid-template-columns:1fr auto;gap:.8vh;margin-top:2vh;font-size:1.05vw;color:#c7c6db}.ghw-storage-content b{color:white;font-size:1vw}
.ghw-accessory{display:flex;align-items:center;gap:1vw;height:8vh}.ghw-controller .ghw-title{display:none}.ghw-controller{display:flex;align-items:center}.ghw-device{border:.35vw solid #9098b6;border-radius:50%;width:5.6vw;height:5.6vw;display:grid;place-items:center}.ghw-device.connected{border-color:#00e399}.ghw-device svg{width:2.5vw;height:2.5vw}.ghw-accessory small{display:block;color:#bdbbd3;font-size:1vw;margin-top:.7vh}
.ghw-news-content{margin-top:1.8vh;font-size:1.05vw;line-height:1.3}.ghw-news-content strong{font-weight:500;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.ghw-news-content small{display:block;color:#bdbbd3;margin-top:.5vh;font-size:.95vw}.ghw-news-content img{float:right;width:6.5vw;height:7vh;object-fit:cover;border-radius:.2vw;margin-left:1vw}.ghw-news-content .ghw-title{margin:0}
.ghw-friends-content{display:flex;align-items:center;margin-top:1.2vh;gap:.35vw}.ghw-friends-content>span{position:relative;width:2.7vw;height:2.7vw;background:#555274;border-radius:50%;display:grid;place-items:center}.ghw-friends-content img{width:100%;height:100%;object-fit:cover;border-radius:50%}.ghw-friends-content i{position:absolute;right:0;bottom:0;width:.55vw;height:.55vw;border-radius:50%;background:#00e399;border:2px solid #25214f}.ghw-friends-content b{margin-left:auto;font-size:1vw}.ghw-friends-content+small{display:block;font-size:.85vw;margin-top:.8vh;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ghw-wish-art{position:absolute;inset:0;z-index:-2;background:radial-gradient(ellipse at 75% 30%,#726487,#242149 60%);display:grid;place-items:center}.ghw-wish-art svg{font-size:8vw;opacity:.18}
.ghw-playing{margin-top:2vh;display:flex;flex-direction:column;gap:1vh}.ghw-playing>div{display:flex;align-items:center;gap:.8vw}.ghw-playing img{width:2.8vw;height:2.8vw;border-radius:50%}.ghw-playing b,.ghw-playing small{display:block;font-size:1vw}.ghw-playing small{color:#bcbfd4}.ghw-activity .ghw-caption strong{font-size:1.15vw}
/* Activity caption participates in layout instead of overlapping the presence list. */
.ghw-activity{display:flex;flex-direction:column;gap:1vh}.ghw-activity .ghw-title{flex-shrink:0}.ghw-activity .ghw-playing{margin-top:.4vh;min-height:0;overflow:hidden;flex:1;gap:.65vh}.ghw-activity .ghw-playing>div{flex-shrink:0;min-width:0}.ghw-activity .ghw-playing span{min-width:0}.ghw-activity .ghw-playing b,.ghw-activity .ghw-playing small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ghw-activity .ghw-playing img{flex-shrink:0}.ghw-activity .ghw-caption{position:static;flex-shrink:0;margin-top:auto;min-width:0}.ghw-activity .ghw-caption strong{display:none}.ghw-activity .ghw-caption small{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.ghw-activity[data-size="1"] .ghw-caption small{display:block;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
.ghw-editor{position:fixed;inset:10vh 13vw 5vh;z-index:25;pointer-events:auto;background:#17182bf5;box-shadow:0 1vw 6vw #000b;border:1px solid #9996bd66;border-radius:1.2vw;padding:2.5vw;display:flex;flex-direction:column;gap:1vh}.ghw-editor h2{margin:0 0 1vh;font-size:2vw}.ghw-editor h3{font-size:1.3vw}.ghw-editor-scroll{overflow-y:auto;min-height:0;padding:1vh .5vw}.ghw-editor p{font-size:1vw;color:#c4c3d4;line-height:1.5}.ghw-editor-row{display:flex;flex-wrap:wrap;gap:1vw;margin-bottom:2vh}.ghw-editor .ghw-control{border:1px solid #ffffff20;border-radius:.5vw;font-size:1.1vw;padding:1.2vh 1vw;min-height:5vh}.ghw-chosen{background:#53517f}.ghw-error,.ghw-move-status{position:absolute;bottom:1vh;left:6vw;max-width:80vw;z-index:30;background:#171724f5;color:#ffe0ba;padding:1vh 1vw;border-radius:.5vw;pointer-events:auto;font-size:1.1vw}
.gh-welcome[data-large=true]{font-size:1.4vw}.gh-welcome[data-large=true] .ghw-title,.gh-welcome[data-large=true] small{font-size:1.25vw}.gh-welcome[data-contrast=true]{--ghw-panel:#101020}.gh-welcome[data-contrast=true] small{color:#fff}.gh-welcome[data-motion=false] *{animation:none!important;transition:none!important;scroll-behavior:auto!important}
@media(prefers-reduced-motion:reduce){.gh-welcome *{animation:none!important;transition:none!important;scroll-behavior:auto!important}}

.gh-welcome{--ghw-panel:#171b20f5}
.ghd-scroller[data-expanded=true] .ghw-viewport{translate:0 -36.6vh}
@media(prefers-reduced-motion:no-preference){
 .gh-welcome[data-motion=true] .ghw-viewport{transition:translate 560ms cubic-bezier(.22,.72,.18,1)}
 .gh-welcome[data-motion=true] .ghw-news-row{transition:translate 560ms cubic-bezier(.22,.72,.18,1),opacity 360ms ease}
}
.ghw-news-row{position:absolute;top:62vh;left:6vw;right:4vw;translate:0 36.6vh;opacity:0;visibility:hidden;pointer-events:none}
.ghd-scroller[data-expanded=true] .ghw-news-row{visibility:visible;opacity:1;translate:0 0;pointer-events:auto}
.ghw-news-row h2{font-size:1.6vw;font-weight:500;margin:0 0 1.4vh}
.ghw-news-row>div{display:flex;gap:1.2vw;overflow-x:auto;padding:5px;scrollbar-width:none}
.ghw-news-row .ghw-control{position:relative;overflow:hidden;border-radius:.7vw;flex:0 0 25vw;height:19vh;background:#1a202a;justify-content:flex-start;align-items:flex-end;text-align:left}
.ghw-news-row img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.ghw-news-row .ghw-control span{position:absolute;inset:auto 0 0;padding:3vh 1vw 1vh;background:linear-gradient(transparent,#070a10);font-weight:600}
.ghw-recent:after,.ghw-gallery-slide:after{content:"";position:absolute;inset:0;background:linear-gradient(#070a10a6,transparent 40%,#070a10e8);z-index:-1}
.ghw-gallery-empty{position:absolute;inset:0;display:grid;place-items:center;background:linear-gradient(140deg,#394761,#17222d);z-index:-2;font-size:4vw}
.ghw-activity-slide{position:absolute;inset:0;isolation:isolate;pointer-events:none}
.ghw-activity .ghw-title{position:relative;z-index:2}
.ghw-activity-slide[data-phase=exit]{visibility:hidden}
@media(prefers-reduced-motion:no-preference){
 .gh-welcome[data-motion=true] .ghw-activity-slide[data-phase]{--travel:100%;animation-duration:480ms;animation-timing-function:cubic-bezier(.22,.75,.22,1);animation-fill-mode:both}
 .gh-welcome[data-motion=true] .ghw-activity-slide[data-direction="-1"]{--travel:-100%}
 .gh-welcome[data-motion=true] .ghw-activity-slide[data-phase=enter]{animation-name:ghw-friend-enter}
 .gh-welcome[data-motion=true] .ghw-activity-slide[data-phase=exit]{visibility:visible;animation-name:ghw-friend-exit}
}
@keyframes ghw-friend-enter{from{transform:translate3d(var(--travel),0,0)}to{transform:translate3d(0,0,0)}}
@keyframes ghw-friend-exit{to{transform:translate3d(calc(0% - var(--travel)),0,0)}}
.ghw-activity .ghw-art{height:60%;filter:brightness(.65)}
.ghw-presence{position:absolute;bottom:0;left:0;right:0;background:#191e23;padding:1vh 1.2vw;line-height:1.3}
.ghw-presence-images{display:flex;justify-content:space-between;align-items:flex-end;margin-top:-3vw;margin-bottom:.6vh}
.ghw-presence-images img,.ghw-presence-images b{height:4.5vw;width:4.5vw;object-fit:cover;border-radius:.5vw}.ghw-presence-images>:first-child{border-radius:50%;background:#354052;display:grid;place-items:center}
.ghw-presence small{display:block;margin-top:.4vh;font-size:.9vw;color:#c7d0dd}
.ghw-activity[data-size="1"] .ghw-presence-images{display:none}
.ghw-stock-picker .ghw-control{padding:0;overflow:hidden;position:relative;width:calc(25% - 1vw);aspect-ratio:16/9}
.ghw-stock-picker img{width:100%;height:100%;object-fit:cover}.ghw-stock-picker span{position:absolute;bottom:0;left:0;right:0;background:linear-gradient(transparent,#080c13);padding:1vh .4vw .4vh}
.ghw-stock[data-moving=true]{animation:ghw-pan 32s ease-in-out infinite alternate}
@keyframes ghw-pan{from{transform:scale(1.015)}to{transform:scale(1.075) translateX(-.65%)}}
`;
