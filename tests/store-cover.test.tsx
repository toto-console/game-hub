import {cleanup,fireEvent,render} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {StoreCover} from '../src/home/StoreCover';

vi.mock('@decky/api',()=>({fetchNoCors:vi.fn()}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('displays catalog art before square discovery and recovers from broken image URLs',()=>{
 vi.stubGlobal('IntersectionObserver',class {observe(){} disconnect(){}});
 const tile=(id:number)=><StoreCover id={id} name={'Game '+id} capsule={'https://example.com/'+id+'.jpg'}/>;
 const view=render(tile(10));
 const image=()=>view.container.querySelector('img');
 expect(image()?.src).toBe('https://example.com/10.jpg');
 fireEvent.error(image()!);
 expect(image()?.src).toMatch(/steam\/apps\/10\/header.jpg$/);
 fireEvent.error(image()!);
 expect(view.container.textContent).toBe('Game 10');
 view.rerender(tile(20));
 expect(image()?.src).toBe('https://example.com/20.jpg');
});

it('uses a previously verified square on the first render before discovery runs',async()=>{
 vi.resetModules();
 const url='https://cdn2.steamgriddb.com/grid/example.png';
 localStorage.setItem('gamehub.store.squares.v1',JSON.stringify([[42,{url,expires:Date.now()+60000}]]));
 try{
  const {StoreCover:FreshCover}=await import('../src/home/StoreCover');
  const view=render(<FreshCover eager id={42} name="Game" capsule="https://example.com/header.jpg"/>);
  const image=view.container.querySelector('img')!;
  expect(image.src).toBe(url);
  expect(image.getAttribute('loading')).toBe('eager');
  fireEvent.error(image);
  expect(image.src).toBe('https://example.com/header.jpg');
 }finally{localStorage.removeItem('gamehub.store.squares.v1');}
});
