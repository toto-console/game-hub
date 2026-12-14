import {it,expect} from 'vitest';
import {advanceMotion} from '../src/home/scroll-engine';
import {consoleMotion} from '../src/home/console-motion';

const rate=consoleMotion.scrollRate.x*1.35;
it('keeps the same trajectory at different refresh rates',()=>{
 for(const hz of [30,60,90,120,144]){
  let x={position:0,velocity:0};
  for(let i=0;i<hz/2;i++)x=advanceMotion(x.position,x.velocity,1,rate,1/hz);
  expect(x.position).toBeCloseTo(advanceMotion(0,0,1,rate,.5).position,8);
  expect(x.position).toBeGreaterThan(.999);
 }
});
it('carries velocity through a reversal and settles without escaping the card bounds',()=>{
 let x=advanceMotion(0,0,1,rate,.06);
 expect(advanceMotion(x.position,x.velocity,0,rate,.001).position).toBeGreaterThan(x.position);
 for(let i=0;i<160;i++){
  x=advanceMotion(x.position,x.velocity,i<120?Math.floor(i/4)%2:0,rate,1/60);
  expect(x.position).toBeGreaterThanOrEqual(0);
  expect(x.position).toBeLessThanOrEqual(1);
 }
 expect(x.position).toBeCloseTo(0,4);
});