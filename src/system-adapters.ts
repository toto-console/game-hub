import {safeAvatar} from './model';
export type TrayRow={id:string;title:string;detail:string;source:string;kind:string;time:number;unread?:boolean;conversation?:string;avatarOwner?:string;avatar?:string;artwork?:string;plugin?:string;clear?:()=>void};
type Notice={notificationID?:string;nNotificationID?:string;rtCreated:number;bNewIndicator?:boolean;eType:number;decky?:boolean;data?:Record<string,unknown>};
type Group={notifications:Notice[]};
type Store={GetNotificationsInTray():[Group[],unknown];RemoveGroupFromTray?(g:Group):void};
const text=(v:unknown):string=>{if(typeof v==='string')return v.slice(0,240);if(typeof v==='number')return String(v);if(Array.isArray(v))return v.map(text).join('');if(v&&typeof v==='object'&&'props' in v){const p=(v as {props:{children?:unknown}}).props;return text(p?.children);}return '';};
export function readTray():TrayRow[]{
 const host=window as unknown as {NotificationStore?:Store;DeckyPluginLoader?:{toaster?:{__steamcordSafe?:number}};friendStore?:{GetFriendState(id:unknown):{m_persona?:{m_strPlayerName?:string;avatar_url_medium?:string}}};g_FriendsUIApp?:{FriendStore:{GetFriendIfCached(id:number):{is_friend?:boolean;persona?:{m_strPlayerName?:string;avatar_url_medium?:string}}}}};
 const store=host.NotificationStore;if(!store?.GetNotificationsInTray)throw Error('Steam tray unavailable');const groups=store.GetNotificationsInTray()[0];if(!Array.isArray(groups))throw Error('Steam tray format unavailable');
 return groups.flatMap((group,gi)=>group.notifications.map((n,ni)=>{
  const field=(key:string)=>{try{const v=n.data?.[key];return typeof v==='function'?v.call(n.data):v;}catch{return undefined;}};
  const sender=String(field('steamid_sender')??field('steamid')??field('friend_steamid')??''),offset=/^\d{17}$/.test(sender)?BigInt(sender)-76561197960265728n:0n,account=offset>0n&&offset<=0xffffffffn?Number(offset):0;
  const synthetic=host.DeckyPluginLoader?.toaster?.__steamcordSafe===2&&account>=0xde000000&&account<=0xde0fffff;
  let friend;try{friend=account&&!synthetic?host.g_FriendsUIApp?.FriendStore.GetFriendIfCached(account):undefined;}catch{/* Cache may not be ready. */}
  let persona=friend?.persona;if(!persona&&account){try{persona=host.friendStore?.GetFriendState({GetAccountID:()=>account,ConvertTo64BitString:()=>sender,BIsValid:()=>true})?.m_persona;}catch{}}
  const g=String(field('chat_group_id')??''),c=String(field('chat_id')??''),cls=String(field('getClassName')??'');
  const conversation=!synthetic&&/GroupChatMessage/.test(cls)&&/^[1-9]\d*$/.test(g)&&/^[1-9]\d*$/.test(c)?`group:${g}:${c}`:!synthetic&&/Friend(?:Chat)?Message/.test(cls)&&friend?.is_friend?`friend:${account}`:undefined;
  const source=n.decky?'Decky':synthetic?'Plugin alert via Steamcord':'Steam';
  let kind=n.decky||synthetic?'Plugin alert':conversation?.startsWith('group:')?'Group message':conversation?'Message':/FriendInGame/.test(cls)?'Friend started playing':/FriendOnline/.test(cls)?'Friend online':/FriendRequest/.test(cls)?'Friend request':/Invite/.test(cls)?'Invitation':/Achievement/.test(cls)?'Achievement':/FriendMessage/.test(cls)?'Message':'Steam notification';
  let rollup:Record<string,unknown>={};
  try{const item=field('item') as {body_data?:unknown}|undefined;if(typeof item?.body_data==='string'&&item.body_data.length<32768){const parsed=JSON.parse(item.body_data);if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed))rollup=parsed;}}catch{/* Unknown Steam payload: use the generic notification fallback. */}
  const inventory=n.eType===20&&field('type')===4;
  if(inventory)kind='Inventory';
  const appid=Number(field('appid')??field('app_id')??rollup.app_id??rollup.appid);
  const app=Number.isInteger(appid)&&appid>0?(window as any).appStore?.GetAppOverviewByAppID?.(appid):undefined;
  const count=Number(field('rollup_count'));
  const title=(inventory&&Number.isInteger(count)&&count>0?`${count} New ${count===1?'Item':'Items'} in Your Inventory`:'')||(kind==='Achievement'?text(field('name')):'')||text(field('title'))||persona?.m_strPlayerName||text(app?.display_name)||kind;
  const artwork=safeNoticeArtwork(field('image_url'))??safeNoticeArtwork(field('icon'))??(app?.appid?`https://cdn.akamai.steamstatic.com/steam/apps/${appid}/header.jpg`:undefined);
  // Display only the existing tray preview in memory. Never fetch message history,
  // persist previews or execute notification-supplied content.
  const detail=(kind==='Achievement'?text(field('description')):'')||text(field('body'))||text(field('description'))||(conversation?'Open conversation in Game Hub':inventory?'New Steam inventory items':kind);
  const id=String(n.notificationID??n.nNotificationID??`${n.eType}:${n.rtCreated}:${gi}:${ni}`);
  const time=n.rtCreated>1e12?n.rtCreated:Math.max(0,n.rtCreated)*1000;
  return {id:`tray:${id}`,title,detail,source,kind,time,unread:n.bNewIndicator,conversation,avatarOwner:account&&!synthetic?sender:undefined,avatar:persona||/Message|Friend|Voice/.test(kind)||synthetic?safeNoticeArtwork(field('icon'))??safeNoticeArtwork(persona?.avatar_url_medium):undefined,artwork,
   clear:typeof store.RemoveGroupFromTray==='function'?()=>{const current=store.GetNotificationsInTray()[0].find(v=>v===group||(n.notificationID??n.nNotificationID)!=null&&v.notifications.some(x=>String(x.notificationID??x.nNotificationID)===id));if(!current)return;store.RemoveGroupFromTray!(current);if(store.GetNotificationsInTray()[0].includes(current))throw Error('Steam did not remove this tray group.');}:undefined};
 }));
}
export function openDeckyPlugin(name:string,native:()=>void){const loader=(window as unknown as {DeckyPluginLoader?:{plugins:{name:string}[];deckyState:{setActivePlugin(name:string):void}}}).DeckyPluginLoader;if(!loader?.plugins.some(p=>p.name===name))throw Error('This plugin is not loaded. Use original Decky.');loader.deckyState.setActivePlugin(name);native();}

export function safeNoticeArtwork(value:unknown):string|undefined{
 if(typeof value!=='string')return;
 const avatar=safeAvatar(value);if(avatar)return avatar;
 try{const u=new URL(value);if(u.protocol==='https:'&&!u.username&&!u.password&&(!u.port||u.port==='443')&&['shared.steamstatic.com','community.steamstatic.com','cdn.steamstatic.com','cdn.discordapp.com','media.discordapp.net','cdn.akamai.steamstatic.com','cdn.cloudflare.steamstatic.com','shared.akamai.steamstatic.com','shared.cloudflare.steamstatic.com','community.akamai.steamstatic.com'].includes(u.hostname))return u.href;}catch{}
}
