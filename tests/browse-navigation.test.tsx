import React from 'react';
import {afterEach,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
vi.mock('../src/home/StoreAction',()=>({StoreAction:({children,onActivate,focusClassName,noFocusRing,...props}:any)=><button {...props} onClick={onActivate}>{children}</button>}));
vi.mock('../src/home/StoreCover',()=>({StoreCover:()=>null}));
vi.mock('../src/home/browse-data',()=>({browsePage:vi.fn(async(view:any,page:number)=>{
 if(view.ids)return {entries:[{appid:42,label:'Game'}]};
 return {more:page===0,entries:[{label:'Creator '+page,view:{label:'Games',ids:[42]}}]};
})}));
import {BrowseCatalog} from '../src/home/BrowseCatalog';
afterEach(cleanup);
it('keeps the current page, scroll and controller selection through a nested shelf and game',async()=>{
 const back={current:null as null|(()=>boolean)},open=vi.fn();
 const component=(active:boolean)=><div className="cs-scroll"><BrowseCatalog name="Steam Curators" active={active} backHandler={back} leave={vi.fn()} open={open} web={vi.fn()} buy={vi.fn()}/></div>;
 const view=render(component(true));
 fireEvent.click(await screen.findByLabelText('Next page'));
 const creator=await screen.findByLabelText('Creator 1');
 const pane=view.container.firstChild as HTMLElement;pane.scrollTop=75;
 fireEvent.click(creator);const game=await screen.findByLabelText('Game');fireEvent.click(game);
 expect(open).toHaveBeenCalledWith(42);
 view.rerender(component(false));view.rerender(component(true));
 await waitFor(()=>expect(document.activeElement).toBe(game));
 act(()=>{expect(back.current?.()).toBe(true)});
 const restored=await screen.findByLabelText('Creator 1');
 await waitFor(()=>expect(document.activeElement).toBe(restored));
 expect(pane.scrollTop).toBe(75);expect(back.current?.()).toBe(false);
});
