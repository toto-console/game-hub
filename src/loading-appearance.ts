export const loadingAppearance = `
.gh-loading-surface {
  position:relative; display:grid; place-items:center; isolation:isolate; overflow:hidden;
  min-height:clamp(90px,22vh,240px); width:100%; box-sizing:border-box;
  background:radial-gradient(ellipse at 50% -24%,#303237 0%,#121316 38%,#070709 66%,#030304 100%);
}
.gh-loading-surface[data-size=screen]{position:fixed;inset:0;z-index:2147482000;height:100%;min-height:0}
.gh-loading-surface[data-size=compact]{min-height:3.25em;border-radius:.6em}
.gh-loading-surface::before {
  content:"";position:absolute;pointer-events:none;top:0;left:0;width:85%;height:38%;
  background:radial-gradient(ellipse at 50% -15%,#eceef09c 0%,#aeb2ba47 22%,#92959b12 52%,transparent 72%);
  transform:translateX(-18%);animation:gh-silver-light 9s ease-in-out infinite alternate;
}
.gh-loading-ring {
  display:block;box-sizing:border-box;position:relative;width:clamp(28px,3.3vmin,60px);aspect-ratio:1;
  border-radius:50%;border:2px solid #c8cbd52e;border-top-color:#f1f1f3;border-right-color:#b2b5bc99;
  background:transparent;animation:gh-silver-orbit 1.25s linear infinite;
}
.gh-loading-surface[data-size=inline]{min-height:1.8em;background:transparent}
.gh-loading-surface[data-size=inline]::before{content:none}
.gh-loading-surface[data-size=inline] .gh-loading-ring,.gh-loading-surface[data-size=compact] .gh-loading-ring{width:1.45em}
@keyframes gh-silver-light{to{transform:translateX(36%)}}
@keyframes gh-silver-orbit{to{transform:rotate(1turn)}}
 .gh-loading-surface[data-motion=false]::before,[data-motion=false] .gh-loading-surface::before,[data-motion=false] .gh-loading-ring{animation:none}
@media(prefers-reduced-motion:reduce){.gh-loading-surface::before,.gh-loading-ring{animation:none}}
`;
