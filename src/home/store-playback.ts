import Hls from 'hls.js';

export type MediaItem={name:string;url:string;thumb:string;video:boolean;alternates?:string[]};
export type Preferences={auto:boolean;audio:boolean;volume:number;muted:boolean;quality:number;skipPerformance:boolean};
export const defaults:Preferences={auto:true,audio:false,volume:30,muted:false,quality:0,skipPerformance:true};
export const qualities=[0,480,720,1080];
export function mediaItems(d:any):MediaItem[]{
 const movies=(d?.movies??[]).map((m:any,i:number)=>{
  const [url,...alternates]=[m.hls_h264,m.mp4?.max,m.webm?.max,m.mp4?.['480'],m.webm?.['480']]
   .filter(u=>typeof u==='string'&&u.startsWith('https://'));
  return {name:m.name||'Trailer '+(i+1),url,alternates,thumb:m.thumbnail||d.header_image,video:true};
 });
 return [...movies,...(d?.screenshots??[]).map((s:any,i:number)=>({name:'Screenshot '+(i+1),url:s.path_full,thumb:s.path_thumbnail,video:false}))]
  .filter(x=>typeof x.url==='string'&&x.url.startsWith('https://'));
}
export type Session={item:MediaItem;video:HTMLVideoElement;stream?:Hls;dispose:()=>void};
export function cap(stream:Hls,height:number){
 const levels=stream.levels;
 const options=levels.map((l,i)=>({i,h:l.height})).sort((a,b)=>a.h-b.h);
 stream.autoLevelCapping=height&&options.length?(options.filter(l=>l.h<=height).pop()??options[0]).i:-1;
}
// Only the selected element decodes. During a switch the last painted frame
// stays underneath the incoming element until its opacity transition completes.
export class Playback{
 private active?:Session;
 private frozen?:Session;
 private timer?:ReturnType<typeof setTimeout>;
 private fade?:ReturnType<typeof setTimeout>;
 private positions=new Map<string,number>();
 private full=false;
 private limit(){
  const nav=this.host.ownerDocument.defaultView?.navigator;
  const light=nav&&(nav.hardwareConcurrency<=4||(nav as Navigator & {connection?:{saveData?:boolean}}).connection?.saveData);
  return this.prefs.quality||(!this.full&&light?720:0);
 }
 private prefs=defaults;
 constructor(private host:HTMLElement,private report:(session?:Session,error?:string)=>void){}
 private audio(v:HTMLVideoElement){
  v.volume=Math.min(1,Math.max(0,this.prefs.volume/100));
  v.muted=this.prefs.muted||(!this.full&&!this.prefs.audio);
 }
 private freeze(){
  const s=this.active;
  if(!s)return;
  this.active=undefined;
  const v=s.video;
  v.muted=true;v.pause();
  if(v.currentTime>0)this.positions.set(s.item.url,v.ended?0:v.currentTime);
  if(!v.classList.contains('ready')){s.dispose();return;}
  s.stream?.stopLoad();
  // A prior fade must never retire the newly frozen frame on rapid input.
  clearTimeout(this.fade);
  this.frozen?.dispose();this.frozen=s;
 }
 private retire(){
  clearTimeout(this.fade);
  this.fade=setTimeout(()=>{this.frozen?.dispose();this.frozen=undefined},430);
 }
 select(item:MediaItem|undefined,full:boolean,prefs:Preferences){
  clearTimeout(this.timer);
  this.full=full;this.prefs=prefs;
  if(item&&this.active?.item.url===item.url){
   this.audio(this.active.video);
   if(this.active.stream)cap(this.active.stream,this.limit());
   return;
  }
  this.freeze();
  this.report();
  if(!item){this.frozen?.video.classList.remove('ready');this.retire();return;}
  if(full)this.start(item);
  else this.timer=setTimeout(()=>this.start(item),310);
 }
 private start(item:MediaItem,source=0){
  const url=[item.url,...item.alternates??[]][source];
  const v=this.host.ownerDocument.createElement('video');
  v.playsInline=true;v.setAttribute('aria-hidden','true');this.audio(v);
  let deadline:ReturnType<typeof setTimeout>,frame=0;
  const session:Session={item,video:v,dispose:()=>{
   clearTimeout(deadline);
   if(frame)v.cancelVideoFrameCallback?.(frame);
   v.onplaying=v.onerror=v.onloadedmetadata=null;
   session.stream?.destroy();v.pause();v.removeAttribute('src');v.load();v.remove();
  }};
  this.active=session;
  this.host.append(v);
  const fail=(blocked=false)=>{
   if(this.active!==session)return;
   this.active=undefined;session.dispose();
   if(!blocked&&item.alternates?.[source]){this.start(item,source+1);return;}
   this.frozen?.video.classList.remove('ready');this.retire();
   this.report(undefined,blocked?'Select Play to start this trailer.':'Trailer unavailable. Try another video.');
  };
  const reveal=()=>{
   frame=0;
   if(this.active!==session||v.readyState<2)return;
   clearTimeout(deadline);v.classList.add('ready');this.retire();this.report(session);
  };
  deadline=setTimeout(()=>fail(),20000);
  v.onloadedmetadata=()=>{
   const at=this.positions.get(item.url);
   if(at&&at<v.duration-1)v.currentTime=at;
  };
  v.onplaying=()=>{
   if(v.classList.contains('ready')||frame)return;
   if(v.requestVideoFrameCallback)frame=v.requestVideoFrameCallback(reveal);
   else reveal();
  };
  v.onerror=()=>fail();
  if(/\.m3u8($|\?)/i.test(url)&&!v.canPlayType('application/vnd.apple.mpegurl')){
   if(!Hls.isSupported()){fail();return;}
   const h=session.stream=new Hls({enableWorker:false,maxBufferLength:15,maxMaxBufferLength:30,backBufferLength:10,capLevelToPlayerSize:false});
   h.on(Hls.Events.ERROR,(_,data)=>{if(data.fatal)fail()});
   h.on(Hls.Events.MANIFEST_PARSED,()=>cap(h,this.limit()));
   h.attachMedia(v);h.loadSource(url);
  }else v.src=url;
  void v.play().catch(e=>{
   if(this.active!==session)return;
   if(e.name==='NotAllowedError'&&!v.muted){
    v.muted=true;void v.play().catch(()=>fail(true));
   }else fail(e.name==='NotAllowedError');
  });
 }
 destroy(){
  clearTimeout(this.timer);clearTimeout(this.fade);
  const s=this.active;this.active=undefined;s?.dispose();this.frozen?.dispose();this.frozen=undefined;
 }
}
