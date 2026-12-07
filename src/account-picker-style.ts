// The account picker ships in two Steam UI bundles. Scope every override to their
// cached-user panel so PIN prompts, account removal and sign-in forms stay native.
const picker=':is(._1cpxSyGwDz13Qlo95Kbo5H,.J2EqT-H6LPA-)';
const panel=picker+':has([role="list"])';
const pickerAncestor=':has('+picker+' [role="list"])';
const heading=':is(.MQo3fYnDGRxXsAJDgXZ_J,.h7ttK49pfIk-)';
const subtitle=':is(.B4i0JkS5Gn4YOH_8Qr-H-,._9t3IjTej7UM-)';
const list=':is(._1rFuHnL8fa-9b2nm_ZMF4L,.JP-uQ9bgt4Q-)';
const user=':is(.hPf0QcicQJpY6-6E43gi6,.NYFwsUw3zBw-)';
const icon=':is(._1q5iGs9FEBhJcXc2mY3HPG,.wgcVdagL2Lo-)';
const name=':is(._1TlEvP30mzqbqbKluifFEN,.fp-GXibSTwI-)';
const add=':is(._1vFy9XM83l2YQ2QjmWl1CK,.Rkk7CwqzO4E-)';
const toggle=':is(.-M9HbGeKVWXVykt0Zmw4n,.QSsiXA-DiE8-)';

export function accountPickerCSS(motion:boolean){
 return `
 /* A transformed or paint-contained Steam wrapper becomes the containing block
    for fixed descendants. Release that chain only while the chooser exists. */
 :where(html,body,body *)${pickerAncestor}{transform:none!important;translate:none!important;rotate:none!important;scale:none!important;perspective:none!important;filter:none!important;backdrop-filter:none!important;contain:none!important;container-type:normal!important;content-visibility:visible!important;will-change:auto!important;clip-path:none!important;overflow:visible!important}
 ${panel}{box-sizing:border-box;position:fixed!important;inset:0!important;z-index:10;width:auto!important;height:auto!important;min-width:0!important;min-height:0!important;transform:none!important;translate:none!important;max-width:none!important;max-height:none!important;margin:0!important;border:0!important;overflow:hidden;padding:5vh 3.8vw 3.5vh!important;display:flex;flex-direction:column;justify-content:space-between;align-items:stretch;background:linear-gradient(112deg,#25272b,#131519 76%);color:#f2f2f3;text-align:center;box-shadow:none!important}
 ${panel} ${heading}{align-self:stretch;text-align:center!important;font-size:clamp(20px,3.8vh,58px);font-weight:300;line-height:1.3;color:#fafafa}
 ${panel} ${subtitle}{align-self:stretch;text-align:center!important;font-size:clamp(12px,2.4vh,36px);font-weight:300;color:#c6c7ca;margin-top:1vh}
 html:lang(en) ${panel} ${heading}{font-size:0}
 html:lang(en) ${panel} ${heading}::after{content:"Switch User";font-size:clamp(20px,3.8vh,58px)}
 ${panel} ${list}{box-sizing:border-box;width:100%!important;max-width:100%!important;min-width:0;align-self:center;margin-inline:auto!important;display:flex!important;align-items:start;justify-content:safe center!important;flex-wrap:nowrap;gap:clamp(.75rem,2.6vw,5vh);overflow-x:auto;scrollbar-width:none;padding:3vh .8vw!important;scroll-padding-inline:2vw}
 ${panel} ${list}::-webkit-scrollbar{display:none}
 :is([class*="ModalPosition"],[class*="ModalContent"],[role="dialog"],.DialogContent)${pickerAncestor}{position:fixed!important;inset:0!important;width:auto!important;height:auto!important;max-width:none!important;max-height:none!important;margin:0!important;padding:0!important;transform:none!important;border:none!important;background:transparent!important;box-shadow:none!important}
 ${panel} ${user}{flex:0 0 auto;display:flex;flex-direction:column;align-items:center;width:clamp(65px,13.5vw,27vh);background:none!important;border:0!important;box-shadow:none!important;transform:none!important;color:#e6e6e8}
 ${panel} ${icon}{display:grid;place-items:center;box-sizing:border-box;width:min(11.2vw,22vh)!important;height:min(11.2vw,22vh)!important;padding:0!important;border-radius:50%!important;background:#35373b;box-shadow:0 2px 10px #0003}
 ${panel} ${icon}>img{width:100%;height:100%;object-fit:cover;border-radius:50%}
 ${panel} ${add},${panel} ${list}>:has(>${add}){order:-1}
 ${panel} ${add} ${icon}>svg{width:38%;height:38%}
 ${panel} ${name}{display:block!important;opacity:1!important;text-align:center;font-weight:400;margin-top:2vh;max-width:100%;overflow:hidden;text-overflow:ellipsis}
 ${panel} ${user}:is(:focus-visible,:focus-within,.gpfocus) ${icon}{outline:2px solid #f4f4f4;outline-offset:3px;transform:scale(1.1)}
 ${panel} ${toggle}{align-self:center;font-size:clamp(12px,2.1vh,32px);color:#d0d0d2}
 ${motion?`@media(prefers-reduced-motion:no-preference){${panel}{animation:gh-picker-arrive .38s cubic-bezier(.16,1,.3,1) both}${panel} ${icon}{transition:transform .32s cubic-bezier(.16,1,.3,1)}${panel} ${list}{scroll-behavior:smooth}@keyframes gh-picker-arrive{from{opacity:0;translate:0 1.8vh}to{opacity:1;translate:0 0}}}`:''}
 `;
}
