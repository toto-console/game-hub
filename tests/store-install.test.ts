import {beforeEach,it,expect,vi} from 'vitest';
vi.mock('@decky/ui',()=>({findModuleExport:()=>undefined}));
vi.mock('../src/home/store-account',()=>({ownedProduct:vi.fn(),requestFreeLicense:vi.fn()}));
import {ownedProduct,requestFreeLicense} from '../src/home/store-account';
import {installFreeGame} from '../src/home/store-install';
import {storeText} from '../src/home/store-text';

const wizard=vi.fn(),drive={nFolderIndex:1,bIsMounted:true};
beforeEach(()=>{vi.clearAllMocks();Object.assign(window,{SteamClient:{Installs:{OpenInstallWizard:wizard}},installFolderStore:{MountedInstallFolders:[drive]}});vi.mocked(ownedProduct).mockResolvedValue(false)});
it('acquires before asking Steam to install and never launches',async()=>{
 await installFreeGame(42,1,()=>true,()=>{});
 expect(requestFreeLicense).toHaveBeenCalledWith(42);
 expect(wizard).toHaveBeenCalledWith([42],'0');
});
it('preserves the Steam error and stops before installation',async()=>{
 vi.mocked(requestFreeLicense).mockRejectedValueOnce(Error('Region unavailable'));
 await expect(installFreeGame(42,1,()=>true,()=>{})).rejects.toThrow('Region unavailable');
 expect(wizard).not.toHaveBeenCalled();
});
it('stops if the player changes account during license acquisition',async()=>{
 let current=true;vi.mocked(requestFreeLicense).mockImplementationOnce(async()=>{current=false});
 await installFreeGame(42,1,()=>current,()=>{});
 expect(wizard).not.toHaveBeenCalled();
});
it('rejects an unmounted drive and skips acquisition for confirmed owners',async()=>{
 vi.mocked(ownedProduct).mockResolvedValueOnce(true);
 await expect(installFreeGame(42,9,()=>true,()=>{})).rejects.toThrow('no longer mounted');
 expect(requestFreeLicense).not.toHaveBeenCalled();expect(wizard).not.toHaveBeenCalled();
});
it('decodes Steam entities as text and preserves international characters',()=>{
 expect(storeText('薬 &quot;Proxies&quot; &amp; &#9733;')).toBe('薬 "Proxies" & ★');
 expect(storeText('&lt;img src=x&gt;')).toBe('<img src=x>');
});
