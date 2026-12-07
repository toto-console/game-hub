import {beforeEach,expect,it,vi} from 'vitest';
const api=vi.hoisted(()=>({GetItems:vi.fn(),GetStoreCategories:vi.fn(),AddItemsToCart:vi.fn(),GetCart:vi.fn(),GetUserGameInterestState:vi.fn()}));
vi.mock('@decky/ui',()=>({findModuleExport:(match:(v:unknown)=>boolean)=>[api,{COUNTRY:'US',LANGUAGE:'english',STORE_BASE_URL:'https://store.steampowered.com/'}].find(match)}));
import {giftable,ownedProduct,prepareGift} from '../src/home/store-account';
const result=(data:any)=>({GetEResult:()=>1,Body:()=>({toObject:()=>data})});
const offer={packageid:101,user_can_purchase_as_gift:true,final_price_in_cents:499,formatted_final_price:'$4.99'},me='76561198000000011',friend={id:'76561198000000012',name:'Friend'};
beforeEach(()=>{Object.assign(window,{App:{m_CurrentUser:{strSteamID:me}},searchstore:{m_cm:{GetServiceTransport:()=>({})}}});api.GetItems.mockResolvedValue(result({store_items:[{purchase_options:[offer]}]}));});
it('requires a paid giftable offer and permanent ownership',async()=>{
 expect(giftable({...offer,user_can_purchase_as_gift:false})).toBe(false);
 expect(giftable({...offer,final_price_in_cents:0})).toBe(false);
 api.GetUserGameInterestState.mockResolvedValueOnce(result({owned:true,temporarily_owned:true})).mockResolvedValueOnce(result({owned:true}));
 expect(await ownedProduct(7)).toBe(false);expect(await ownedProduct(7)).toBe(true);
});
it('stops before adding when a price or account changed',async()=>{
 await expect(prepareGift(7,{...offer,formatted_final_price:'$3'},friend,'',me)).rejects.toThrow(/changed/);
 await expect(prepareGift(7,offer,friend,'','other')).rejects.toThrow(/account/);expect(api.AddItemsToCart).not.toHaveBeenCalled();
});
it('only proceeds with a confirmed gift cart line for the chosen package and friend',async()=>{
 const accountid=Number(BigInt(friend.id)&BigInt('4294967295'));
 api.AddItemsToCart.mockResolvedValueOnce(result({cart:{line_items:[]}})).mockResolvedValueOnce(result({line_item_ids:['5'],cart:{line_items:[{line_item_id:'5',is_valid:true,packageid:101,flags:{is_gift:true},gift_info:{accountid_giftee:accountid}}]}}));
 await expect(prepareGift(7,offer,friend,'Happy birthday!',me)).rejects.toThrow(/cart/);
 await prepareGift(7,offer,friend,'Happy birthday!',me);
 expect(api.AddItemsToCart.mock.lastCall?.[1].items[0]).toMatchObject({flags:{is_gift:true},gift_info:{accountid_giftee:accountid,gift_message:{message:'Happy birthday!'}}});
});
