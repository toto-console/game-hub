export function storeText(value:string):string{
 if(!value||!/&(?:#\d+|#x[\da-f]+|[a-z][\w]+);/i.test(value))return value;
 const decoder=document.createElement('textarea');
 decoder.innerHTML=value.replace(/</g,'&lt;').replace(/>/g,'&gt;');
 return decoder.value;
}
