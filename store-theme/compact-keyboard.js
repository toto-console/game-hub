// Shared by React chat and the same-origin Steam profile editor.
export function compactKeyboard(){
// Steam GamepadButton values: SECONDARY, OPTIONS and LSTICK_CLICK.
const shortcuts={3:'Delete',4:'Space',15:'CapsLock'};
const letters=['1234567890','qwertyuiop','asdfghjkl','zxcvbnm'];
const symbols=['1234567890','!@#$%&*()?',"+-=/:;'\"_", '[]{}<>~'];
const labels={Shift:'⇧',Delete:'⌫',Left:'◀',Right:'▶',Symbols:'#+=',Letters:'ABC'};


 function layout(symbol,shift,caps){
 const rows=(symbol?symbols:letters).map(row=>Array.from((shift!==caps)&&!symbol?row.toUpperCase():row));
 rows[2].push('Delete');rows[3].unshift('Shift');rows[3].push(',','.');
 rows.push([symbol?'Letters':'Symbols','Left','Space','Right','Done']);
  return rows;
 }
 function editText(el,value,key,limit,paste){
  let a=el.selectionStart??value.length,b=el.selectionEnd??a;
  if(key==='Left'||key==='Right'){
   const split=key==='Left'?Array.from(value.slice(0,a)).pop():Array.from(value.slice(b))[0];
   const pos=key==='Left'?(a!==b?a:a-(split?.length??0)):(a!==b?b:b+(split?.length??0));
   el.setSelectionRange(pos,pos);return;
  }
  if(key==='Delete'&&a===b)a-=Array.from(value.slice(0,a)).pop()?.length??0;
  const insert=paste??(key==='Delete'?'':key==='Space'?' ':key);
  if(value.length-(b-a)+insert.length>limit)return;
  // Update the actual field and its selection together before the controlled render.
  el.setRangeText(insert,a,b,'end');return true;
 }
 const style=`
.gh-chat-keys{position:fixed;z-index:2147482000;box-sizing:border-box;width:min(47vw,610px);max-width:96vw;padding:.55em;background:linear-gradient(150deg,#323b48,#202832 75%);border:1px solid #768295;border-radius:4px;box-shadow:0 5px 18px #0007;color:white;font:500 clamp(12px,1.35vw,24px)/1.1 sans-serif}
.gh-key-row{display:flex;gap:3px;margin:3px 0}
.gh-key-row button{flex:1;min-width:0;height:clamp(23px,4.3vh,50px);padding:0;border:1px solid #65707e;border-radius:2px;background:#404955;color:#fff;font:inherit;cursor:pointer}
.gh-key-row button[data-wide]{flex:4}.gh-key-row button[data-selected],.gh-key-row button:hover{background:#ebeff5;color:#17202b;box-shadow:0 0 0 1px white}
@media(max-width:700px){.gh-chat-keys{width:min(92vw,430px)}}
`;
 return {shortcuts,labels,layout,editText,style};
}
