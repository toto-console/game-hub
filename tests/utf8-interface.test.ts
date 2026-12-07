import {expect,it} from 'vitest';
import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';

it('keeps first-party interface sources valid UTF-8 without misdecoded punctuation',()=>{
 const decoder=new TextDecoder('utf-8',{fatal:true});
 const errors:string[]=[];
 function scan(dir:string){
  for(const entry of readdirSync(dir,{withFileTypes:true})){
   const path=join(dir,entry.name);
   if(entry.isDirectory())scan(path);
   else if(/\.(tsx?|js|css|json|py)$/.test(path)){
    const source=decoder.decode(readFileSync(path));
    if(/\uFFFD|\u00c2[\u00a0-\u00bf]|\u00e2\u20ac[\u0153\u2122\u201c\u201d\u2018\u2019]|\u00c3\u0192/.test(source))errors.push(path);
   }
  }
 }
 for(const dir of ['src','store-theme','py_modules'])scan(dir);
 expect(errors).toEqual([]);
});
