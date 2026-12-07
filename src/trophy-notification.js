/** Steam also emits achievement progress. Only announce a recent, confirmed unlock. */
export function createTrophyVerifier(read, now = Date.now, wait = ms => new Promise(resolve => setTimeout(resolve, ms))) {
    const requests = new Map();
    const announced = new Map();
    async function lookup(appid) {
        if (requests.has(appid)) return requests.get(appid);
        let timer;
        const pending = Promise.race([
            Promise.resolve().then(() => read(String(appid))),
            new Promise((_, reject) => { timer = setTimeout(() => reject(Error("Steam achievement lookup timed out")), 3000); })
        ]).finally(() => { clearTimeout(timer); requests.delete(appid); });
        requests.set(appid, pending);
        return pending;
    }
    return async (notice) => {
        const {appid, achievement_id: id} = notice;
        if (!Number.isSafeInteger(appid) || appid <= 0 || !id) return false;
        try {
            for (let attempt = 0; attempt < 2; attempt++) {
                if (attempt) await wait(1000);
                const raw = await lookup(appid);
                const result = typeof raw === "string" ? JSON.parse(raw) : raw;
                const rows = result?.data?.rgAchievements;
                if (result?.result !== 1 || !Array.isArray(rows)) return false;
                const item = rows.find(row => row?.strID === id);
                if (!item) return false;
                if (!item.bAchieved || !item.rtUnlocked) continue;
                const time = now(), unlocked = item.rtUnlocked * 1000;
                if (item.bAchieved !== true || !Number.isFinite(unlocked) || unlocked < time - 120000 || unlocked > time + 5000) return false;
                for (const [key, expiry] of announced) if (expiry <= time) announced.delete(key);
                const key = JSON.stringify([appid, id, unlocked]);
                if (announced.has(key)) return false;
                announced.set(key, time + 130000);
                if(typeof item.strImage==='string'&&item.strImage.startsWith('https://'))notice.image=item.strImage;
                notice.unlockTime=item.rtUnlocked;
                notice.title = item.strName || id;
                notice.body = item.strDescription || "Achievement unlocked";
                return true;
            }
        } catch { /* A missing Steam record cannot confirm an unlock. */ }
        return false;
    };
}
