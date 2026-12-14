export type Destination={kind:'app'|'bundle'|'sub'|'sale'|'creator'|'news';path:string;id:number};
export function destination(input:string):Destination|undefined{
 try{
  const url=new URL(input,'https://store.steampowered.com/');
  if(url.origin!=='https://store.steampowered.com'||url.username||url.password)return;
  const path=url.pathname.slice(1).replace(/\/+$/,'')+'/';
  const product=/^(app|bundle|sub)\/([1-9]\d*)\//.exec(path);
  if(product&&Number.isSafeInteger(+product[2]))return {kind:product[1] as 'app'|'bundle'|'sub',path:product[0],id:+product[2]};
  if(/^sale\/[\w%.-]+\/$/i.test(path))return {kind:'sale',path,id:0};
  if(/^(publisher|developer|franchise|curator)\/[\w%.-]+\/(sale\/[\w%.-]+\/)?$/i.test(path))return {kind:path.split('/').length>3?'sale':'creator',path,id:0};
  if(/^news\/(app|group)\/\d+\/view\/\d+\/$/.test(path))return {kind:'news',path,id:0};
 }catch{/* Unsupported link */}
}
export type ProductRef={appid:number}|{bundleid:number}|{packageid:number};
export function refs(items:any[]):ProductRef[]{
 const unique=new Map<string,ProductRef>();
 for(const i of items){
  if(!Number.isSafeInteger(i?.id)||i.id<=0)continue;
  const ref=i.type==='game'||i.type==='app'||i.type==='dlc'?{appid:i.id}:i.type==='bundle'?{bundleid:i.id}:i.type==='package'||i.type==='sub'?{packageid:i.id}:undefined;
  if(ref)unique.set(JSON.stringify(ref),ref);
 }
 return [...unique.values()];
}
