import {boundedJSON} from '../store-content';
import {catalogItems,region} from './store-account';

export const pageSize=25;
async function searchResults(criteria:Record<string,string>,start:number){
 const locale=region();
 const params=new URLSearchParams({...criteria,infinite:'1',cc:locale.COUNTRY,l:locale.LANGUAGE,count:String(pageSize),start:String(start)});
 const page=await boundedJSON('https://store.steampowered.com/search/results/?'+params);
 if(!page.success||typeof page.results_html!=='string')throw Error('Steam search is unavailable');
 const doc=new DOMParser().parseFromString(page.results_html,'text/html');
 const links=Array.from(doc.querySelectorAll('a.search_result_row'));
 const more=links.length>0&&start+pageSize<Number(page.total_count);
 return {links,more};
}
export async function salePage(start:number){
 const {links,more}=await searchResults({specials:'1',category1:'998'},start);
 const games=links.flatMap(link=>{
  const id=Number(link.getAttribute('data-ds-appid'));
  const name=link.querySelector('.title')?.textContent?.trim();
  const percent=Number(link.querySelector('[data-discount]')?.getAttribute('data-discount')??link.querySelector('.discount_pct')?.textContent?.match(/(\d+)%/)?.[1]);
  if(link.hasAttribute('data-ds-packageid')||link.hasAttribute('data-ds-bundleid'))return [];
  return Number.isSafeInteger(id)&&id>0&&name&&percent>0&&percent<=100?[{id,name,discount_percent:percent,image:link.querySelector('.search_capsule img')?.getAttribute('src')??undefined}]:[];
 });
 return {games,more};
}
export async function searchPage(criteria:Record<string,string>,start:number){
 const {links,more}=await searchResults(criteria,start);
 const ids=links.map(a=>Number(a.getAttribute('data-ds-appid'))).filter(id=>Number.isSafeInteger(id)&&id>0);
 const products=(await catalogItems(ids.map(appid=>({appid})))).filter(p=>p.visible&&p.success===1);
 return {products,more};
}

export async function browseSearch(criteria:Record<string,string>,start:number){
 const {links,more}=await searchResults(criteria,start);
 const entries=links.flatMap((link):import('./browse-data').BrowseEntry[]=>{
  const match=(link.getAttribute('href')||'').match(/\/(app|bundle|sub)\/(\d+)/);
  const label=link.querySelector('.title')?.textContent?.trim();
  if(!match||!label)return [];
  const price=link.querySelector('.discount_final_price,.search_price')?.textContent?.trim();
  const discount=link.querySelector('.discount_pct')?.textContent?.trim();
  const id=Number(match[2]);
  const action=match[1]==='app'?{appid:id}:{view:{label,offer:{id,bundle:match[1]==='bundle'}}};
  return [{...action,label,detail:[discount,price].filter(Boolean).join(' · '),image:link.querySelector<HTMLImageElement>('.search_capsule img')?.src}];
 });
 return {entries,more};
}
