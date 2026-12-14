import {JSDOM} from 'jsdom';
import React from 'react';
import * as jsx from 'react/jsx-runtime';
import * as dom from 'react-dom';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const bundle=readFileSync(process.argv[2],'utf8');
for(const modern of [false,true]){
 const page=new JSDOM('<!DOCTYPE html><body></body>',{url:'https://steamloopback.host',runScripts:'outside-only',pretendToBeVisual:true});
 const {window:w}=page;
 const routes=new Set(),globals=new Set(),patches=new Set();
 const routerHook={addRoute:path=>routes.add(path),removeRoute:path=>routes.delete(path),
  addGlobalComponent:key=>globals.add(key),removeGlobalComponent:key=>globals.delete(key),
  addPatch:(path,fn)=>{patches.add(fn);return fn},removePatch:(path,fn)=>patches.delete(fn)};
 const api={_version:2,routerHook,callable:()=>()=>new Promise(()=>{}),addEventListener(){},removeEventListener(){},toaster:{toast(){}},fetchNoCors:()=>new Promise(()=>{})};
 const init={connect(version){assert.equal(version,2);return api}};
 const DFL={Router:{RunningApps:[],WindowStore:{SteamUIWindows:[]}},Navigation:{},classMap:[],findModuleByExport(){},findModuleExport(){},findModuleChild(){},replacePatch:()=>({unpatch(){}}),GamepadButton:{},NavEntryPositionPreferences:{}};
 if(modern)DFL.findModuleScopeByVar=()=>{throw Error('unready scope')};
 Object.assign(w,{SP_REACT:React,SP_JSX:jsx,SP_REACTDOM:dom,DFL,__DECKY_SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED_deckyLoaderAPIInit:init,TextDecoder,TextEncoder,AbortSignal,AbortController,structuredClone,fetch:()=>new Promise(()=>{})});
 Object.defineProperty(w.navigator,'platform',{value:process.argv[3]});
 try{
  const plugin=vm.runInContext("(()=>{"+bundle.replace(/export \{ index as default \};\s*$/,'return index;})()'),page.getInternalVMContext(),{timeout:5000,filename:'candidate.js'});
  for(let i=0;i<2;i++){
   const instance=plugin();
   assert.ok(globals.has('GameBaseControlCenter')&&routes.has('/game-hub/home')&&routes.has('/game-hub/store/:product?')&&patches.size===3);
   instance.onDismount();
   assert.equal(routes.size+globals.size+patches.size,0);
  }
  console.log(process.argv[3],modern?'unready scope':'legacy', 'two registration and disposal cycles passed');
 }finally{w.close()}
}