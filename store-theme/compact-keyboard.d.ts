export function compactKeyboard():{
 shortcuts:Record<number,string>;
 labels:Record<string,string>;
 layout:(symbol:boolean,shift:boolean,caps:boolean)=>string[][];
 editText:(el:HTMLInputElement|HTMLTextAreaElement,value:string,key:string,limit:number,paste?:string)=>true|undefined;
 style:string;
};
