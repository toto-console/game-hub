import {it,expect,vi} from 'vitest';
vi.mock('../src/store-content',()=>({storeArtwork:vi.fn()}));
import {heroScore} from '../src/home/StoreHero';

const score=(width:number,height:number,w=2560,h=1440)=>heroScore({width,height},{width:w,height:h});
it('rejects tiles, headers, tiny images and narrow strips',()=>{
 for(const [w,h] of [[1024,1024],[2048,2048],[920,430],[600,900],[3000,460],[1152,648]])expect(score(w,h)).toBe(0);
});
it('uses effective pixels after cover cropping across display densities',()=>{
 for(const [w,h] of [[1280,800],[1920,1080],[2560,1440],[3840,2160]]){
  expect(score(1438,810,w,h)).toBeGreaterThan(score(1920,620,w,h));
  expect(score(3840,1240,w,h)).toBeGreaterThan(score(1438,810,w,h));
 }
});
it('prefers wide art for ultrawide screens and uncropped art at equal detail',()=>{
 expect(score(1920,620,3440,1440)).toBeGreaterThan(score(1438,810,3440,1440));
 expect(score(2560,1440)).toBeGreaterThan(score(3840,1440));
});
