// Runs only in the Steam Community editor renderer. Steam owns the form and its requests.
function installProfileEditor(options, css, host) {
 const window=host?.win||globalThis.window,document=window.document,location=window.location;
 const bridge=host?.bridge||window.SteamClient?.BrowserView;
 const valid=()=>location.origin==='https://steamcommunity.com' &&
  /^\/(?:my|id\/[\w-]+|profiles\/\d+)\/edit(?:\/(?:info|avatar|background|miniprofile|theme|goldenprofile|favoritebadge|favoritegroup|settings|showcases))?\/?$/.test(location.pathname) &&
  [...new URLSearchParams(location.search).keys()].every(k=>k==='l'||k==='snr');
 if(!valid()||!options.enabled||window!==window.top&&!host)return {applied:false};
 if(window.__ghEditor?.version!==7)window.__ghEditor?.dispose();
 if(window.__ghEditor){window.__ghEditor.update(options,css);return {applied:true};}
 const doc=document,root=doc.documentElement,ac=new AbortController();
 const on=(el,event,fn)=>el.addEventListener(event,fn,{capture:true,passive:false,signal:ac.signal});
 const make=(tag,id,text)=>{const el=doc.createElement(tag);el.id=id;if(text)el.textContent=text;return el};
 const style=doc.getElementById('gh-editor-style')||make('style','gh-editor-style');
 const hints=make('footer','ghe-hints'),back=make('button','ghe-back','‹'),dialog=make('dialog','ghe-confirm');
 back.type='button';back.setAttribute('aria-label','Back to Profile');
 const motion=()=>options.motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
 const axis=createScrollAxis('y',consoleMotion.scrollRate.y,motion);
 const post=(key,value)=>bridge?.PostMessageToParent?.(key,value);
 const sound=kind=>post('GameHubEditSound',kind);
 let keyboardListener,side,body,section,editing,returnTo,last,frame,original='',changed=false,saving=false,allow=false,restore,preview;
 const equipped=new Set();
 const seenVideos=new Set();
 const focusable='a[href],button,input:not([type=hidden]),textarea,select,[role=button],[role=checkbox],[role=combobox],[tabindex], [contenteditable=true]';
 const visible=x=>x&&x.isConnected&&x.getClientRects().length&&!x.matches(':disabled,[aria-disabled=true],.Disabled')&&!x.closest('[hidden],[inert],[aria-hidden=true]')&&getComputedStyle(x).visibility!=='hidden';
 const items=el=>[...el.querySelectorAll(focusable)].filter(x=>visible(x)&&(x.hasAttribute('data-ghe-tile')||getComputedStyle(x).pointerEvents!=='none'));
 const selected=()=>side.querySelector('[aria-current=page]')||side.querySelector('a[href*="/edit/info"]');
 const leave=()=>side.querySelector('a[href]');
 const nativeDialog=()=>[...doc.querySelectorAll('.newmodal,.modal_frame,.DialogDropDownMenu,.popup_menu,[role=dialog],[role=listbox],[role=menu],.ModalPosition,.contextmenu')].filter(x=>x!==dialog&&visible(x)).pop();
 const text=x=>x?.matches('textarea,input:not([type]),input[type=text],input[type=search],input[type=url],input[type=tel]')&&!x.readOnly;
 function update(o,c){
  options=o;const theme=c+'\n'+keys.style;if(style.textContent!==theme)style.textContent=theme;
  let id='';try{id=Array.from(navigator.getGamepads?.()||[]).filter(Boolean).sort((a,b)=>Number(b.buttons.some(k=>k.pressed))-Number(a.buttons.some(k=>k.pressed)))[0]?.id||''}catch{}
  const glyph=o.shoulders==='L1'||/dualshock|dualsense|playstation|054c/i.test(id)?['×','○']:o.shoulders==='L'||/nintendo|057e/i.test(id)?['B','A']:['A','B'];
  if(hints.dataset.pad!==glyph[0]){
   hints.dataset.pad=glyph[0];hints.replaceChildren();
   glyph.forEach((g,i)=>hints.append(make('kbd','',g),i?'Back':'Select'));
  }
 }
 function focus(x,nav=false){
  if(!visible(x))return;
  if(nav&&doc.activeElement!==x)sound('BasicNav');
  last?.removeAttribute('data-ghe-target');
  last=x;
  // Navigate the form without focusing an editable control until Confirm.
  if(text(x)){
   body.focus({preventScroll:true});
   last=x;x.dataset.gheTarget='';
  }else x.focus({preventScroll:true});
  const zone=side.contains(x)?side:body.contains(x)?body:null;
  if(zone)followVertical(axis,zone,x);
 }
 function snapshot(){
  return JSON.stringify([...body.querySelectorAll('form input.DialogInput,form textarea,.DialogDropDown,[role=checkbox],.DialogRoundCheckboxField_Container')].map(x=>x.value??x.getAttribute('aria-checked')??(x.innerText+x.classList.contains('Active'))));
 }
 const dirty=()=>section!=='settings'&&(changed||original!==snapshot());
 function markReturn(){
  if(host)return;
  try{sessionStorage.setItem('ghe-return',new URL(leave().href).pathname)}catch{}
 }
 function guard(next){
  if(dialog.open||saving)return;
  returnTo=doc.activeElement;
  const title=make('h2','','Save changes?'),copy=make('p','','You have unsaved profile changes.');
  dialog.replaceChildren(title,copy);
  for(const [label,action] of [['Save Changes',()=>body.querySelector('button.Primary')?.click()],['Discard Changes',()=>{changed=false;original=snapshot();allow=true;try{next()}finally{allow=false}}],['Continue Editing',()=>focus(returnTo)]]){
   const btn=make('button','',label);btn.onclick=()=>{dialog.close();action()};dialog.append(btn);
  }
  dialog.showModal();focus(dialog.lastChild);
 }
 const stop=e=>{e.preventDefault();e.stopImmediatePropagation()};
 const keys=compactKeyboard(),panel=make('div','ghe-keyboard');
 panel.className='gh-chat-keys';panel.setAttribute('role','group');panel.setAttribute('aria-label','Profile keyboard');
 const modes=new Map();
 function place(){
  if(!editing||!panel.isConnected)return;
  const r=editing.el.getBoundingClientRect(),h=panel.offsetHeight;
  panel.style.left=Math.max(6,Math.min(r.left,window.innerWidth-panel.offsetWidth-6))+'px';
  panel.style.top=Math.max(6,Math.min(window.innerHeight-h-6,r.top>h+8?r.top-h-6:r.bottom+6))+'px';
 }
 function draw(){
  const s=editing;
  s.rows=keys.layout(s.symbol,s.shift,s.caps);
  if(s.el.matches('textarea'))s.rows[4].splice(4,0,'Enter');
  const draft=make('div','ghe-draft'),cursor=doc.createElement('span');
  const pos=s.el.selectionEnd??s.el.value.length;
  draft.append(s.el.value.slice(0,pos),cursor,s.el.value.slice(pos));
  panel.replaceChildren(draft);
  s.rows.forEach((row,i)=>{
   const line=doc.createElement('div');line.className='gh-key-row';
   row.forEach((k,j)=>{
    const b=doc.createElement('button');b.type='button';b.tabIndex=-1;
    b.setAttribute('aria-label',k);b.textContent=keys.labels[k]||k;
    if(k==='Space')b.dataset.wide='';
    if(i===s.y&&j===s.x)b.dataset.selected='';
    b.onmousedown=e=>e.preventDefault();
    b.onclick=()=>{s.y=i;s.x=j;pressKey(k)};
    line.append(b);
   });
   panel.append(line);
  });
  place();
  draft.scrollTop=cursor.offsetTop;
  draft.scrollLeft=Math.max(0,cursor.offsetLeft-draft.clientWidth*.75);
 }
 function pressKey(k,paste){
  const s=editing,el=s.el;
  if(k==='Done'){finish(false);return}
  if(k==='CapsLock'){s.caps=!s.caps;s.shift=false}
  else if(k==='Shift')s.shift=!s.shift;
  else if(k==='Symbols'||k==='Letters')s.symbol=!s.symbol;
  else if(keys.editText(el,el.value,k==='Enter'?'\n':k,el.maxLength<0?Infinity:el.maxLength,paste)){
   el.dispatchEvent(new window.Event('input',{bubbles:true}));
   if(k!=='Delete'&&k!=='Space')s.shift=false;
  }
  if(editing===s)draw();
 }
 function keyboardInput(key,repeat){
  const s=editing;
  if(key===2){if(!repeat){sound('CloseSideMenu');finish(true)}return}
  if(key===1){if(!repeat)pressKey(s.rows[s.y][s.x]);return}
  if(keys.shortcuts[key]){if(!repeat||key===3)pressKey(keys.shortcuts[key]);return}
  const y=Math.max(0,Math.min(s.rows.length-1,s.y+(key===9?-1:key===10?1:0)));
  const x=key===11?s.x-1:key===12?s.x+1:Math.round(s.x*(s.rows[y].length-1)/(s.rows[s.y].length-1));
  s.y=y;s.x=Math.max(0,Math.min(s.rows[y].length-1,x));
  panel.querySelector('[data-selected]')?.removeAttribute('data-selected');
  panel.children[y+1].children[s.x].dataset.selected='';
 }
 function dismiss(){
  panel.parentNode?.removeChild(panel);panel.replaceChildren();editing?.el.removeAttribute('data-ghe-editing');editing=null;
 }
 function finish(cancel){
  const {el,value}=editing;dismiss();
  if(cancel&&el.value!==value){
   Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value')?.set?.call(el,value);
   el.dispatchEvent(new window.Event('input',{bubbles:true}));
  }
  focus(el);
 }
 function activate(x){
  if(!text(x)){x.click();return}
  if(editing?.el===x)return;
  dismiss();
  editing={el:x,value:x.value,y:1,x:0,symbol:false,caps:false,shift:false};
  x.dataset.gheEditing='';focus(x);
  x.setSelectionRange(x.value.length,x.value.length);
  doc.body.append(panel);draw();
 }
 on(window,'resize',place);on(window,'scroll',place);
 // Steam opens its OSK on any focused input, even readonly ones.
 on(window,'mousedown',e=>{
  if(body?.contains(e.target)&&text(e.target)&&!nativeDialog())e.preventDefault();
 });
 on(window,'paste',e=>{
  if(!editing||!e.clipboardData)return;
  const value=e.clipboardData.getData('text/plain');
  stop(e);
  if(value)pressKey('Paste',value);
 });
 on(window,'pointerdown',e=>{if(editing&&!panel.contains(e.target)&&e.target!==editing.el)dismiss()});
 // Use actual rendered rows, including wrapped button groups, without hardcoding column counts.
 function move(list,x,dir){
  const r=x.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
  let best,score=Infinity;
  for(const el of list){
   if(el===x)continue;
   const b=el.getBoundingClientRect(),dx=b.left+b.width/2-cx,dy=b.top+b.height/2-cy;
   const same=Math.abs(dy)<(r.height+b.height)*.4;
   if(dir<11?(same||(dir===9?dy>=0:dy<=0)):(!same||(dir===11?dx>=0:dx<=0)))continue;
   const cost=dir<11?Math.abs(dy)+Math.abs(dx)*.24:Math.abs(dx);
   if(cost<score){best=el;score=cost}
  }
  return best;
 }
 function input(e){
  if(!body||doc.hidden||e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey)return;
  const pad=e.type!=='keydown';
  const key=pad?({vgp_onok:1,vgp_oncancel:2,vgp_ondirection:e.detail?.button})[e.type]:
   ({ArrowUp:9,ArrowDown:10,ArrowLeft:11,ArrowRight:12,Enter:1,Escape:2})[e.key];
  if(editing&&!pad&&!dialog.open){
   const k=({ArrowLeft:'Left',ArrowRight:'Right',Backspace:'Delete',Escape:'Cancel',Enter:editing.el.matches('textarea')?'Enter':'Done',Tab:'Done'})[e.key]||(e.key.length===1?e.key:null);
   if(k){stop(e);if(k==='Cancel'||k==='Done')finish(k==='Cancel');else pressKey(k)}
   return;
  }
  if(![1,2,9,10,11,12].includes(key))return;
  let x=doc.activeElement===body&&last?.hasAttribute('data-ghe-target')?last:doc.activeElement;
  if(pad&&!dialog.open&&x===doc.body&&!nativeDialog()){
   const start=visible(last)?last:selected();
   focus(start);x=doc.activeElement;
  }
  if(nativeDialog())return; // Steam owns its dropdowns, cropper and popup focus trees.
  if(!dialog.open&&editing){
   stop(e);keyboardInput(key,e.detail?.is_repeat)
   return;
  }
  if(x?.matches('select'))return;
  if(!dialog.open&&x!==back&&x!==doc.body&&!body.contains(x)&&!side.contains(x))return;
  stop(e);
  if(key<9&&(e.repeat||e.detail?.is_repeat))return;
  if(dialog.open){
   if(key===2)dialog.lastChild.click();
   else if(key===1)x.click();
   else focus(move(items(dialog),x,key),true);
   return;
  }
  if(key===2){
   sound('CloseSideMenu');
   if(body.contains(x))focus(selected());else leave()?.click();
   return;
  }
  if(x===doc.body){focus(selected());return}
  if(x.matches('[data-ghe-tile]')&&key===1&&getComputedStyle(x).pointerEvents==='none'){focus(selected());return}
  if(key===1){if(!host||x!==back)sound('DefaultOk');activate(x);return}
  if(x===back){if(key===10||key===12)focus(selected(),true);return}
  if(side.contains(x)){
   const list=items(side).filter(t=>t!==leave());
   if(key===12){
    if(x!==selected()&&x.matches('a[href*="/edit/"]')){restore=true;x.click()}
    else focus(items(body)[0],true);
   }else if(key===9||key===10)focus(list[list.indexOf(x)+(key===9?-1:1)]||(key===9?back:x),true);
   else if(key===11)focus(back,true);
   return;
  }
  const target=move(items(body),x,key);
  if(target)focus(target,true);
  else if(key===11)focus(selected(),true);
  else if(key===9)focus(back,true);
 }

 function click(e){
  if(!body||dialog.open||nativeDialog())return;
  const x=e.target.closest?.(focusable);
  if(!x)return;
  if(x.matches('[data-ghe-tile]')&&getComputedStyle(x).pointerEvents==='none'){stop(e);return}
  if(x===back){stop(e);if(host)sound('CloseSideMenu');leave()?.click();return}
  if(host&&x.matches('a[href]')&&x!==leave()&&!x.href.startsWith(location.origin+location.pathname.split('/edit')[0]+'/edit/')&&/^https?:/.test(x.href)){
   x.target='_top';
  }
  if(side.contains(x)||x.matches('.DialogButton.Secondary')&&x.parentNode.querySelector('.Primary')){
   if(!allow&&dirty()&&x!==selected()){stop(e);restore=false;guard(()=>{
    if(x===leave()||!side.contains(x)){if(host)host.close();else {markReturn();location.replace(leave().href)}}
    else if(x.matches('a[href*="/edit/"]'))location.replace(x.href);
    else x.click();
   });return}
   if(host&&(x===leave()||!side.contains(x))){stop(e);host.close();return}
   if(x===leave()){
    markReturn()
   }
  }
  if(!body.contains(x))return;
  if(x.matches('button.Primary')){
   if(saving){stop(e);return}
   saving=true;host?.onSave();markReturn();
   // Steam handles validation, error messages and redirect on success.
   requestAnimationFrame(()=>{if(!x.disabled)saving=false});
  }
  if(text(x)){stop(e);activate(x);return}
  const tile=x.closest('[data-ghe-grid]>[role=button]');
  if(tile){
   for(const old of tile.parentNode.querySelectorAll('[data-ghe-preview]'))old.removeAttribute('data-ghe-preview');
   if(!tile.hasAttribute('data-ghe-equipped')&&getComputedStyle(tile).pointerEvents!=='none')tile.dataset.ghePreview='';
   changed=!!body.querySelector('[data-ghe-preview]');
  }
 }
 const videos=new IntersectionObserver(entries=>{
  for(const {target:v,isIntersecting} of entries){
   const tile=v.closest('[data-ghe-grid]>[role=button]');
   if(isIntersecting&&!doc.hidden&&(!tile||tile===last||tile.matches(':hover'))&&motion())v.play()?.catch(()=>{});
   else v.pause();
  }
 });
 // Big Picture can forward raw button messages without dispatching any DOM
 // navigation events in Community. Match both deliveries within one frame.
 const nativePress=new Map(),pendingPress=new Map();
 let flushFrame=0;
 function requestEditorFocus(){
  if(body&&!doc.hidden&&!doc.hasFocus()&&!editing&&!nativeDialog()&&valid())
   post('GameHubEditorFocus',location.href);
 }
 function flushButtons(){
  flushFrame=0;
  nativePress.clear();
  const presses=[...pendingPress.values()];
  pendingPress.clear();
  // Steam can already route a button here before Chromium grants keyboard
  // focus. Handle that first press while the parent focuses the browser.
  if(presses.length)requestEditorFocus();
  for(const detail of presses){
   if(ac.signal.aborted||doc.hidden||!body||!valid())return;
   const key=detail.button;
   if(editing&&!dialog.open){keyboardInput(key,detail.is_repeat);continue}
   if(nativeDialog()||doc.activeElement?.matches('select')){
    window.FocusNavController?.DispatchVirtualButtonClick?.(key);
    continue;
   }
   const type=key===1?'vgp_onok':key===2?'vgp_oncancel':'vgp_ondirection';
   input(new CustomEvent(type,{cancelable:true,detail}));
  }
 }
 function pairButton(detail,forwarded){
  const key=detail?.button;
  if(ac.signal.aborted||(![1,2,9,10,11,12].includes(key)&&!(editing&&keys.shortcuts[key])))return;
  if(forwarded){
   if(!nativePress.has(key))pendingPress.set(key,detail);
  }else{
   pendingPress.delete(key);
   nativePress.set(key,true);
  }
  if(!flushFrame)flushFrame=requestAnimationFrame(flushButtons);
 }
 function receiveInput(channel,payload){
  if(ac.signal.aborted||host&&!host.active())return;
  if(channel==='GamepadInput'){
   let packet;
   try{packet=JSON.parse(payload)}catch{return}
   if(packet?.type==='ForwardedGameEventDetail'&&packet.data?.event==='vgp_onbuttondown')
    pairButton(packet.data.details,true);
   return;
  }
 }
 function showPreview(tile){
  if(!['background','miniprofile','favoritebadge','goldenprofile'].includes(section)||!tile?.hasAttribute('data-ghe-tile')){
   preview?.remove();preview=null;return;
  }
  const img=tile.querySelector('img');
  const anchor=section==='favoritebadge'?body.querySelector('.DialogBodyText')?.nextElementSibling:body.querySelector('.DialogBody>div>div:first-child');
  if(!img||!anchor||anchor.contains(tile)){preview?.remove();preview=null;return}
  if(!preview){
   preview=make('aside','ghe-preview');preview.setAttribute('aria-hidden','true');
   anchor.append(preview);
  }
  const picture=new Image();
  const container=preview;
  container.dataset.type=section;
  container.dataset.src=img.src;
  picture.onload=()=>{
   if(container!==preview||container.dataset.src!==img.src)return;
   container.replaceChildren(picture,make('span','',tile.innerText.split('\n')[0]));
   if(motion())picture.animate?.([{opacity:0},{opacity:1}],{duration:190});
  };
  picture.src=img.src;
 }
 function keyFor(img){return img.src.split('?')[0].replace(/_(?:full|medium)\./,'.')}
 function media(){
  for(const v of seenVideos)if(!v.isConnected){videos.unobserve(v);seenVideos.delete(v)}
  for(const v of body.querySelectorAll('video')){
   seenVideos.add(v);
   if(!v.hasAttribute('data-ghe-video')){
    v.dataset.gheVideo=String(v.autoplay);v.autoplay=false;v.pause();videos.observe(v);
   }
  }
 }
 function sync(){
  frame=0;
  if(!valid()){dispose();return}
  if(doc.head&&!style.isConnected)doc.head.append(style);
  const nav=doc.querySelector('#ProfileEditShell a[href*="/edit/info"]')?.parentElement;
  if(!nav?.nextElementSibling)return;
  const next=location.pathname.split('/').filter(Boolean).pop();
  const fresh=nav!==side||body!==nav.nextElementSibling||section!==next;
  side=nav;body=nav.nextElementSibling;
  if(fresh){
   for(const [el,mode] of modes)if(!el.isConnected)modes.delete(el);
   seenVideos.clear();equipped.clear();preview?.remove();preview=null;
   section=next;changed=saving=false;dismiss();axis.stop();videos.disconnect();
   root.dataset.ghe=section;nav.parentElement.dataset.gheLayout='';
   side.dataset.gheNav='';body.dataset.gheBody='';body.tabIndex=-1;
   const head=doc.querySelector('.profile_small_header_texture');
   if(head&&!back.isConnected)head.prepend(back);
   if(!hints.isConnected)doc.body.append(hints,dialog);
   body.scrollTop=0;original=snapshot();
   if(motion())body.animate?.([{opacity:.25,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:180,easing:consoleMotion.easeOut});
   focus(selected());
   requestEditorFocus();
  }
  if(saving&&!body.querySelector('button.Primary:disabled'))saving=false;
  if(!['info','settings'].includes(section)){
   if(!changed&&!equipped.size){
    for(const img of body.querySelectorAll('img:not([loading=lazy])')){
     if(!img.closest('[role=button],#ghe-preview'))equipped.add(keyFor(img));
    }
   }
   for(const tile of body.querySelectorAll('div[role=button][tabindex="0"]:not(.DialogRoundCheckboxField_Container)')){
    const grid=tile.parentElement;
    if(!grid.hasAttribute('data-ghe-grid'))grid.dataset.gheGrid='';
    if(!tile.hasAttribute('data-ghe-tile')){
     tile.dataset.gheTile='';
     if([...tile.querySelectorAll('img')].some(img=>equipped.has(keyFor(img)))||tile.matches('[aria-pressed=true],[aria-selected=true],.Selected,.Active')||tile.querySelector('[aria-checked=true]'))tile.dataset.gheEquipped='';
    }
   }
  }
  for(const el of body.querySelectorAll('input,textarea')){
   if(!text(el)||modes.has(el))continue;
   modes.set(el,el.getAttribute('inputmode'));el.inputMode='none';
  }
  media();
  if(host&&selected()&&body.querySelector('input:not([type=hidden]),button,textarea,[role=button]'))host.ready();
  if(restore&&items(body).length){restore=false;focus(items(body)[0])}
  if(editing&&!editing.el.isConnected)dismiss();
  if(doc.activeElement===doc.body&&!nativeDialog()&&!dialog.open)focus(visible(last)?last:selected());
 }
 function queue(){if(!frame)frame=requestAnimationFrame(sync)}
 const observer=new MutationObserver(queue);
 function dispose(){
  dismiss();body?.removeAttribute('tabindex');
  for(const [el,mode] of modes)mode===null?el.removeAttribute('inputmode'):el.setAttribute('inputmode',mode);
  cancelAnimationFrame(flushFrame);
  if(keyboardListener?.unregister)keyboardListener.unregister();else keyboardListener?.Unregister?.();preview?.remove();ac.abort();axis.stop();observer.disconnect();videos.disconnect();cancelAnimationFrame(frame);
  for(const el of [style,hints,back,dialog])el.parentNode?.removeChild(el);
  for(const v of doc.querySelectorAll('[data-ghe-video]'))if(v.dataset.gheVideo==='true'){v.autoplay=true;v.play()?.catch(()=>{})}
  for(const attr of ['ghe','ghe-layout','ghe-nav','ghe-body','ghe-grid','ghe-preview','ghe-tile','ghe-equipped','ghe-editing','ghe-target','ghe-video']){
   for(const el of doc.querySelectorAll('[data-'+attr+']'))el.removeAttribute('data-'+attr);
  }
  delete window.__ghEditor;
 }
 window.__ghEditor={version:7,dispose,update,enter(){focus(selected());requestEditorFocus()},forward:detail=>pairButton(detail,true)};
 update(options,css);
 try{if(!host)keyboardListener=bridge?.RegisterForMessageFromParent?.(receiveInput)}catch{}
 for(const name of ['keydown','vgp_ondirection','vgp_oncancel','vgp_onok'])on(window,name,input);
 on(window,'click',click);
 on(window,'focusin',e=>{
  if(!dialog.open&&editing&&editing.el!==e.target&&e.target!==body)dismiss();
  if(e.target===body)return;
  if(body?.contains(e.target)&&text(e.target)&&!nativeDialog()){
   focus(e.target);return;
  }
  last?.removeAttribute('data-ghe-target');
  if(e.target===back)showPreview(null);
  if(body?.contains(e.target)||side?.contains(e.target)){
   last=e.target;showPreview(last);
   for(const v of body.querySelectorAll('[data-ghe-grid] video')){
    if(last.contains(v)&&motion())v.play()?.catch(()=>{});else v.pause();
   }
  }
 });
 on(window,'change',e=>{if(e.target.matches?.('input[type=file]')&&e.target.files.length)changed=true});
 on(window,'popstate',queue);
 on(window,'wheel',e=>{
  const zone=side?.contains(e.target)?side:body?.contains(e.target)?body:null;
  if(zone&&motion()&&e.cancelable&&!nativeDialog()&&!e.target.closest('textarea,select'))wheelVertical(axis,zone,e);
 });
 on(window,'gamepadconnected',()=>update(options,css));
 on(window,'vgp_onbuttondown',e=>{pairButton(e.detail,false);
  if(editing&&keys.shortcuts[e.detail?.button]){stop(e);keyboardInput(e.detail.button,e.detail.is_repeat)}
  update(options,css)});
 on(window,'pagehide',e=>{if(!e.persisted)dispose()});
 on(window,'pageshow',requestEditorFocus);
 on(doc,'visibilitychange',()=>{requestEditorFocus();for(const v of body?.querySelectorAll('video')||[]){videos.unobserve(v);videos.observe(v);if(doc.hidden)v.pause()}});
 observer.observe(doc,{childList:true,subtree:true});
 sync();
 return {applied:true,reason:'Steam profile editor ready'};
}
