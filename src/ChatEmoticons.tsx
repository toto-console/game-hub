export function ChatEmoticons({text}:{text:string}){
 const pattern=/\[emoticon\]([a-zA-Z0-9_-]{1,128})\[\/emoticon\]/gi;
 const parts=[];let start=0;
 for(const match of text.matchAll(pattern)){
   const index=match.index!,name=match[1];
   parts.push(text.slice(start,index),<img key={index} alt={':'+name+':'} title={':'+name+':'} draggable={false}
     style={{height:'1.3em',width:'1.3em',objectFit:'contain',verticalAlign:'middle'}}
     src={'https://steamcommunity-a.akamaihd.net/economy/emoticon/'+encodeURIComponent(name)}/>);
   start=index+match[0].length;
 }
 return <>{parts}{text.slice(start)}</>;
}
