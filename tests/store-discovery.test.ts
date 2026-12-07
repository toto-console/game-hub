import {expect,it,vi} from 'vitest';
vi.mock('@decky/ui',()=>({Navigation:{},Focusable:()=>null}));
vi.mock('../src/fullscreen-web',()=>({openGameHubWeb:vi.fn()}));
vi.mock('../src/home/store-account',()=>({}));
vi.mock('../src/home/StoreCover',()=>({StoreCover:()=>null}));
vi.mock('../src/home/store-search',()=>({pageSize:25,browseSearch:vi.fn()}));
import {categories,categoryShelves} from '../src/home/StoreDiscovery';
it('builds distinct Steam queries for the catalog categories',()=>{
 expect(Object.keys(categories)).toHaveLength(33);
 for(const [label,criteria] of Object.entries(categories)){
  if(['Recommended for You','Popular with Friends'].includes(label))continue;
  const shelves=categoryShelves(label);expect(shelves.length).toBeGreaterThan(2);
  expect(shelves[0].q?.category1).toBe('998');
  if(Object.keys(criteria).length)expect(shelves[0].q).toMatchObject(criteria);
 }
});
it('discovers JRPG and anime independently and uses intersections for anime subgenres',()=>{
 const shelves=categoryShelves('Anime / Japanese Games');
 expect(shelves.find(s=>s.label==='Japanese RPGs')?.q?.tags).toBe('4434');
 expect(shelves.find(s=>s.label==='Anime fighting games')?.q?.tags).toBe('4085,1743');
 expect(shelves.find(s=>s.label==='Anime games on sale')?.q?.specials).toBe('1');
});
