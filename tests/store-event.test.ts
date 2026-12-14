import {describe,it,expect} from 'vitest';
import {destination,refs} from '../src/store-destination';

describe('Store destinations',()=>{
 it('preserves sale identity and strips tracking',()=>{
  for(const path of ['sale/BioShockFranchiseSale','publisher/example/sale/weekend','developer/test/sale/test','franchise/example/sale/event']){
   expect(destination('https://store.steampowered.com/'+path+'/?snr=1')).toEqual({id:0,path:path+'/',kind:'sale'});
  }
 });
 it('rejects foreign hosts and non-product IDs',()=>{
  for(const path of ['https://store.steampowered.com.example/app/5','javascript:alert(1)','app/NaN','sub/0'])expect(destination(path)).toBeUndefined();
 });
 it('keeps overlapping package, bundle and DLC ids distinct',()=>{
  expect(refs(['bundle','sub','dlc','game','unknown'].map(type=>({id:9,type})))).toEqual([{bundleid:9},{packageid:9},{appid:9}]);
  expect(destination('/bundle/1417/name/')?.kind).toBe('bundle');
 });
});
