import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {Playback,defaults,mediaItems} from '../src/home/store-playback';

const [a,b,shot]=mediaItems({
 movies:['A','B'].map(name=>({name,mp4:{max:'https://example.org/'+name+'.mp4'}})),
 screenshots:[{path_full:'https://example.org/s.jpg'}],
});
let host:HTMLElement,player:Playback;
const report=vi.fn();
beforeEach(()=>{
 vi.useFakeTimers();
 vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue();
 vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{});
 vi.spyOn(HTMLMediaElement.prototype,'load').mockImplementation(()=>{});
 host=document.createElement('div');player=new Playback(host,report);
});
afterEach(()=>{player.destroy();vi.restoreAllMocks();vi.useRealTimers();report.mockReset()});
function ready(){
 const v=host.lastElementChild as HTMLVideoElement;
 Object.defineProperty(v,'readyState',{value:4});
 v.dispatchEvent(new Event('playing'));
 return v;
}
it('promotes immediately and keeps the same session on Back',()=>{
 player.select(a,false,defaults);
 vi.advanceTimersByTime(120);
 expect(host.childElementCount).toBe(0);
 player.select(a,true,defaults);
 const v=ready();v.currentTime=14;
 expect(v.muted).toBe(false);
 player.select({...a},false,defaults);
 vi.advanceTimersByTime(500);
 expect(host.firstChild).toBe(v);expect(v.currentTime).toBe(14);expect(v.muted).toBe(true);
 expect(v.play).toHaveBeenCalledTimes(1);
});
it('cancels obsolete requests and keeps only the outgoing frame until ready',()=>{
 player.select(a,false,defaults);player.select(b,false,defaults);
 vi.advanceTimersByTime(350);
 const old=ready();expect(old.src).toBe(b.url);
 player.select(a,false,defaults);
 vi.advanceTimersByTime(800);
 expect(old.muted).toBe(true);expect(host.childElementCount).toBe(2);
 expect(host.firstChild).toBe(old);
 const next=ready();vi.advanceTimersByTime(500);
 expect(host.childElementCount).toBe(1);expect(next.src).toBe(a.url);
 player.select(undefined,false,defaults);vi.advanceTimersByTime(500);
 expect(host.childElementCount).toBe(0);
 expect(shot.video).toBe(false);
});
it('cleans up before pending work can recreate a previous game',()=>{
 player.select(b,false,defaults);player.destroy();vi.advanceTimersByTime(1000);
 expect(host.childElementCount).toBe(0);
});
it('reports an unavailable source and releases the video',()=>{
 player.select(a,true,defaults);
 host.firstChild!.dispatchEvent(new Event('error'));
 expect(report).toHaveBeenLastCalledWith(undefined,expect.stringContaining('unavailable'));
 expect(host.childElementCount).toBe(0);
});
