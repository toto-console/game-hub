import React from 'react';
import {act,cleanup,fireEvent,render} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {GallerySlides} from '../src/home/GallerySlides';
afterEach(()=>{cleanup();vi.useRealTimers()});
it.each([15000,18000])('waits for the next capture, wraps both ways, and rotates after %i ms without bumper prompts',async(intervalMs)=>{
 vi.useFakeTimers();
 const advance={current:null as ((direction:number)=>void)|null};
 const {container}=render(<GallerySlides sources={['a','b','c']} advance={advance} intervalMs={intervalMs} rotate/>);
 const current=()=>container.querySelector('[aria-hidden=false] img')?.getAttribute('src');
 const ready=async(url:string)=>{
  const img=container.querySelector<HTMLImageElement>('img[src="'+url+'"]')!;
  img.decode=async()=>{};
  await act(async()=>{fireEvent.load(img)});
 };
 expect(current()).toBe('a');
 act(()=>advance.current?.(-1));expect(current()).toBe('a');
 await ready('c');expect(current()).toBe('c');
 await ready('a');act(()=>advance.current?.(1));expect(current()).toBe('a');
 await ready('b');act(()=>vi.advanceTimersByTime(intervalMs-1));expect(current()).toBe('a');
 act(()=>vi.advanceTimersByTime(1));expect(current()).toBe('b');
 expect(container.textContent).not.toMatch(/LB|RB|L1|R1/);
});
