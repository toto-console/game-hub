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
    if(enabled()) history.replace('/game-hub/post-game/'+id);
  };
  const subscription=sessions?.RegisterForAppLifetimeNotifications?.((event:any)=>{
    const path=history.location.pathname;
    if(event.bRunning){
      exited=0;
      instances.set(event.nInstanceID,event.unAppID||Number(main.MainRunningAppID)||detailsId(path));
      return;
    }
    exited=event.unAppID||instances.get(event.nInstanceID)||0;
    exitExpires=Date.now()+30000;
    instances.delete(event.nInstanceID);
    if(exited && detailsId(path)===exited) redirect(exited);
  });
  const unlisten=history.listen((location:{pathname:string},action?:string)=>{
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
  return ()=>{exitBackTargets.delete(history);unlisten();subscription?.unregister?.();};
}
