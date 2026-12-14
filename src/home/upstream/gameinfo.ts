import {readGameAchievements} from '../../achievements';
import { callable } from "@decky/api";
import { useEffect, useState } from "react";

import { currentSettings } from "./settings";
import { APP_TYPE_SHORTCUT, App } from "./steam";



/** HowLongToBeat times, in seconds (0 when HowLongToBeat has no data for that category). */
export interface HltbTimes {
  id: number;
  name: string;
  main: number;
  plus: number;
  full: number;
}

export interface Achievements {
  done: number;
  total: number;
  /** The last few unlocked, newest first. */
  medals: number[];
  recent: { name: string; image: string }[];
}

/** Loading, a result, or nothing to show (not found, turned off, or no achievements). */
export type Loadable<T> = { state: "loading" } | { state: "done"; value: T | null };

const fetchHltb = callable<[appid: number, name: string], HltbTimes | null>("hltb_times");

/** One lookup per game per session; the backend also keeps a week-long cache on disk. */
const hltbCache = new Map<number, Promise<HltbTimes | null>>();
function hltbFor(app: App): Promise<HltbTimes | null> {
  let p = hltbCache.get(app.appid);
  if (!p) {
    p = fetchHltb(app.appid, app.display_name).catch(() => null);
    hltbCache.set(app.appid, p);
    // A miss may have been a network hiccup: let a later visit try again (the backend caches real misses).
    p.then((r) => {
      if (!r) hltbCache.delete(app.appid);
    });
  }
  return p;
}

async function achievementsFor(app:App):Promise<Achievements|null>{
 const result=await readGameAchievements(window,app.appid,app.app_type===APP_TYPE_SHORTCUT);
 if(!result.total)return null;
 const unlocked=result.achievements.filter(a=>a.done).sort((a,b)=>b.unlocked-a.unlocked);
 const medals=[Number(!!result.platinum),...(['Gold','Silver','Bronze'] as const).map(grade=>unlocked.filter(a=>a.grade===grade).length)];
 return {medals,done:unlocked.length,total:result.total,recent:unlocked.slice(0,3).map(a=>({name:a.name,image:a.image??''}))};
}

/**
 * Runs `load` for `app` once the selection has stayed on it for `delayMs`, so flicking through the
 * home row doesn't start a lookup for every tile that passes by.
 */
function useDelayed<T>(app: App | undefined, delayMs: number, load: ((app: App) => Promise<T | null>) | null) {
  const [record, setRecord] = useState<{id?:number;value:Loadable<T>}>({value:{state:"loading"}});
  const setValue=(value:Loadable<T>)=>setRecord({id:app?.appid,value});
  useEffect(() => {
    if (!app || !load) {
      setValue({ state: "done", value: null });
      return;
    }
    setValue({ state: "loading" });
    let alive = true;
    const refresh = () => {
      load(app).then((v) => {
        if (alive) setValue({ state: "done", value: v });
      });
    };
    const changed=(e:Event)=>{if((e as CustomEvent).detail===app.appid)refresh();};
    if(load===achievementsFor)window.addEventListener("gh-trophy-saved",changed);
    const timer = window.setTimeout(refresh,delayMs);
    return () => {
      alive = false;window.removeEventListener("gh-trophy-saved",changed);
      window.clearTimeout(timer);
    };
  }, [app?.appid]);
  return record.id===app?.appid?record.value:{state:'loading' as const};
}

export function useHltb(app: App | undefined): Loadable<HltbTimes> {
  return useDelayed(app, 450, currentSettings().hltb ? hltbFor : null);
}

export function useAchievements(app: App | undefined): Loadable<Achievements> {
  return useDelayed(app, 300, achievementsFor);
}

/** "45 min", "12 h", "12½ h". */
export function formatDuration(seconds: number): string {
  if (seconds < 3600) return `${Math.max(1, Math.round(seconds / 60))} min`;
  const halves = Math.round(seconds / 1800);
  const whole = Math.floor(halves / 2);
  return halves % 2 ? `${whole}½ h` : `${whole} h`;
}

/** "77,8 GB" in the user's number format. */
export function formatBytes(bytes: number): string {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toLocaleString(undefined, { maximumFractionDigits: n < 10 ? 1 : 0 })} ${units[i]}`;
}
