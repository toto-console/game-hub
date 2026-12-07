import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,act,cleanup,waitFor} from '@testing-library/react';
const fixture=vi.hoisted(()=>({apps:Array.from({length:12},(_,i)=>({appid:i+1,display_name:`Game ${i+1}`,app_type:1,installed:true}))}));
vi.mock('@decky/api',()=>({callable:()=>vi.fn()}));
vi.mock('@decky/ui',async()=>{const React=await import('react');return {Navigation:{Navigate:vi.fn()},GamepadButton:{BUMPER_LEFT:4,BUMPER_RIGHT:5},Focusable:React.forwardRef(({children,focusClassName,noFocusRing,onActivate,onCancelButton,'flow-children':flow,...props}:any,ref:any)=><div {...props} ref={ref} tabIndex={0} onClick={onActivate}>{children}</div>)};});
vi.mock('../src/home/GameDetail',()=>({GameDetail:({back}:any)=><button onClick={back}>Back to Library</button>}));
vi.mock('../src/themedeck-adapter',()=>({useSoundtrackScope:vi.fn()}));
vi.mock('../src/downloads-live',()=>({useDownloadsSnapshot:()=>({rows:[{appid:4,status:'Downloading',section:'active',percent:32}]})}));
vi.mock('../src/game-action',()=>({gameAction:()=>({kind:'downloads'})}));
vi.mock('../src/library-live',()=>({useLibraryRevision:()=>0}));
vi.mock('../src/home/upstream/components',()=>({Art:()=>null,FOCUSED_CLASS:'ghd-focused',GameTile:({app,onActivate}:any)=><button className="ghd-tile" onClick={onActivate}>{app.display_name}</button>}));
vi.mock('../src/library-data',()=>({SHORTCUT:1073741824,lastPlayed:()=>0,isInstalled:(a:any)=>a.installed,readLibrary:()=>({ready:true,entries:fixture.apps,collections:[],favorites:[]})}));
import {LibraryTab} from '../src/home/upstream/Library';
const direction=(button:number)=>{let accepted=true;act(()=>{accepted=document.activeElement!.dispatchEvent(new CustomEvent('vgp_ondirection',{bubbles:true,cancelable:true,detail:{button,is_repeat:true}}));});return accepted;};
afterEach(()=>{cleanup();sessionStorage.clear();});
it('contains held Up at the tabs and all tab edges without losing focus to Steam',async()=>{
 const back=vi.fn(),escaped=vi.fn();render(<LibraryTab back={back}/>);const grid=document.querySelectorAll<HTMLElement>('.ghd-tile');await waitFor(()=>expect(document.activeElement).toBe(grid[0]));grid[11].focus();document.addEventListener('vgp_ondirection',escaped);
 for(let i=0;i<60;i++)expect(direction(9)).toBe(false);
 const tabs=document.querySelectorAll<HTMLElement>('.ghl-tabs .ghl-control');expect(document.activeElement).toBe(tabs[0]);
 for(let i=0;i<12;i++)direction(11);expect(document.activeElement).toBe(tabs[0]);direction(12);expect(document.activeElement).toBe(tabs[1]);for(let i=0;i<12;i++)direction(12);expect(document.activeElement).toBe(tabs[1]);
 expect(escaped).not.toHaveBeenCalled();expect(back).not.toHaveBeenCalled();direction(10);expect(document.activeElement?.closest('.ghl-grid')).toBeTruthy();document.removeEventListener('vgp_ondirection',escaped);
});
it('contains held arrows on Sort and keyboard Up at the header',async()=>{render(<LibraryTab back={vi.fn()}/>);await waitFor(()=>expect(document.activeElement?.classList.contains('ghd-tile')).toBe(true));const sort=document.querySelector<HTMLElement>('.ghl-sort')!;sort.focus();for(let i=0;i<20;i++)expect(direction(11)).toBe(false);expect(document.activeElement).toBe(sort);direction(9);const tab=document.activeElement;for(let i=0;i<20;i++){let accepted=true;act(()=>{accepted=tab!.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp',repeat:true,bubbles:true,cancelable:true}));});expect(accepted).toBe(false);}expect(document.activeElement).toBe(tab);});

 it('plays confirmation when opening a Library game',async()=>{const {setSelectionSound}=await import('../src/navigation');const sound=vi.fn();setSelectionSound(sound);try{render(<LibraryTab back={vi.fn()}/>);await waitFor(()=>expect(document.activeElement?.classList.contains('ghd-tile')).toBe(true));act(()=>document.querySelector<HTMLElement>('.ghd-tile')!.click());expect(sound).toHaveBeenCalledOnce();}finally{setSelectionSound(()=>{});}});

it('returns from a downloading game to its collection tile and scroll position',async()=>{
 const home=vi.fn();
 const view=render(<LibraryTab initialView="collection" back={home}/>);
 const progress=view.getByRole('progressbar',{name:'Downloading'});
 const tile=progress.closest('.ghl-cell')!.querySelector<HTMLElement>('.ghd-tile')!;
 const grid=tile.closest<HTMLElement>('.ghl-grid')!;
 await waitFor(()=>expect(document.activeElement?.closest('.ghl-grid')).toBe(grid));
 grid.scrollTop=180;
 act(()=>tile.click());
 act(()=>view.getByText('Back to Library').click());
 await waitFor(()=>expect(document.activeElement).toBe(tile));
 expect(grid.scrollTop).toBe(180);
 expect(home).not.toHaveBeenCalled();
});

it('keeps the Home tile focused during preview and enters the same collection grid',async()=>{
 const back=vi.fn();
 const view=render(<><button>Home library tile</button><LibraryTab initialView="home-collection" preview back={back}/></>);
 const tile=view.getByText('Home library tile');
 tile.focus();
 await act(()=>new Promise(resolve=>setTimeout(resolve,50)));
 expect(document.activeElement).toBe(tile);
 expect(sessionStorage.getItem('game-hub.library.view.v1')).toBeNull();
 const grid=view.container.querySelector('.ghl-grid');
 const cover=grid?.firstElementChild;
 expect(grid?.children.length).toBe(12);
 expect(grid?.querySelector('button,[tabindex]')).toBeNull();
 view.rerender(<><button>Home library tile</button><LibraryTab initialView="home-collection" back={back}/></>);
 await waitFor(()=>expect(document.activeElement?.closest('.ghl-grid')).toBe(grid));
 expect(grid?.firstElementChild).toBe(cover);
});


it('preserves the released collection position through the windowed preview',async()=>{
 const back=vi.fn();
 const library=(preview:boolean)=><LibraryTab initialView="home-collection" preview={preview} back={back}/>;
 const view=render(library(false));
 const grid=view.container.querySelector<HTMLElement>('.ghl-grid')!;
 const tiles=grid.querySelectorAll<HTMLElement>('.ghd-tile');
 await waitFor(()=>expect(document.activeElement).toBe(tiles[0]));
 act(()=>{tiles[9].focus();grid.scrollTop=320;grid.dispatchEvent(new Event('scroll'));});
 act(()=>tiles[9].dispatchEvent(new CustomEvent('vgp_oncancel',{bubbles:true,cancelable:true})));
 expect(back).toHaveBeenCalledOnce();
 view.rerender(library(true));
 expect(grid.scrollTop).toBe(320);
 view.rerender(library(false));
 await waitFor(()=>expect(document.activeElement).toBe(grid.querySelectorAll('.ghd-tile')[9]));
 expect(grid.scrollTop).toBe(320);
});

it('renders the last row after scrolling beyond the initial controller targets',async()=>{
 const apps=fixture.apps;
 fixture.apps=Array.from({length:117},(_,i)=>({appid:i+1,display_name:'Game '+i,app_type:1,installed:true}));
 try{
  const ui=render(<LibraryTab back={vi.fn()}/>);
  const grid=ui.container.querySelector<HTMLElement>('.ghl-grid')!;
  await waitFor(()=>expect(grid.querySelector('.ghd-tile')).toBeTruthy());
  vi.spyOn(HTMLElement.prototype,'offsetTop','get').mockImplementation(function(this:HTMLElement){return this===grid.children[5]?100:0;});
  Object.defineProperty(grid,'clientHeight',{value:300});
  act(()=>{grid.scrollTop=2100;grid.dispatchEvent(new Event('scroll'));});
  expect(grid.lastElementChild?.querySelector('.ghd-tile')).toBeTruthy();
  expect(grid.firstElementChild?.querySelector('.ghd-tile')).toBeNull();
  act(()=>{grid.scrollTop=0;grid.dispatchEvent(new Event('scroll'));});
  expect(grid.firstElementChild?.querySelector('.ghd-tile')).toBeTruthy();
 }finally{fixture.apps=apps;vi.restoreAllMocks();}
});
