import {it,expect,vi} from 'vitest';
vi.mock('@decky/ui',()=>({Router:{}}));
import {activityGlyph,resolveActivityPad} from '../src/ActivityGlyph';

it('uses the connected controller for the activity prompts',()=>{
 for(const [type,resume,menu] of [
  [45,'ps_button_square','ps5_button_options'],[34,'ps_button_square','ps4_button_options'],
  [32,'shared_button_x','xbox_button_start'],[4,'shared_button_x','sd_button_menu'],
  [38,'shared_button_y','switchpro_button_plus']
 ] as const){
  expect(activityGlyph({eControllerType:type},'resume').asset).toBe(resume);
  expect(activityGlyph({eControllerType:type},'menu').asset).toBe(menu);
 }
 expect(activityGlyph({eControllerType:38,bUseReversedLayout:true},'resume').label).toBe('X');
 expect(activityGlyph({eControllerType:45,bUseUniversalFaceButtonGlyphs:true},'resume').asset).toBe('');
});

it('switches from stale Steam input to the controller used and retains it after release',()=>{
 const fake=(id:string,index:number,pressed:boolean)=>({id,index,connected:true,buttons:[{pressed}],axes:[]} as unknown as Gamepad);
 const xbox={eControllerType:32},ps={eControllerType:45};
 expect(resolveActivityPad(xbox,ps,[]).pad).toEqual(xbox);
 const active=resolveActivityPad(ps,ps,[fake('Xbox One',1,true)]);
 expect(activityGlyph(active.pad,'resume').label).toBe('X');
 expect(activityGlyph(resolveActivityPad(ps,ps,[fake('Xbox One',1,false)],active.index).pad,'resume').label).toBe('X');
 expect(activityGlyph(resolveActivityPad(xbox,xbox,[fake('Nintendo Switch Pro',2,true)]).pad,'resume').label).toBe('Y');
 expect(activityGlyph(resolveActivityPad(xbox,xbox,[fake('DualSense',0,true)]).pad,'resume').label).toBe('□');
});
