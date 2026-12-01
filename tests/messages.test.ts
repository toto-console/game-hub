import {describe,it,expect,vi} from 'vitest';
import {createMessagesBridge} from '../src/messages';
function fixture(){
 const player={accountid:12,is_ready:true,is_friend:true,is_blocked:false,persona:{m_strPlayerName:'Test friend'}};
 const queue:{id:string;message:string;eError?:number}[]=[];
 const messages=[{unAccountID:12,rtTimestamp:100,unOrdinal:1,strMessage:'<script>not markup</script>',eDeleteState:0,eErrorSending:0,UniqueKey:()=> '100_1',BHasServerAcknowledged:()=>true,BIsServerMessage:()=>false}];
 const chat={accountid_partner:12,chat_partner:player,name:'Test friend',unique_id:'friend12',unread_message_count:2,time_last_message:100,chat_messages:messages,is_blocked_friend:false,m_bReceivedChatLogs:true,m_nLoadingHistoryInProgressCount:0,m_MessageSendQueue:{queued_messages:queue},LoadChatLogs:vi.fn(async()=>{}),InternalLoadChatLogs:vi.fn(async()=>{}),LoadMoreHistory:vi.fn(async()=>{}),IsMoreHistoryAvailable:()=>true,SendChatMessage:vi.fn(async(text:string)=>{queue.push({id:'q',message:text});await Promise.resolve();queue.splice(0);}),GetMember:()=>player};
 const group={name:'Test group',textRoomList:[{...chat,unique_id:'cr3'}],GetGroupID:()=> '9',BIsCurrentUserAMember:()=>true,BCanChat:()=>true};
 const app={FriendStore:{self:{accountid:1},GetFriendIfCached:()=>player},ChatStore:{CMInterface:{logged_on:true},FriendChatStore:{GetAllChats:()=>[chat]},currentChatRoomGroups:[group],GetFriendChat:()=>chat,IncRefActiveChatRoomGroup:vi.fn(),DecRefActiveChatRoomGroup:vi.fn()}};
 const host={g_FriendsUIApp:app};const bridge=createMessagesBridge(host);
 return {bridge,chat,app,group,queue,host};
}
describe('Steam message adapter',()=>{
 it('lists actual direct/group chats and unread counts without loading or sending',()=>{const f=fixture();const i=f.bridge.inbox();expect(i.conversations.map(c=>c.id)).toEqual(['friend:12','group:9:cr3']);expect(i.conversations[0].unread).toBe(2);expect(f.chat.LoadChatLogs).not.toHaveBeenCalled();expect(f.chat.SendChatMessage).not.toHaveBeenCalled();});
 it('loads history only in an opened conversation and exposes incoming changes',async()=>{const f=fixture(),s=f.bridge.open('friend:12','1');await s.load();expect(f.chat.LoadChatLogs).toHaveBeenCalledOnce();expect(s.read().messages[0].text).toContain('<script>');f.chat.chat_messages.push({...f.chat.chat_messages[0],UniqueKey:()=> 'new',strMessage:'Incoming'});expect(s.read().messages).toHaveLength(2);});
 it('retries a failed initial history load without setting loaded flags itself',async()=>{const f=fixture();f.chat.m_bReceivedChatLogs=false;await f.bridge.open('friend:12','1').load();expect(f.chat.InternalLoadChatLogs).toHaveBeenCalledWith(false);});
 it('does not treat resolved send promises as proof of delivery',async()=>{const f=fixture();f.chat.SendChatMessage.mockImplementation(async text=>{f.queue.push({id:'q',message:text,eError:2});});await expect(f.bridge.open('friend:12','1').send('Hello')).rejects.toThrow('could not deliver');});
 it('confirms success only when its new queue item is removed',async()=>{const f=fixture();await expect(f.bridge.open('friend:12','1').send('Hello')).resolves.toBeUndefined();expect(f.chat.SendChatMessage).toHaveBeenCalledWith('Hello');});
 it('rejects unverifiable queue behavior',async()=>{const f=fixture();f.chat.SendChatMessage.mockImplementation(async()=>{});await expect(f.bridge.open('friend:12','1').send('Hello')).rejects.toThrow('could not be confirmed');});
 it('blocks simultaneous sends across sessions for the same recipient',async()=>{const f=fixture();let release=()=>{};f.chat.SendChatMessage.mockImplementation(async text=>{f.queue.push({id:'q',message:text});await new Promise<void>(r=>release=r);f.queue.splice(0);});const s=f.bridge.open('friend:12','1'),p=s.send('First');await expect(f.bridge.open('friend:12','1').send('Second')).rejects.toThrow('already');release();await p;expect(f.chat.SendChatMessage).toHaveBeenCalledOnce();});
 it('blocks offline, oversized and empty sends',async()=>{const f=fixture(),s=f.bridge.open('friend:12','1');await expect(s.send(' ')).rejects.toThrow();await expect(s.send('x'.repeat(4001))).rejects.toThrow();f.app.ChatStore.CMInterface.logged_on=false;expect(s.read().canSend).toBe(false);await expect(s.send('hello')).rejects.toThrow();expect(f.chat.SendChatMessage).not.toHaveBeenCalled();});
 it('blocks account changes and disposed sessions',async()=>{const f=fixture(),s=f.bridge.open('friend:12','1');f.app.FriendStore.self.accountid=2;expect(()=>s.read()).toThrow();await expect(s.send('wrong account')).rejects.toThrow();f.app.FriendStore.self.accountid=1;s.dispose();expect(()=>s.read()).toThrow();});
 it('keeps group subscriptions balanced',()=>{const f=fixture(),s=f.bridge.open('group:9:cr3','1');expect(f.app.ChatStore.IncRefActiveChatRoomGroup).toHaveBeenCalledWith('9',true);s.dispose();s.dispose();expect(f.app.ChatStore.DecRefActiveChatRoomGroup).toHaveBeenCalledOnce();});
 it('checks group permissions at send time',async()=>{const f=fixture(),s=f.bridge.open('group:9:cr3','1');f.group.BCanChat=()=>false;expect(s.read().canSend).toBe(false);await expect(s.send('Hello')).rejects.toThrow('cannot send');});
 it('does not create conversations for nonfriends or malformed IDs',()=>{const f=fixture();expect(()=>f.bridge.friend('123')).toThrow();f.app.FriendStore.GetFriendIfCached=()=>({...f.chat.chat_partner,is_friend:false});expect(()=>f.bridge.friend('76561197960265740')).toThrow();});
 it('fails closed on unavailable host',()=>{expect(()=>createMessagesBridge({}).inbox()).toThrow();});
 it('activates only the viewed conversation after its newest message is reached',()=>{
   const f=fixture(),activate=vi.fn();
   Object.assign(f.chat,{OnActivate:activate});
   const session=f.bridge.open('friend:12','1');
   session.read();session.acknowledge?.(99);
   expect(activate).not.toHaveBeenCalled();
   session.acknowledge?.(100);
   expect(activate).toHaveBeenCalledOnce();
 });
});

