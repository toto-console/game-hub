import {expect,it,vi} from 'vitest';
vi.mock('@decky/ui',()=>({findModuleExport:()=>undefined}));
import {publicDetailsURL} from '../src/home/store-account';
it('opens public product details without optional Decky module discovery',()=>{
 vi.stubGlobal('DFL',{});
 try{expect(publicDetailsURL(620)).toBe('https://store.steampowered.com/api/appdetails?appids=620');}
 finally{vi.unstubAllGlobals();}
});
