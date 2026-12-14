import {useState} from 'react';
import {render,fireEvent,cleanup} from '@testing-library/react';
import {afterEach,it,expect,vi} from 'vitest';
import {defaults} from '../src/home/store-playback';
import {StoreMedia,Thumbnail} from '../src/home/StoreMedia';

vi.mock('../src/home/StoreAction',()=>({StoreAction:({onActivate,children,className,onMouseMove}:any)=><button onMouseMove={onMouseMove} className={className} onClick={onActivate}>{children}</button>}));
vi.mock('../src/navigation',()=>({focusNavigation:(el:HTMLElement)=>el.focus(),focusControl:(el:HTMLElement)=>el.focus()}));
afterEach(cleanup);
it('keeps Next and Previous focused across image changes and wraparound',()=>{
 const items=['First','Second','Third'].map(name=>({name,url:'https://example.com/'+name,thumb:'',video:false}));
 function Gallery(){const [index,select]=useState(0);return <div><div className="cs-scroll"/><StoreMedia prefs={defaults} performance={false} save={()=>{}} items={items} index={index} select={select} close={()=>{}}/></div>;}
 const view=render(<Gallery/>);
 for(const [button,title] of [['Next','Second'],['Next','Third'],['Next','First'],['Previous','Third']]){
  const control=view.getByText(button);control.focus();fireEvent.click(control);
  expect(view.getByRole('dialog').getAttribute('aria-label')).toBe(title);
  expect(document.activeElement).toBe(control);
 }
});

it('does not scroll into Media when a new game appears under the mouse',()=>{
 const open=vi.fn();
 const view=render(<div className="cs-scroll"><button>Buy</button><Thumbnail item={{name:'Film',url:'https://example.org/movie',thumb:'',video:true}} index={0} open={open}/></div>);
 const buy=view.getByText('Buy'),tile=view.getByText('Film');
 const bounds=(top:number,bottom:number)=>({top,bottom} as DOMRect);
 tile.parentElement!.getBoundingClientRect=()=>bounds(100,760);
 tile.getBoundingClientRect=()=>bounds(725,860);
 buy.focus();
 const move=(x:number)=>fireEvent.mouseMove(tile,{clientX:x,clientY:740});
 move(200);move(200);move(202);
 expect(document.activeElement).toBe(buy);
 fireEvent.click(tile);expect(open).toHaveBeenCalledOnce();
 tile.getBoundingClientRect=()=>bounds(600,750);
 move(202);expect(document.activeElement).toBe(buy);
 move(209);expect(document.activeElement).toBe(tile);
});
