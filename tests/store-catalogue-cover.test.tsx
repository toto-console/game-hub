import {cleanup,render,waitFor} from '@testing-library/react';
import {afterEach,it,expect,vi} from 'vitest';
import {CatalogueCover} from '../src/home/CatalogueCover';
vi.mock('../src/home/StoreCover',()=>({customCovers:()=>[],savedSquare:()=>undefined,gridSquare:async()=>undefined}));
afterEach(()=>{cleanup();vi.unstubAllGlobals()});
function fake(){
 vi.stubGlobal('Image',class {
  src='';
  get naturalWidth(){return this.src.includes('wide')?920:this.src.includes('square')?1024:748}
  get naturalHeight(){return this.src.includes('wide')?430:this.src.includes('square')?1024:896}
  async decode(){
   if(this.src.includes('fail'))throw Error();
   if(this.src.includes('slow'))await new Promise(r=>setTimeout(r,80));
  }
 });
}
function card(id:number,url:string,ready=true){
 return <CatalogueCover key={id} app={id} identity={'square:0:'+id} assets={undefined} name="Example" ready={ready} capsule={'https://example.com/'+url}/>;
}
it('locks a decoded square across metadata changes and remounts',async()=>{
 fake();
 const view=render(card(30,'square'));
 const img=()=>view.container.querySelector('.cs-capsule');
 await waitFor(()=>expect(img()?.getAttribute('src')).toContain('square'));
 view.rerender(card(30,'wide'));
 expect(img()?.getAttribute('src')).toContain('square');
 view.rerender(card(31,'wide'));
 await waitFor(()=>expect(view.container.querySelector('.cs-extension')).toBeTruthy());
 view.rerender(card(30,'wide'));
 expect(img()?.getAttribute('src')).toContain('square');
});
it('waits for metadata and ignores late results from an old product',async()=>{
 fake();
 const view=render(card(40,'wide',false));
 expect(view.container.querySelector('img')).toBeNull();
 view.rerender(card(40,'slow'));
 view.rerender(card(41,'portrait'));
 await new Promise(r=>setTimeout(r,130));
 expect(view.container.querySelector('img')?.src).toContain('portrait');
});
it('uses a title fallback if both the cover and header fail',async()=>{
 fake();
 const view=render(<CatalogueCover identity="bundle:3" app={0} name="Example" ready assets={undefined} capsule="https://example.com/fail"/>);
 await waitFor(()=>expect(view.container.textContent).toBe('Example'));
 expect(view.container.querySelector('img')).toBeNull();
});
