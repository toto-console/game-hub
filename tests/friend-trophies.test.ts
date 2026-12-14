import {expect,it,vi} from 'vitest';
import {friendTrophies} from '../src/friend-trophies';
import {sharedAchievementProgress} from '../src/home/store-account';
import {readFriendAchievements} from '../src/achievement-comparison';
vi.mock('../src/home/store-account',()=>({sharedAchievementProgress:vi.fn()}));
vi.mock('../src/achievement-comparison',()=>({readFriendAchievements:vi.fn()}));
vi.mock('../src/achievements',()=>({globalPercentages:async()=>new Map([['a',5],['b',25],['c',75]])}));
it('uses the selected player, the 85% platinum rule and shared XP scale',async()=>{
 const id='76561198000000001';
 vi.mocked(sharedAchievementProgress).mockResolvedValue([{appid:30,unlocked:3,total:3}]);
 vi.mocked(readFriendAchievements).mockResolvedValue({achievementState:'ready',achievements:['a','b','c'].map(id=>({id,done:true}))} as any);
 const update=vi.fn();await friendTrophies(id,new AbortController().signal,update,'viewer');
 expect(readFriendAchievements).toHaveBeenCalledWith(window,30,id);
 expect(update).toHaveBeenLastCalledWith({Platinum:1,Gold:1,Silver:1,Bronze:1,level:8,percent:25,partial:false});
});
