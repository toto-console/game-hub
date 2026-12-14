import {startActivities} from './home/activity-manager';
import {profileShoulders} from './ActivityGlyph';
import {accountOf, savedGames, totals, levelFor} from './trophy-ledger';
import {profileCover} from './home/StoreCover';
import {startGamingSession} from './gaming-session';
import {packagePlatformAllowed} from './package-platform';
import {setOverlayInitialization} from './center-diagnostics';
import {activityGameId,rememberHomeGame} from './resume-running-game';
import {SpeakerOverlay} from './SpeakerOverlay';
import {useSpeakerPreference} from './speaker-preference';
import {OVERLAY_COMPOSITION} from './overlay-compatibility';
import {CenterCompatibility} from './CenterCompatibility';
import {initializeLanguage} from './i18n';
import {T} from "./i18n";
import {connectBackAudio} from './back-audio';
import {startNavigationAudio,playSound,readSoundRevision} from './native-navigation-audio';
import {stopInstallNotices} from './home/install-notices';
import {startUpdateChecks} from './software-updates';
import {connectWelcome} from './home/welcome-services';
import {connectDesktopCenterFallback,supportsDesktopCenter} from './desktop-center-fallback';
import {openMediaManager} from './MediaManager';
import {connectStoreAppearance,type StoreOptions,type StoreResult} from './store-appearance';
import {connectFullscreenWeb,openGameHubWeb,restoreOriginalWeb,setWebOwnerResolver,type WebWindow} from './fullscreen-web';
import {exitGameAndConfirm,showExitedGame} from './game-exit';
import {GAME_HUB_LIBRARY,openGameHubLibrary} from './home/native-library';
import {connectFocusGloss} from './focus-gloss';
import {startSoundtracks} from './themedeck-adapter';
import {GameMusicRoute,GAME_MUSIC_ROUTE,openGameMusic} from './GameMusicSettings';
import {startHomeModule,HomePreferences} from './home/module';
import {connectHomeFocus} from './home-focus';
import {windowForDocument,recordCompat} from './runtime-compat';
import {bindWhenReady} from './startup-ready';
import {connectProfileReturn,clearProfileReturn} from './profile-return';
import {createPlayerSearch} from './player-search';
import {fetchNoCors,callable,addEventListener as onDeckyEvent,removeEventListener as offDeckyEvent} from '@decky/api';
import {createFriendManagement} from './friend-management';
import {openDeckyPlugin} from './system-adapters';
import {decky as loadedDecky} from './decky-adapter';
import {startLaunchCurtain,startBundledSteamcord} from './steamcord-adapter';
import {accountPickerCSS} from './account-picker-style';
import {watchCallMembers} from './discord-party';
import {showHubPopup} from './playhub-notifications';
import {createNotificationStore} from './notification-store';
import {ControlCenter,type CenterActions} from './ControlCenter';
import {createControlCenter} from './control-center-entry';
import {type HubTab} from './Panel';
import {startBundledNotifications} from './bundled-steam-notices';
import {startTrophySync} from './trophy-sync';
import { definePlugin, routerHook } from '@decky/api';

import { DialogButton, SliderField, Focusable, Navigation, Router, TextField, ScrollPanel, classMap, replacePatch, callOriginal } from '@decky/ui';

import { useState, useEffect, useLayoutEffect, useRef, useSyncExternalStore, type ComponentType, type ComponentProps, type RefAttributes } from 'react';

import {createPlayerActions} from './player-actions';
import {createSteamGroupAdapter} from './groups';
import {createSteamVoiceAdapter} from './voice';
import {createMessagesBridge} from './messages';

import {fullscreenCSS,controlCenterHeaders} from './fullscreen';

import { Panel, type Controls, type ButtonProps, type HistoryProps } from './Panel';

import { readSteamFriends, type SocialBridge } from './model';

import { defaults, loadSettings, saveSettings, type Settings } from './settings';

import { css } from './styles';

import {connectSocialEntry,HUB_ROUTE,type EntryAdapter} from './social-entry';



const ROUTE=HUB_ROUTE;

function DeckyButton({children,className,...props}:ButtonProps){

  const [focused,setFocused]=useState(false);

  return <DialogButton data-gh-control="" {...props} className={`${className ?? ''}${focused?' gbs-focus':''}`} onGamepadFocus={()=>setFocused(true)} onGamepadBlur={()=>setFocused(false)}>{children}</DialogButton>;

}

type NativeKeyboard={KeyboardLocation?:string;IsShowingVirtualKeyboard?:{Value:boolean;Subscribe:(fn:(open:boolean)=>void)=>{Unsubscribe:()=>void}};SetVirtualKeyboardHidden?:()=>void};
const keyboardManager=()=>(Router?.WindowStore?.GamepadUIMainWindowInstance as unknown as {VirtualKeyboardManager?:NativeKeyboard})?.VirtualKeyboardManager;
// Verified in installed steamui/sp.js: a falsy onEnterKeyPress return consumes
// virtual Enter before DispatchKeypress; TextField forwards this to its input.
const KeyboardTextField=TextField as ComponentType<ComponentProps<typeof TextField>&{onEnterKeyPress?:()=>null;strEnterKeyLabel?:string}>;
// Steam ScrollPanel forwards focus registration and supplies its scroll context.
const HistoryPanel=(ScrollPanel??Focusable) as ComponentType<Omit<HistoryProps,'historyRef'>&RefAttributes<HTMLDivElement>&{focusable:boolean;scrollDirection:string;noFocusRing:boolean}>;
const MessageTarget=Focusable as ComponentType<import('react').HTMLAttributes<HTMLDivElement>&{focusable:boolean;noFocusRing:boolean;focusClassName:string}>;
const controls:Controls={
  Message:props=><MessageTarget data-gh-control="" {...props} focusable tabIndex={0} noFocusRing focusClassName="gbs-message-focus"/>,
  History:({historyRef,...props})=><HistoryPanel {...props} ref={historyRef} focusable={false} noFocusRing scrollDirection="y"/>,
  Slider:({label,value,max,onChange})=><SliderField label={label} value={value} min={0} max={max} step={5} minimumDpadGranularity={5} showValue valueSuffix="%" onChange={onChange}/>,
  keyboard:{location:()=>keyboardManager()?.KeyboardLocation,visible:()=>!!keyboardManager()?.IsShowingVirtualKeyboard?.Value,hide:()=>keyboardManager()?.SetVirtualKeyboardHidden?.(),subscribe:fn=>{const sub=keyboardManager()?.IsShowingVirtualKeyboard?.Subscribe?.(fn);return()=>sub?.Unsubscribe?.();}},

  Input:({value,onChange,onConfirm,label,placeholder,disabled})=><div className="gbs-text-field"><KeyboardTextField onEnterKeyPress={onConfirm?()=>{onConfirm();return null;}:undefined} strEnterKeyLabel={onConfirm?'Done':undefined} value={value} onChange={e=>onChange(e.target.value)} aria-label={label} title={placeholder} disabled={disabled} bShowClearAction={false}/></div>,

  Button:DeckyButton,

  Group:({children,onBack,horizontal,...props})=><Focusable {...props} flow-children={horizontal?'row':'column'} onCancel={onBack?e=>{e.stopPropagation();onBack();}:undefined}>{children}</Focusable>

};

const voiceAdapter=createSteamVoiceAdapter(window);
const baseBridge:SocialBridge={
  playerSearch:createPlayerSearch(fetchNoCors),
  friendManagement:createFriendManagement(window),
  searchPlayersNative:query=>{openGameHubWeb('https://steamcommunity.com/search/users/#text='+encodeURIComponent(query.trim()),url=>Navigation.NavigateToSteamWeb(url));Navigation.CloseSideMenus?.();},

  playerActions:createPlayerActions(window),
  openFriendChat:(id)=>{if(!/^7656119\d{10}$/.test(id))throw Error('Invalid Steam friend.');const a=(window as unknown as {g_FriendsUIApp?:{GetDefaultBrowserContext():unknown;ShowFriendChatDialog(context:unknown,id:number,activate:boolean):unknown}}).g_FriendsUIApp;if(typeof a?.ShowFriendChatDialog!=='function')throw Error('Native friend chat is unavailable. Open Steam Friends & Chat.');a.ShowFriendChatDialog(a.GetDefaultBrowserContext(),Number(BigInt(id)-76561197960265728n),true);},

  messages:createMessagesBridge(window),
  voice:voiceAdapter,
  groups:createSteamGroupAdapter(window,voiceAdapter),
  openVoiceSettings:()=>{const client=(window as unknown as {SteamClient?:{URL?:{ExecuteSteamURL?:(url:string)=>void}}}).SteamClient;if(!client?.URL?.ExecuteSteamURL)throw Error('Open Steam Friends & Chat to access voice settings.');client.URL.ExecuteSteamURL('steam://open/settings/voice');},

  readFriends:()=>readSteamFriends(window),

  openNative:()=>{if(typeof Navigation?.NavigateToChat!=='function')throw new Error('Navigation unavailable');Navigation.NavigateToChat();Navigation.CloseSideMenus?.();},

  openProfile:(id)=>{if(!/^7656119\d{10}$/.test(id)||typeof Navigation?.NavigateToSteamWeb!=='function')throw new Error('Profile navigation unavailable');openGameHubWeb(`https://steamcommunity.com/profiles/${id}`,url=>Navigation.NavigateToSteamWeb(url));Navigation.CloseSideMenus?.();}

};

export default definePlugin(()=>{
  // Packaging substitutes this token after bundling. Keep its value opaque to
  // Rollup so it cannot prune the production OS checks as unreachable.
  if(!packagePlatformAllowed(JSON.parse('"__GAMEHUB_PACKAGE_TARGET__"'), navigator.platform)) {
    return {name:'Game Base Social',icon:<span>!</span>,content:<div>Incompatible Game Hub package. Install the matching Windows or SteamOS/Bazzite download from GitHub. Native Steam remains available; your settings are unchanged.</div>};
  }


  recordCompat('initializing');
  const stopActivities=startActivities(window);
  const stopTrophies=startTrophySync(window);
  const stopGaming=startGamingSession();
  const stopNotices=startBundledNotifications();
  const stopCompanion=startBundledSteamcord();
  const stopCurtain=startLaunchCurtain();
  const stopAudio=startNavigationAudio();const stopUpdates=startUpdateChecks();
  const stopHome=startHomeModule();
  const stopSoundtracks=startSoundtracks();
  const musicRoutes:string[]=[];
  for(const route of [GAME_MUSIC_ROUTE,GAME_MUSIC_ROUTE+"/:appid"]){
    try{routerHook.addRoute(route,GameMusicRoute,{exact:true});musicRoutes.push(route);}
    catch{recordCompat("route-registration-failed");}
  }
  let storage:Storage|undefined;

  try {storage=window.localStorage;} catch { /* Preferences can remain session-only. */ }

  let settings=loadSettings(storage);
  initializeLanguage(storage,window.navigator.language);
  const stopWebOwner=setWebOwnerResolver(()=>Router.WindowStore?.GamepadUIMainWindowInstance);
  const storeApply=callable<[url:string,options:StoreOptions],StoreResult>('store_appearance');
  let storeStatus:StoreResult={applied:false,reason:'Open the Store to apply its appearance.'};
  const storeAdapters=new Set<ReturnType<typeof connectStoreAppearance>>();
  const webAdapters=new Set<ReturnType<typeof connectFullscreenWeb>>();
  let webOwnerSerial=0;

  let entry:EntryAdapter|undefined;

  let registered=false;
  let globalRegistered=false;
  let entryRequest:{tab:HubTab;serial:number;conversation?:string;friend?:string;returnToProfile?:()=>void}={tab:'Friends',serial:0};
  const requestListeners=new Set<()=>void>();
  const requestSubscribe=(fn:()=>void)=>{requestListeners.add(fn);return()=>{requestListeners.delete(fn);};};
  const requestSnapshot=()=>entryRequest;
  let center=createControlCenter(Router?.WindowStore?.GamepadUIMainWindowInstance,replacePatch,callOriginal,()=>registered&&settings.enabled&&settings.controlCenter,controlCenterHeaders(classMap));

  let profileReturn=connectProfileReturn(Router?.WindowStore?.GamepadUIMainWindowInstance,()=>{center.show();},()=>center.getSnapshot(),()=>{try{return baseBridge.friendManagement?.account();}catch{return undefined;}});
  let mainOwner=Router?.WindowStore?.GamepadUIMainWindowInstance;
  // Steam can load plugins before creating its main window. Bind from Decky's
  // mounted window component, not a timer or a controller-global listener.
  const attachMain=()=>{
    const instance=Router?.WindowStore?.GamepadUIMainWindowInstance;
    if(!instance||(instance===mainOwner&&center.connected))return;
    profileReturn.dispose();center.dispose();mainOwner=instance;
    center=createControlCenter(instance,replacePatch,callOriginal,()=>registered&&settings.enabled&&settings.controlCenter,controlCenterHeaders(classMap));
    profileReturn=connectProfileReturn(instance,()=>{center.show();},()=>center.getSnapshot(),()=>{try{return baseBridge.friendManagement?.account();}catch{return undefined;}});
    connectEntry();
  };
  let saveFailed=false;

  const listeners=new Set<()=>void>();

  const subscribe=(fn:()=>void)=>{listeners.add(fn);return ()=>{listeners.delete(fn);};};

  const getSnapshot=()=>settings;

  const connectEntry=()=>{

    entry?.dispose();entry=undefined;

    if(!registered||!settings.enabled||!settings.friendsEntry)return;

    try {entry=connectSocialEntry(Router?.WindowStore?.GamepadUIMainWindowInstance,replacePatch,callOriginal,()=>settings.enabled&&settings.friendsEntry);}catch{/* Existing native entry remains intact. */}

  };

  const setSettings=(next:Settings)=>{const reconnect=next.enabled!==settings.enabled||next.friendsEntry!==settings.friendsEntry;settings=next;if(!next.enabled||!next.controlCenter){center.close();for(const ctx of overlayContexts.values())ctx.store.close();}saveFailed=!saveSettings(next,storage);for(const adapter of webAdapters)adapter.refresh();for(const adapter of storeAdapters)adapter.refresh();if(reconnect)connectEntry();listeners.forEach(fn=>fn());};

  const bridge:SocialBridge={...baseBridge,openProfile:id=>{profileReturn.begin();try{baseBridge.openProfile(id);}catch(e){profileReturn.cancel();throw e;}},openNative:()=>{if(entry?.connected)entry.openNative();else baseBridge.openNative();}};

  const notifications=createNotificationStore(bridge,()=>settings);
  let voiceNoticeSequence=0;
  const stopVoiceNotices=watchCallMembers((name,joined,avatar)=>{
   if(!settings.enabled||!settings.party||!settings.voiceAlerts||settings.quietPreviews)return;
   const time=Date.now(),detail=joined?'Joined the call':'Left the call';
   void showHubPopup({id:'voice-member:'+time+':'+(++voiceNoticeSequence),kind:detail,title:name,detail,avatar,source:'Steamcord',time},settings.notificationPreview).catch(()=>false);
  });
  const back=()=>Navigation.NavigateBack?.();

  function Room(){const s=useSyncExternalStore(subscribe,getSnapshot,getSnapshot);const request=useSyncExternalStore(requestSubscribe,requestSnapshot,requestSnapshot);return <><style>{fullscreenCSS(classMap)}</style><Panel controls={controls} bridge={bridge} settings={s} setSettings={setSettings} onBack={back} initialTab={request.tab} entryRequest={request}/>{saveFailed&&<div className="gbs-root"><p role="status" className="gbs-error">Preferences apply for this session; storage is unavailable.</p></div>}</>;}

  try {if(typeof routerHook?.addRoute==='function'){routerHook.addRoute(ROUTE,Room,{exact:true});registered=true;}} catch {/* Quick Access remains available. */}

  connectEntry();
  const homeFocus=new Map<Document,ReturnType<typeof connectHomeFocus>>();
  const goHome=(instance:any,navigate:()=>void)=>{rememberHomeGame(instance?.BrowserWindow?.document,Number(instance?.params?.appid??center.currentAppId??Router.MainRunningApp?.appid));const helper=homeFocus.get(instance?.BrowserWindow?.document);if(helper)helper.navigate(navigate);else navigate();};
  const actions:CenterActions={
    exitGame:async()=>{
      const id=Number(activityGameId(document,center.currentAppId));
      await exitGameAndConfirm(Router,(window as any).SteamClient,id,appid=>(window as any).appStore?.GetAppOverviewByAppID(appid));
      center.close(false);
      showExitedGame(Router.WindowStore?.GamepadUIMainWindowInstance,id);
    },
    hub:(tab,conversation,friend)=>{if(!registered)throw Error('Game Hub route is unavailable.');entryRequest={tab,conversation,friend,serial:entryRequest.serial+1};requestListeners.forEach(fn=>fn());const main=Router.WindowStore?.GamepadUIMainWindowInstance as unknown as {LocationPathName?:string};if(main?.LocationPathName!==ROUTE)Navigation.Navigate(ROUTE);},
    home:()=>goHome(Router.WindowStore?.GamepadUIMainWindowInstance,()=>Navigation.Navigate('/game-hub/home')),games:()=>openGameHubLibrary(path=>Navigation.Navigate(path)),
    notifications:()=>center.runNative(()=>Navigation.OpenQuickAccessMenu(0)),downloads:()=>Navigation.Navigate('/library/downloads'),
    sound:()=>Navigation.Navigate('/settings/audio'),accessories:()=>Navigation.Navigate('/settings/controller/menu/0'),
    web:url=>{const main=Router.WindowStore?.GamepadUIMainWindowInstance;if(typeof main?.NavigateToSteamWeb!=='function')throw Error('Steam Store navigation is unavailable. Reopen the Control Center and try again.');openGameHubWeb(url,u=>main.NavigateToSteamWeb(u),main);},
    library:id=>id?Navigation.Navigate(`/game-hub/post-game/${id}`):openGameHubLibrary(path=>Navigation.Navigate(path)),
    profile:async()=>{
      const client=(window as unknown as {SteamClient?:{URL?:{GetSteamURLList?:(keys:string[])=>Promise<Record<string,{url:string}>>}}}).SteamClient;
      const main=Router.WindowStore?.GamepadUIMainWindowInstance as unknown as {NavigateToSteamWeb?:(url:string)=>void};
      if(!client?.URL?.GetSteamURLList||typeof main?.NavigateToSteamWeb!=='function')throw Error('Your Steam profile is unavailable. Use Steam View Profile.');
      const url=(await client.URL.GetSteamURLList(['SteamIDMyProfile'])).SteamIDMyProfile?.url;
      if(!url||new URL(url).origin!=='https://steamcommunity.com')throw Error('Steam did not provide your profile. Use Steam View Profile.');
      return ()=>openGameHubWeb(url,u=>main.NavigateToSteamWeb!(u),main);
    },
    steamSettings:()=>Navigation.Navigate('/settings'),notificationSettings:()=>Navigation.Navigate('/settings/notifications'),voiceSettings:()=>baseBridge.openVoiceSettings?.(),
    deckyPage:page=>Navigation.Navigate(page==='store'?'/decky/store':'/decky/settings'),power:(anchor,onCancel)=>(Router.OpenPowerMenu as (anchor:HTMLElement,onCancel:()=>void)=>void)(anchor,onCancel),decky:()=>center.runNative(()=>Navigation.OpenQuickAccessMenu(999))
  };
  const stopWelcome=connectWelcome(bridge,actions,controls,notifications);
  // Decky mounts this shared component in each Steam GamepadUI window. Resolve
  // the owner from the DOM marker; never assume the desktop main window owns input.
  type OverlayWindow=NonNullable<typeof Router.WindowStore>['SteamUIWindows'][number]&{
    IsGamepadUIOverlayWindow?:()=>boolean;IsAnyVRWindow?:()=>boolean;
    VirtualKeyboardManager?:NativeKeyboard;LocationPathName:string;
  };
  const overlayContexts=new Map<OverlayWindow,ReturnType<typeof createOverlayContext>>();
  const closeForMusic=()=>{center.close(false);for(const ctx of overlayContexts.values())ctx.store.close(false);};
  window.addEventListener("game-hub:open-music",closeForMusic);
  function createOverlayContext(instance:OverlayWindow){
    const overlayAPI=()=> (window as unknown as {SteamClient?:{Overlay?:{RegisterForOverlayActivated?:(fn:(pid:number,app:number,active:boolean,userInitiated:boolean)=>void)=>{unregister:()=>void}}}}).SteamClient?.Overlay;
    const store=createControlCenter(instance,replacePatch,callOriginal,()=>registered&&settings.enabled&&settings.controlCenter,controlCenterHeaders(classMap),{
      mode:OVERLAY_COMPOSITION,subscribe:fn=>{const api=overlayAPI();if(!api?.RegisterForOverlayActivated)throw Error('Overlay activation API unavailable');const h=api.RegisterForOverlayActivated(fn);if(typeof h?.unregister!=='function')throw Error('Overlay activation subscription unavailable');return()=>h.unregister();}
    });
    try {
    const returning=connectProfileReturn(instance,()=>{store.show();},()=>store.getSnapshot(),()=>{try{return baseBridge.friendManagement?.account();}catch{return undefined;}});
    const localControls:Controls={...controls,keyboard:{
      location:()=>instance.VirtualKeyboardManager?.KeyboardLocation,
      visible:()=>!!instance.VirtualKeyboardManager?.IsShowingVirtualKeyboard?.Value,
      hide:()=>instance.VirtualKeyboardManager?.SetVirtualKeyboardHidden?.(),
      subscribe:fn=>{const sub=instance.VirtualKeyboardManager?.IsShowingVirtualKeyboard?.Subscribe(fn);return()=>sub?.Unsubscribe();}
    }};
    const localBridge:SocialBridge={...baseBridge,
      openProfile:id=>{if(!/^7656119\d{10}$/.test(id))throw Error('Invalid Steam profile.');returning.begin();try{openGameHubWeb(`https://steamcommunity.com/profiles/${id}`,url=>instance.NavigateToSteamWeb(url),instance);}catch(e){returning.cancel();throw e;}},
      searchPlayersNative:query=>openGameHubWeb('https://steamcommunity.com/search/users/#text='+encodeURIComponent(query.trim()),url=>instance.NavigateToSteamWeb(url),instance),
      openNative:()=>instance.Navigate('/chat')
    };
    const navigate=(path:string)=>instance.Navigate(path);
    const exitGame=async()=>{
      const id=Number(activityGameId(instance.BrowserWindow.document,store.currentAppId));
      await exitGameAndConfirm(Router,(window as any).SteamClient,id,appid=>(window as any).appStore?.GetAppOverviewByAppID(appid));
      store.close(false);
      showExitedGame(Router.WindowStore?.GamepadUIMainWindowInstance,id);
    };
    const localActions:CenterActions={...actions,exitGame,
      home:()=>goHome(instance,()=>navigate('/game-hub/home')),games:()=>openGameHubLibrary(navigate),
      hub:()=>{throw Error('Use the in-overlay Game Hub panel.');},
      notifications:()=>store.runNative(()=>instance.MenuStore.OpenQuickAccessMenu(0)),downloads:()=>navigate('/library/downloads'),
      sound:()=>navigate('/settings/audio'),accessories:()=>navigate('/settings/controller/menu/0'),
      steamSettings:()=>navigate('/settings'),notificationSettings:()=>navigate('/settings/notifications'),
      decky:()=>store.runNative(()=>instance.MenuStore.OpenQuickAccessMenu(999)),deckyPage:page=>navigate(page==='store'?'/decky/store':'/decky/settings'),
      web:url=>openGameHubWeb(url,u=>instance.NavigateToSteamWeb(u),instance),library:id=>id?navigate(`/game-hub/post-game/${id}`):openGameHubLibrary(navigate),
      profile:async()=>{const client=(window as any).SteamClient;const url=(await client.URL.GetSteamURLList(['SteamIDMyProfile'])).SteamIDMyProfile?.url;if(!url||new URL(url).origin!=='https://steamcommunity.com')throw Error('Steam profile unavailable.');return()=>openGameHubWeb(url,u=>instance.NavigateToSteamWeb(u),instance);}
    };
    return {composition:(instance as unknown as import('./control-center-entry').CenterWindow).CompositionStateStore,store,controls:localControls,bridge:localBridge,actions:localActions,beforeProfile:returning.begin,dispose(){returning.dispose();store.dispose();}};
    } catch(error){store.dispose();throw error;}
  }
  function GlobalCenter(){
    const showSpeakers=useSpeakerPreference();
    const windows=/Win/i.test(navigator.platform);
    const s=useSyncExternalStore(subscribe,getSnapshot,getSnapshot),marker=useRef<HTMLSpanElement>(null);
    const [context,setContext]=useState<ReturnType<typeof createOverlayContext>|'main'>();
    useEffect(()=>{
      if(context!=='main')return;
      const view=marker.current?.ownerDocument.defaultView;
      if(!view)return;
      const store=center;
      const client=(view as any).SteamClient;
      const getDesktopGame=()=>Router.RunningApps?.find(app=>supportsDesktopCenter(app.display_name)&&
        (window as any).appStore?.GetAppOverviewByAppID(Number(app.appid))?.app_type===1073741824);
      const openForGame=()=>{
        const game=getDesktopGame();
        if(!game)return false;
        const gameid=String((window as any).appStore?.GetAppOverviewByAppID(Number(game.appid))?.m_gameid??(game as {gameid?:string}).gameid??'');
        return store.showDesktopFallback(()=>{if(gameid&&Number(getDesktopGame()?.appid)===Number(game.appid))(window as any).SteamClient?.Apps?.RaiseWindowForGame?.(gameid);},Number(game.appid));
      };
      let timer:ReturnType<typeof setTimeout>|undefined;
      let guideAt=-Infinity;
      const revealDesktopGame=()=>{
        if(!registered||!settings.enabled||!settings.controlCenter)return false;
        if(!getDesktopGame()||!client?.Window?.BringToFront)return false;
        if(timer)return true;
        client.Window.BringToFront();
        let attempts=0;
        const reveal=()=>{
          timer=undefined;
          if(!registered||!settings.enabled||!settings.controlCenter||!getDesktopGame()||store.getSnapshot())return;
          if(view.document.hasFocus()){if(!openForGame())store.native();return;}
          if(++attempts<12)timer=setTimeout(reveal,50);
          else store.native();
        };
        timer=setTimeout(reveal,0);
        return true;
      };
      store.setDesktopMenuRequest(()=>performance.now()-guideAt<400||(!store.getSnapshot()&&revealDesktopGame()));
      const guideListener=onDeckyEvent('desktop_game_guide',()=>{
        if(!getDesktopGame()||!registered||!settings.enabled||!settings.controlCenter)return;
        guideAt=performance.now();
        if(!store.getSnapshot()||!view.document.hasFocus())revealDesktopGame();
      });
      const disconnect=connectDesktopCenterFallback(view,{
        enabled:()=>registered&&settings.enabled&&settings.controlCenter,
        running:()=>Router.RunningApps??[],
        isShortcut:id=>(window as any).appStore?.GetAppOverviewByAppID(id)?.app_type===1073741824,
        overlays:()=>{const api=(window as any).SteamClient?.Overlay;if(!api?.GetOverlayBrowserInfo)return Promise.reject(Error('Overlay detection unavailable'));return api.GetOverlayBrowserInfo();},
        open:openForGame,isOpen:()=>store.getSnapshot()
      });
      // A game can reclaim the foreground (or exit) without closing Steam's modal.
      // Discard that hidden session so the next Guide press opens a fresh one.
      const onBlur=()=>{if(store.getSnapshot()&&store.currentAppId)store.close(false);};
      view.addEventListener('blur',onBlur);
      const stopWatching=store.subscribe(()=>{
        clearInterval(sessionWatch);
        if(store.getSnapshot()&&store.currentAppId)sessionWatch=setInterval(()=>{
          if(Number(getDesktopGame()?.appid)!==store.currentAppId)store.close(false);
        },300);
      });
      let sessionWatch:ReturnType<typeof setInterval>|undefined;
      return ()=>{offDeckyEvent('desktop_game_guide',guideListener);view.removeEventListener('blur',onBlur);stopWatching();clearInterval(sessionWatch);clearTimeout(timer);store.setDesktopMenuRequest(undefined);disconnect();};
    },[context]);
    useLayoutEffect(()=>{const doc=marker.current?.ownerDocument;if(doc)return connectBackAudio(doc,()=>settings.enabled,playSound,readSoundRevision);},[]);
    useLayoutEffect(()=>{const doc=marker.current?.ownerDocument;if(doc)return connectFocusGloss(doc,()=>settings.enabled&&settings.motion);},[s.motion,s.enabled]);
    useLayoutEffect(()=>bindWhenReady(()=>{const doc=marker.current?.ownerDocument;return windowForDocument(Router?.WindowStore,doc) as OverlayWindow|undefined;},instance=>{
      if(instance&&instance===Router.WindowStore?.GamepadUIMainWindowInstance){if(!instance.MenuStore?.OpenSideMenu||!((instance as any).MenuStore?.CloseSideMenus))return false;attachMain();recordCompat('main-ready');setContext('main');return;}
      // WindowStore may publish the instance before its overlay identity is initialized.
      if(instance.IsAnyVRWindow?.())return;
      if(!instance.IsGamepadUIOverlayWindow?.())return false;
      const ctx=createOverlayContext(instance);setOverlayInitialization('ready');recordCompat('overlay-ready');overlayContexts.set(instance,ctx);setContext(ctx);
      return()=>{overlayContexts.delete(instance);ctx.dispose();};
    },error=>{recordCompat('window-bind-failed');setOverlayInitialization('initialization-failed');console.error('[Game Hub] Control Center initialization failed; native Steam remains available.',error);}),[]);
    useLayoutEffect(()=>bindWhenReady(()=>{const doc=marker.current?.ownerDocument;return windowForDocument(Router?.WindowStore,doc);},instance=>{const doc=instance.BrowserWindow.document;const helper=connectHomeFocus(instance as any,()=>settings.enabled&&settings.controlCenter,()=>settings.motion);homeFocus.set(doc,helper);return()=>{homeFocus.delete(doc);helper.dispose();};}),[]);
    useLayoutEffect(()=>{const doc=marker.current?.ownerDocument;if(doc)homeFocus.get(doc)?.refresh();},[s]);
    useLayoutEffect(()=>bindWhenReady(()=>{const doc=marker.current?.ownerDocument;return windowForDocument(Router?.WindowStore,doc);},instance=>{
      const main=instance===Router.WindowStore?.GamepadUIMainWindowInstance,web=instance as unknown as WebWindow;
      if(web.IsAnyVRWindow?.())return;
      if(!main&&!web.IsGamepadUIOverlayWindow?.())return false;
      const owner='profile-window-'+(++webOwnerSerial);
      const adapter=connectFullscreenWeb(instance as unknown as WebWindow,()=>settings.enabled&&settings.fullscreenWeb,replacePatch,callOriginal,classMap,()=>settings.enabled&&settings.profileAppearance,id=>{
        if(!settings.enabled||!settings.messages||!bridge.messages)return;
        const conversation=bridge.messages.friend(id);clearProfileReturn();
        if(main){
          const previous=entryRequest;let returned=false;
          const returnToProfile=()=>{if(returned)return;returned=true;entryRequest=previous;web.m_history.goBack?.();};
          entryRequest={tab:'Messages',conversation,returnToProfile,serial:entryRequest.serial+1};requestListeners.forEach(fn=>fn());instance.Navigate(ROUTE);
        } else {
          let returned=false;
          const returnToProfile=()=>{if(returned)return;returned=true;overlayContexts.get(instance as OverlayWindow)?.store.close(false);};
          instance.BrowserWindow.document.dispatchEvent(new CustomEvent('game-hub:profile-message',{detail:{conversation,returnToProfile}}));
        }
      },profileCover,(url,id,src)=>callable<[owner:string,url:string,id:number,src:string],void>('profile_cover_ready')(owner,url,id,src),async(url,account)=>{
        if(account!==accountOf(window))return;
        const games=await savedGames(account);
        if(!games.length||account!==accountOf(window))return;
        const counts=totals(games),level=levelFor(counts.xp);
        const stats={Platinum:counts.Platinum,Gold:counts.Gold,Silver:counts.Silver,Bronze:counts.Bronze,total:counts.total,level:level.level,percent:level.next?Math.floor(100*level.progress/level.next):100};
        await callable<[owner:string,url:string,account:string,values:typeof stats],void>('profile_stats_ready')(owner,url,account,stats);
      },playSound);
      webAdapters.add(adapter);
      const store=connectStoreAppearance(instance as unknown as WebWindow,()=>settings,(url,options)=>storeApply(url,{...options,owner,shoulders:url.startsWith('https://steamcommunity.com/')?profileShoulders():undefined}),replacePatch,callOriginal,(result,url)=>{adapter.appearance(url||'',result.applied);storeStatus=result;listeners.forEach(fn=>fn());});
      storeAdapters.add(store);
      return()=>{store.dispose();storeAdapters.delete(store);adapter.dispose();webAdapters.delete(adapter);};
    }),[]);
    return <><span ref={marker} hidden/>{s.enabled&&<style>{accountPickerCSS(s.motion)}</style>}{s.enabled&&showSpeakers&&context&&((windows&&context==='main')||(!windows&&context!=='main'))&&<SpeakerOverlay windows={windows} composition={context==='main'?undefined:context.composition}/>}{context&&<ControlCenter {...(context==='main'?{store:center,controls,bridge,actions,beforeProfile:profileReturn.begin}:context)} settings={s} notifications={notifications} saveSettings={setSettings}/>}</>;
  }
  try{routerHook.addGlobalComponent('GameBaseControlCenter',GlobalCenter);globalRegistered=true;}catch{recordCompat('route-registration-failed');/* Without a mounted component the hook always uses native Steam. */}


  function QuickAccess(){
    const owner=useRef<HTMLDivElement>(null);
    const owningCenter=()=>{const instance=windowForDocument(Router?.WindowStore,owner.current?.ownerDocument) as OverlayWindow|undefined;return instance===Router.WindowStore?.GamepadUIMainWindowInstance?center:instance?overlayContexts.get(instance)?.store:undefined;};

    const s=useSyncExternalStore(subscribe,getSnapshot,getSnapshot);

    const [navigationError,setNavigationError]=useState(false);
    const storeState=useSyncExternalStore(subscribe,()=>storeStatus);

    const {Button}=controls;

    return <div ref={owner} className="gbs-root gbs-compact"><style>{css}</style><div className="gbs-panel"><div className="gbs-eyebrow">Steam social</div><h2>Game Base</h2><details><summary>Home Dashboard development module</summary><HomePreferences controls={controls}/></details><p>Friends, conversations, and your next session.</p>

      {s.enabled&&registered&&<Button className="gbs-button gbs-primary" onClick={()=>{Navigation.Navigate(ROUTE);Navigation.CloseSideMenus?.();}}>Open Game Base</Button>}

      {s.enabled&&s.controlCenter&&globalRegistered&&<Button className="gbs-button" onClick={()=>{setNavigationError(false);if(!owningCenter()?.show())setNavigationError(true);}}>Open Control Center</Button>}
      <Button className="gbs-button" aria-pressed={s.controlCenter} onClick={()=>setSettings({...s,controlCenter:!s.controlCenter})}>Control Center replacement: {s.controlCenter?<T text="On"/>:<T text="Off"/>}</Button>
      <details><summary><T text="Integrations"/></summary>{/Win/i.test(navigator.platform)&&<Button className="gbs-button" disabled={!loadedDecky()?.plugins.some(p=>p.name==="Launch Curtain")} onClick={()=>openDeckyPlugin("Launch Curtain",()=>Navigation.OpenQuickAccessMenu(999))}>Launch Curtain</Button>}<Button className="gbs-button" onClick={()=>openGameMusic()}>ThemeDeck Game Soundtracks</Button><Button className="gbs-button" onClick={()=>{Navigation.CloseSideMenus?.();Navigation.Navigate('/game-hub/trailers');}}>TrailerHero</Button></details><details><summary><T text="Media"/></summary><Button className="gbs-button" onClick={()=>{Navigation.CloseSideMenus?.();openMediaManager();}}><T text="Manage Apps"/></Button></details><details><summary>Store Appearance</summary>
      {([['storeAppearance','PS5-Style Steam Store'],['storeBackgrounds','Navy Background Gradients'],['storeGloss','Animated Store Gloss'],['storeReducedMotion','Reduced Store Motion'],['storeSubtle','Subtle Store Colors']] as const).map(([key,label])=><Button key={key} className="gbs-button" aria-pressed={s[key]} onClick={()=>setSettings({...s,[key]:!s[key]})}>{label}: {s[key]?<T text="On"/>:<T text="Off"/>}</Button>)}
      <p>Store music follows ThemeDeck's own settings. Steam controls trailer playback. Global reduced motion also applies.</p>
      <p role="status">{storeState.reason}</p>
      <Button className="gbs-button" onClick={()=>{setSettings({...s,storeAppearance:false});restoreOriginalWeb(Router.WindowStore?.GamepadUIMainWindowInstance);Navigation.NavigateToSteamWeb('https://store.steampowered.com/');Navigation.CloseSideMenus?.();}}>Open Original Steam Store</Button>
      </details>
      <Button className="gbs-button" aria-pressed={s.fullscreenWeb} onClick={()=>setSettings({...s,fullscreenWeb:!s.fullscreenWeb})}>Fullscreen Web Pages: {s.fullscreenWeb?<T text="Enabled"/>:<T text="Disabled"/>}</Button>
      <p>Hide the Steam browser's top toolbar on compatible Game Hub pages for a cleaner console-style interface.</p>
      <Button className="gbs-button" onClick={()=>{restoreOriginalWeb(Router.WindowStore?.GamepadUIMainWindowInstance);Navigation.CloseSideMenus?.();}}>Open in Original Steam Browser</Button>
      <Button className="gbs-button" onClick={()=>{try{owningCenter()?.native();}catch{setNavigationError(true);}}}>Open Original Steam Menu</Button>
      <details><summary>Control Center compatibility</summary><CenterCompatibility controls={controls} resolveStore={owningCenter}/></details>
      {s.controlCenter&&!center.connected&&<p>Guide replacement is unavailable on this Steam build. Use Open Control Center.</p>}
      {!registered&&<p role="status">Full panel navigation is unavailable on this Decky build.</p>}

      <Button className="gbs-button" onClick={()=>{setNavigationError(false);try{bridge.openNative();}catch{setNavigationError(true);}}}>Open native chat</Button>

      {navigationError&&<p role="alert">This window cannot open Control Center right now. Use Open original Steam menu if this game does not expose a supported GamepadUI overlay.</p>}

      <Button className="gbs-button" aria-pressed={s.enabled} onClick={()=>setSettings({...s,enabled:!s.enabled})}>{s.enabled?'Disable Game Base':'Enable Game Base'}</Button>

      <Button className="gbs-button" aria-pressed={s.friendsEntry} onClick={()=>setSettings({...s,friendsEntry:!s.friendsEntry})}>Friends &amp; Chat shortcut: {s.friendsEntry?<T text="On"/>:<T text="Off"/>}</Button>

      {s.enabled&&s.friendsEntry&&!entry?.connected&&<><p role="status">Social shortcut unavailable on this window. Use Open Game Base above.</p><Button className="gbs-button" onClick={()=>{connectEntry();setSettings({...settings});}}>Retry social shortcut</Button></>}

      <Button className="gbs-button" onClick={()=>setSettings({...defaults})}>Reset preferences</Button>

      <p className="gbs-note">{s.enabled?'Messages connect to Steam. Voice uses Steam’s controls.':'Game Base is disabled.'} If nothing opens, use Steam’s own social menu. {saveFailed?'Preferences are session-only.':''}</p></div></div>;

  }

  return {name:'Game Base Social',titleView:<span>Game Base Social</span>,content:<QuickAccess/>,icon:<span aria-hidden="true">â—‡</span>,onDismount(){stopActivities();stopInstallNotices();stopTrophies();stopCompanion();stopCurtain();stopVoiceNotices();stopGaming();stopNotices();stopAudio();stopUpdates();stopWelcome();for(const adapter of storeAdapters)adapter.dispose();storeAdapters.clear();stopWebOwner();for(const adapter of webAdapters)adapter.dispose();webAdapters.clear();window.removeEventListener("game-hub:open-music",closeForMusic);stopSoundtracks();for(const route of musicRoutes){try{routerHook.removeRoute(route);}catch{/* Loader already detached. */}}stopHome();for(const ctx of overlayContexts.values())ctx.dispose();overlayContexts.clear();profileReturn.dispose();notifications.dispose();center.dispose();if(globalRegistered)routerHook.removeGlobalComponent('GameBaseControlCenter');entry?.dispose();requestListeners.clear();if(registered)routerHook.removeRoute(ROUTE);listeners.clear();}};

});

