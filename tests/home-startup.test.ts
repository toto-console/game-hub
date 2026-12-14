import {afterEach,expect,it,vi} from 'vitest';
const api=vi.hoisted(()=>({load:vi.fn(),addGlobalComponent:vi.fn(),removeGlobalComponent:vi.fn(),addRoute:vi.fn(),removeRoute:vi.fn(),addPatch:vi.fn((_path,patch)=>patch),removePatch:vi.fn()}));
vi.mock('@decky/api',()=>({callable:()=>api.load,routerHook:api}));
vi.mock('@decky/ui',()=>({Navigation:{},Router:{}}));
vi.mock('../src/home/upstream/Shell',()=>({Ps5Shell:()=>null}));
vi.mock('../src/home/upstream/components',()=>({Fallback:()=>null}));
import {startHomeModule} from '../src/home/module';
afterEach(()=>vi.useRealTimers());
it('installs the saved Home replacement after a failed first backend request without reloading the plugin',async()=>{
 vi.useFakeTimers();
 api.load.mockRejectedValueOnce(Error('backend not ready')).mockResolvedValue({active:true,dashboard:{enabled:true,ps5Home:true}});
 const stop=startHomeModule();
 await vi.advanceTimersByTimeAsync(0);expect(api.addPatch).toHaveBeenCalledTimes(3);
 await vi.advanceTimersByTimeAsync(500);
 expect(api.addPatch).toHaveBeenCalledWith('/library/home',expect.any(Function));
 expect(api.addPatch).toHaveBeenCalledWith('/library',expect.any(Function));
 const apply=api.addPatch.mock.calls.find(c=>c[0]==='/library')![1];
 // Registration happens while Home is current; that must not skip the Library definition.
 const library={path:'/library',location:{pathname:'/library/home'},children:'native library'};
 expect(apply(library).children).not.toBe('native library');
 expect(api.addPatch.mock.calls.map(c=>c[0])).toEqual(['/library/home','/library','/library/app/:appid']);

 stop();expect(api.removePatch).toHaveBeenCalledWith('/library/home',expect.any(Function));expect(api.removePatch).toHaveBeenCalledWith('/library',expect.any(Function));
 expect(vi.getTimerCount()).toBe(0);
});

it('handles Home after the splash and after Big Picture creates a new window',async()=>{
 vi.useFakeTimers();
 const {Router}=await import('@decky/ui');
 const makeWindow=()=>({BrowserWindow:{document},m_history:{location:{pathname:'/startup'},replace:vi.fn(),listen:vi.fn(()=>vi.fn())}});
 const first=makeWindow(),second=makeWindow();
 const store={GamepadUIMainWindowInstance:first};
 Object.assign(Router,{WindowStore:store});
 api.load.mockResolvedValue({active:true});
 const stop=startHomeModule();
 try{
  await vi.advanceTimersByTimeAsync(1100);
  expect(first.m_history.replace).not.toHaveBeenCalled();
  first.m_history.location.pathname='/library/home';
  await vi.advanceTimersByTimeAsync(1000);
  expect(first.m_history.replace).toHaveBeenCalledWith('/game-hub/home');
  store.GamepadUIMainWindowInstance=second;second.m_history.location.pathname='/library/home';
  await vi.advanceTimersByTimeAsync(1000);
  expect(second.m_history.replace).toHaveBeenCalledWith('/game-hub/home');
 }finally{stop();Reflect.deleteProperty(Router,'WindowStore');}
});

it('isolates a rejected route and only removes routes it successfully registered',()=>{
 vi.clearAllMocks();vi.useFakeTimers();
 api.addRoute.mockImplementationOnce(()=>{throw Error('missing route')});
 api.load.mockResolvedValue({active:false,dashboard:{}});
 const stop=startHomeModule();
 expect(api.addRoute).toHaveBeenCalledWith('/game-hub/home',expect.any(Function),expect.anything());
 stop();expect(api.removeRoute).not.toHaveBeenCalledWith(api.addRoute.mock.calls[0][0]);
});
