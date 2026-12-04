import {useState} from 'react';
import {render,fireEvent,cleanup} from '@testing-library/react';
import {afterEach,it,expect,vi} from 'vitest';
import {MediaViewer} from '../src/home/StoreMedia';

vi.mock('../src/home/StoreAction',()=>({StoreAction:({onActivate,children,className}:any)=><button className={className} onClick={onActivate}>{children}</button>}));
vi.mock('../src/navigation',()=>({focusNavigation:(el:HTMLElement)=>el.focus()}));
afterEach(cleanup);
it('keeps Next and Previous focused across image changes and wraparound',()=>{
 const items=['First','Second','Third'].map(name=>({name,url:'https://example.com/'+name,thumb:'',video:false}));
 function Gallery(){const [index,select]=useState(0);return <MediaViewer items={items} index={index} select={select} close={()=>{}}/>;}
 const view=render(<Gallery/>);
 for(const [button,title] of [['Next','Second'],['Next','Third'],['Next','First'],['Previous','Third']]){
  const control=view.getByText(button);control.focus();fireEvent.click(control);
  expect(view.getByRole('dialog').getAttribute('aria-label')).toBe(title);
  expect(document.activeElement).toBe(control);
 }
});
