import {it,expect,vi} from 'vitest';
const router=vi.hoisted(()=>({RunningApps:[] as any[],SetRunningApp:vi.fn(),WindowStore:{GetOverlayInstances:vi.fn()}}));
vi.mock('@decky/ui',()=>({Router:router}));
import {activityGameId,rememberHomeGame,resumeRunningGame} from '../src/resume-running-game';
it('resumes the requested local session from Home or Store while the router list is empty',()=>{
 const raise=vi.fn(),hide=vi.fn(),navigate=vi.fn();
 router.WindowStore.GetOverlayInstances.mockReturnValue([{NavigateToRunningApp:navigate}]);
 Object.assign(window,{appStore:{GetAppOverviewByAppID:(id:number)=>({local_per_client_data:{display_status:id===42?4:1},GetGameID:()=>String(id)})},
 SteamClient:{Apps:{RaiseWindowForGame:raise},Overlay:{SetOverlayState:hide}}});
 expect(resumeRunningGame(document,42)).toBe(true);
 expect(router.SetRunningApp).toHaveBeenCalledWith(42);
 expect(navigate).toHaveBeenCalledOnce();
 expect(hide).toHaveBeenCalledWith('42',0);
 expect(raise).toHaveBeenCalledWith('42');
 expect(resumeRunningGame(document,43)).toBe(false);
 expect(raise).toHaveBeenCalledTimes(1);
});

it('resumes the remembered game from Home without an overlay instance',()=>{
 const raise=vi.fn();
 router.RunningApps=[{appid:12,gameid:'12'},{appid:34,gameid:'34'}];
 router.WindowStore.GetOverlayInstances.mockReturnValue([]);
 Object.assign(window,{appStore:undefined,SteamClient:{Apps:{RaiseWindowForGame:raise}}});
 rememberHomeGame(document,34);
 expect(activityGameId(document)).toBe(34);
 expect(resumeRunningGame(document,activityGameId(document))).toBe(true);
 expect(raise).toHaveBeenCalledWith('34');
 router.RunningApps=[{appid:12,gameid:'12'}];
 expect(activityGameId(document)).toBe(12);
});

it('still raises the game if optional overlay hooks throw',()=>{
 const raise=vi.fn();
 router.RunningApps=[{appid:42,gameid:'42'}];
 router.WindowStore.GetOverlayInstances.mockImplementationOnce(()=>{throw Error()});
 Object.assign(window,{SteamClient:{Apps:{RaiseWindowForGame:raise},Overlay:{SetOverlayState(){throw Error()}}}});
 expect(resumeRunningGame(document,42)).toBe(true);expect(raise).toHaveBeenCalledWith('42');
});
