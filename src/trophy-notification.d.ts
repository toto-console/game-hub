type TrophyNotice = {appid:number;achievement_id:string;title?:string;body?:string};
export function createTrophyVerifier(
 read:(appid:string)=>Promise<unknown>,
 now?:()=>number,
 wait?:(ms:number)=>Promise<void>
):(notice:TrophyNotice)=>Promise<boolean>;
