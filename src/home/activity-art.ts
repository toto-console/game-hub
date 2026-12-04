import catalog from './activity-hoyoverse-art.json';
import {heroUrls,landscapeUrls,portraitUrls} from '../library-art';
import {readLibrary, type LibraryApp, type LibraryHost} from '../library-data';

const publisherArt:Record<string,{hero:string;cover:string}>=catalog;
export function activityArt(host:LibraryHost,title:string,id?:number){
 const key=title.trim().toLowerCase();
 const official=publisherArt[key];
 let app:LibraryApp|undefined=id?host.appStore?.GetAppOverviewByAppID?.(id):undefined;
 if(!app && key)app=readLibrary(host).entries.find(entry=>entry.display_name.trim().toLowerCase()===key);
 const files=(name:string)=>id && id>0 && id<0x80000000?[`https://shared.steamstatic.com/store_item_assets/steam/apps/${id}/${name}`]:[];
 const wide=app?[...heroUrls(app),...landscapeUrls(app)]:[...files('library_hero.jpg'),...files('header.jpg')];
 const box=app?portraitUrls(app):files('library_600x900.jpg');
 return {hero:[...new Set([...wide,...(official?[official.hero]:[]),...box])],cover:[...new Set([...box,...(official?[official.cover]:[]),...wide])]};
}
