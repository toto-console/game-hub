import {readGameAchievements} from '../achievements';
import {recordCompat} from '../runtime-compat';
const postGamePath = /^\/game-hub\/post-game\/(\d+)\/?$/;
const exitBackTargets = new WeakMap<object, { menu: string; origin: string }>();

export function backFromGameMenu(history: any, normalBack: () => void) {
  const target = history && exitBackTargets.get(history);
  if (!target || history.location.pathname !== target.menu) return normalBack();
  exitBackTargets.delete(history);
  history.replace(target.origin);
}

/** Consume Steam's post-game detail destination once, whichever arrives first:
 * the game lifetime event or the main window's return navigation. */
export function watchPostGame(main:any, sessions:any, enabled:()=>boolean) {
  const history=main.m_history;
  let exitExpires=0, exited=0, previous=history.location.pathname;
  let menuOrigin='/game-hub/home';
  let lastHubPage = '/game-hub/home';
  const rememberHubPage = (path: string) => {
    if (path === '/game-hub/home/library' || path === '/library') lastHubPage = '/game-hub/home/library';
    if (path === '/game-hub/home') lastHubPage = path;
  };
  rememberHubPage(previous);
  const instances=new Map<number,number>();
  const detailsId=(path:string)=>Number(/^\/library\/app\/(\d+)\/?$/.exec(path)?.[1] || 0);
  const redirect=(id:number)=>{
    exited=0;
    if(enabled()&&typeof history.replace==='function'){recordCompat('post-game-return');history.replace('/game-hub/post-game/'+id);}
  };
  const subscription=sessions?.RegisterForAppLifetimeNotifications?.((event:any)=>{
    const syncId=event.unAppID||instances.get(event.nInstanceID);
    if(typeof window!=='undefined'&&Number.isSafeInteger(syncId)&&syncId>0&&syncId<=0xffffffff)void readGameAchievements(window,syncId,syncId>0x7fffffff,true).catch(()=>{});
    const path=history.location.pathname;
    if(event.bRunning!==true&&event.bRunning!==false)return;
    recordCompat(event.bRunning?'game-start':'game-stop');
    if(event.bRunning){
      exited=0;
      instances.set(event.nInstanceID,event.unAppID||Number(main.MainRunningAppID)||detailsId(path));
      return;
    }
    exited=event.unAppID||instances.get(event.nInstanceID)||0;
    instances.delete(event.nInstanceID);
    if(!exited||Array.from(instances.values()).includes(exited)){exited=0;return;}
    exitExpires=Date.now()+30000;
    if(exited && detailsId(path)===exited) redirect(exited);
  });
  const unlisten=history.listen((update:{pathname?:string;location?:{pathname:string};action?:string},action?:string)=>{
    const location=update.location??update;if(typeof location.pathname!=='string')return;action=update.action??action;
    recordCompat(location.pathname.startsWith('/game-hub/')?'route-gamehub':'route-native');
    const id=detailsId(location.pathname),fromGame=/^\/apprunning(?:\/|$)/.test(previous);
    rememberHubPage(location.pathname);
    if (postGamePath.test(location.pathname) && (detailsId(previous) || fromGame || exited === Number(postGamePath.exec(location.pathname)?.[1]))) {
      exitBackTargets.set(history, { menu: location.pathname, origin: lastHubPage });
    } else if (location.pathname !== previous) {
      exitBackTargets.delete(history);
    }
    const previousMenu=/^\/game-hub\/post-game\/(\d+)$/.exec(previous);
    if(/^\/game-hub\/post-game\/\d+$/.test(location.pathname)&&!previousMenu){
      if(/^\/(?:game-hub\/(?:home|library)(?:\/|$)|library(?:\/home)?$)/.test(previous))menuOrigin=previous;
      else menuOrigin='/game-hub/home';
    }
    const leavingMenu=previousMenu&&action==='POP'&&id===Number(previousMenu[1]);
    previous=location.pathname;
    if(leavingMenu&&enabled()){exited=0;history.replace(menuOrigin);return;}
    if(id && ((id===exited && Date.now()<exitExpires) || fromGame)) redirect(id);
    else if(id || Date.now()>=exitExpires) exited=0;
  });
  return ()=>{exitBackTargets.delete(history);unlisten();if(typeof subscription==='function')subscription();else subscription?.unregister?.();};
}
