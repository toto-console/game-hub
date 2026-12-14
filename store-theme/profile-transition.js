// The outer Steam browser stays on the overview. Only Steam's own edit link
// may open this layer. The child owns its React form, validation and requests.
function connectProfileEditor({doc,win,shell,tabs,axis,options}){
 const edit=tabs.querySelector('a.btn_profile_action[href*="/edit"]');
 if(!edit)return ()=>{};
 const base=win.location.pathname.replace(/\/$/,'');
 const allowed=url=>url.origin===win.location.origin&&
  (url.pathname===base+'/edit'||url.pathname.startsWith(base+'/edit/'));
 if(!allowed(new URL(edit.href)))return ()=>{};
 const ac=new AbortController(),bridge=win.SteamClient?.BrowserView;
 let current;
 const sound=kind=>bridge?.PostMessageToParent?.('GameHubEditSound',kind);
 function refresh(child){
  if(!win.g_rgProfileData?.steamid||child.g_rgProfileData?.steamid!==win.g_rgProfileData.steamid)return;
  const source=child.document.querySelector('.profile_header_content');
  if(!source)return;
  const name=source.querySelector('.actual_persona_name');
  if(name&&name.textContent!==shell.querySelector('.actual_persona_name').textContent)shell.querySelector('.actual_persona_name').textContent=name.textContent;
  for(const selector of ['.playerAvatar','.profile_summary:not(.mobile)','.header_real_name','.profile_header_badge']){
   const old=shell.querySelector(selector),next=source.querySelector(selector);
   if(old&&next&&old.innerHTML!==next.innerHTML)old.replaceChildren(...Array.from(next.childNodes,n=>doc.importNode(n,true)));
  }
  const page=doc.querySelector('.responsive_page_template_content > .profile_page'),fresh=child.document.querySelector('.responsive_page_template_content > .profile_page');
  if(page&&fresh){
   page.style.backgroundImage=fresh.style.backgroundImage;
   page.classList.toggle('has_profile_background',fresh.classList.contains('has_profile_background'));
   const video=page.querySelector('.profile_animated_background'),updated=fresh.querySelector('.profile_animated_background');
   if(video?.innerHTML!==updated?.innerHTML){
    video?.remove();
    if(updated)page.prepend(doc.importNode(updated,true));
   }
  }
 }
 function finish(s){
  if(current!==s)return;
  current=null;clearTimeout(s.guard);s.animation?.cancel();
  s.frame.onload=null;
  s.frame.contentDocument?.defaultView?.__ghEditor?.dispose();
  s.frame.remove();shell.inert=false;
  if(win.scrollY!==s.scroll)win.scrollTo({top:s.scroll,behavior:'instant'});
  edit.focus({preventScroll:true});
 }
 function fade(s,to,done){
  const el=s.frame,from=getComputedStyle(el).opacity;
  s.animation?.cancel();el.style.opacity=String(to);
  if(!options().motion||win.matchMedia('(prefers-reduced-motion: reduce)').matches||!el.animate){done();return}
  s.animation=el.animate([{opacity:from},{opacity:String(to)}],{duration:220,easing:'ease-in-out'});
  s.animation.onfinish=()=>{if(current===s)done()};
 }
 function close(s){
  if(current!==s||s.phase==='leaving')return;
  const visible=s.phase==='active';
  if(!visible)sound('CloseSideMenu');
  s.phase='leaving';s.frame.inert=true;
  if(visible)fade(s,0,()=>finish(s));else finish(s);
 }
 function prepare(s){
  if(current!==s||s.phase==='leaving')return;
  const child=s.frame.contentWindow;
  try{
   if(child.location.href==='about:blank')return;
   if(!allowed(child.location)){
    if(s.saved&&isGameHubProfileURL(child.location.href))refresh(child);
    finish(s);return;
   }
   const page=child.document;
   child.addEventListener('pagehide',()=>{
    if(current!==s||s.phase==='leaving')return;
    s.animation?.cancel();s.frame.style.opacity='0';s.frame.inert=true;
    s.phase='loading';watch(s);
   },{once:true});
   const ready=()=>{
    if(current!==s||s.phase!=='loading'||child.document!==page)return;
    s.phase='painting';
    win.requestAnimationFrame(()=>{
     if(current!==s||s.phase!=='painting'||child.document!==page)return;
     clearTimeout(s.guard);s.phase='active';s.frame.inert=false;
     child.focus();child.__ghEditor.enter();
     fade(s,1,()=>{s.frame.style.pointerEvents='auto'});
    });
   };
   if(!installProfileEditor(options(),gameHubEditorCSS,{win:child,bridge,ready,
    active:()=>current===s&&s.phase==='active',close:()=>close(s),onSave:()=>{s.saved=true}
   }).applied)finish(s);
  }catch{finish(s)}
 }
 function watch(s){
  clearTimeout(s.guard);
  // Recovery only. Never expose an unstyled or incomplete document on timeout.
  s.guard=setTimeout(()=>finish(s),20000);
 }
 function open(e){
  if(e.defaultPrevented||!edit.contains(e.target)||!allowed(new URL(edit.href))||e.ctrlKey||e.metaKey||e.shiftKey)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(current)return;
  sound('DefaultOk');axis.stop();
  const frame=doc.createElement('iframe');
  const s=current={frame,phase:'loading',scroll:win.scrollY};
  frame.id='ghp-editor';frame.title='Edit Profile';frame.inert=true;
  frame.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;display:block;z-index:2147483646;opacity:0;pointer-events:none;border:0;background:transparent';
  frame.onload=()=>prepare(s);frame.src=edit.href;
  shell.inert=true;watch(s);doc.body.append(frame);
 }
 // Some Steam clients stop translating raw events into DOM navigation
 // when a child browser exits. Pair both deliveries on the owning document.
 const native=new Set(),pending=new Map();
 let listener,tick=0;
 function flush(){
  tick=0;native.clear();
  const batch=[...pending.values()];pending.clear();
  for(const {detail,owner} of batch){
   if(doc.hidden||current!==owner)continue;
   if(!owner)win.FocusNavController?.DispatchVirtualButtonClick?.(detail.button);
   else if(owner.phase==='active')owner.frame.contentWindow.__ghEditor?.forward(detail);
   else if(detail.button===2)close(owner);
  }
 }
 function message(channel,payload){
  if(ac.signal.aborted)return;
  if(channel!=='GamepadInput')return;
  let packet;try{packet=JSON.parse(payload)}catch{return}
  if(packet?.type!=='ForwardedGameEventDetail'||packet.data?.event!=='vgp_onbuttondown')return;
  const detail=packet.data.details;
  if(![1,2,5,6,9,10,11,12].includes(detail?.button)&&!(current&&[3,4,15].includes(detail?.button))||native.has(detail.button))return;
  pending.set(detail.button,{detail,owner:current});
  if(!tick)tick=win.requestAnimationFrame(flush);
 }
 try{listener=bridge?.RegisterForMessageFromParent?.(message)}catch{}
 function route(e){
  if(e.type==='vgp_onbuttondown'){
   native.add(e.detail.button);pending.delete(e.detail.button);
   if(!tick)tick=win.requestAnimationFrame(flush);
  }
  const s=current;if(!s)return;
  const button=e.detail?.button||({vgp_oncancel:2,vgp_onok:1})[e.type]||
   ({Escape:2,Enter:1,ArrowUp:9,ArrowDown:10,ArrowLeft:11,ArrowRight:12})[e.key];
  e.preventDefault();e.stopImmediatePropagation();
  if(!button||e.type==='vgp_onbuttonup')return;
  if(s.phase==='active')s.frame.contentWindow.__ghEditor?.forward({button,is_repeat:e.repeat||e.detail?.is_repeat});
  else if(button===2)close(s);
 }
 for(const name of ['keydown','vgp_onbuttondown','vgp_onbuttonup','vgp_ondirection','vgp_onok','vgp_oncancel','wheel'])
  win.addEventListener(name,route,{capture:true,passive:false,signal:ac.signal});
 win.addEventListener('click',open,{capture:true,signal:ac.signal});
 return ()=>{ac.abort();win.cancelAnimationFrame(tick);
  if(listener?.unregister)listener.unregister();else listener?.Unregister?.();
  if(current)finish(current)};
}
