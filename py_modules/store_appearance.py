"""Capability-detected native Steam Store presentation. No catalog, account or process APIs."""
import asyncio
import json
import re
from pathlib import Path
from urllib.parse import urlsplit, unquote

import aiohttp


EDITOR_PATH = re.compile(r'/(?:my|id/[a-zA-Z0-9_-]+|profiles/\d+)/edit(?:/(?:info|avatar|background|miniprofile|theme|goldenprofile|favoritebadge|favoritegroup|settings|showcases))?/?')


def allowed_url(raw):
    try:
        u = urlsplit(raw)
        if u.scheme == 'https' and u.netloc == 'steamcommunity.com':
            from urllib.parse import parse_qs
            if EDITOR_PATH.fullmatch(u.path):
                return all(k in ('l', 'snr') for k in parse_qs(u.query, keep_blank_values=True))
            if re.fullmatch(r'/(?:id/[a-zA-Z0-9_-]+|profiles/\d+)/?', u.path):
                return all(k in ('l','snr','insideModal') for k in parse_qs(u.query,keep_blank_values=True))
            return bool(re.fullmatch(r'/(?:my|id/[a-zA-Z0-9_-]+|profiles/\d+)/home/?', u.path)) and all(k in ('l', 'snr') for k in parse_qs(u.query, keep_blank_values=True))
        if u.scheme != 'https' or u.netloc != 'store.steampowered.com':
            return False
        path = unquote(u.path)
        if re.search(r'login|logout|checkout|account|payment|purchase|auth|token|agecheck|agegate|redirect|error|warning|steamguard', path + unquote(u.query), re.I):
            return False
        return bool(path in ('/', '/cart', '/cart/') or re.fullmatch(r'/(app|sub|bundle)/\d+(?:/[^/]*)?/?', path) or re.match(r'^/(search|category|genre|tags|specials|explore|wishlist)(/|$)', path))
    except (ValueError, TypeError):
        return False


def document_url(raw):
    # Profile tabs use replaceState/hash navigation, not a different document.
    try:
        return urlsplit(raw)._replace(fragment='').geturl()
    except (ValueError, TypeError):
        return ''


def same_renderer(actual, requested):
    # Steam's Big Picture browser may keep /edit/info while Community uses
    # pushState to select /edit/avatar in that very same renderer.
    if document_url(actual) == document_url(requested):
        return True
    if not (allowed_url(actual) and allowed_url(requested)):
        return False
    a, b = urlsplit(actual), urlsplit(requested)
    return (a.netloc == b.netloc == 'steamcommunity.com'
            and bool(EDITOR_PATH.fullmatch(a.path) and EDITOR_PATH.fullmatch(b.path))
            and a.path.rsplit('/edit', 1)[0] == b.path.rsplit('/edit', 1)[0])


class StoreAppearance:
    def __init__(self, plugin_dir):
        assets = Path(plugin_dir) / 'store-theme'
        self.css = (assets / 'native.css').read_text(encoding='utf-8') + '\n' + (assets / 'activity.css').read_text(encoding='utf-8') + '\n' + (assets / 'profile-achievements.css').read_text(encoding='utf-8') + '\n' + (assets / 'profile.css').read_text(encoding='utf-8')
        self.script = '\n'.join((assets / name).read_text(encoding='utf-8') for name in ('scroll-engine.js','focus-gloss.js','activity-navigation.js','trophy-rules.js','profile-tabs.js','profile.js','document.js'))
        keyboard = (assets / 'compact-keyboard.js').read_text(encoding='utf-8').replace('export function compactKeyboard', 'function compactKeyboard')
        self.editor_script = keyboard + '\n' + '\n'.join((assets / name).read_text(encoding='utf-8') for name in ('scroll-engine.js','profile-editor.js'))
        self.editor_css = (assets / 'profile-editor.css').read_text(encoding='utf-8')
        self.profile_script = self.script + '\n' + keyboard + '\nconst gameHubEditorCSS=' + json.dumps(self.editor_css) + ';\n' + '\n'.join(
            (assets / name).read_text(encoding='utf-8') for name in ('profile-editor.js', 'profile-transition.js'))
        self.lock = asyncio.Lock()
        self.revisions = {}
        self.requests = {}
        self.owned = {}
        self.preloads = {}

    async def stop_preload(self, target_id):
        old = self.preloads.pop(target_id, None)
        if old:
            session, ws, task, _ = old
            task.cancel()
            await ws.close()
            await session.close()

    async def start_preload(self, target_id, endpoint, opts):
        fingerprint = json.dumps(opts, sort_keys=True)
        old = self.preloads.get(target_id)
        if old and old[3] == fingerprint and not old[1].closed:
            return
        await self.stop_preload(target_id)
        u = urlsplit(endpoint)
        if u.scheme != 'ws' or u.hostname not in ('127.0.0.1','localhost') or u.port != 8080:
            raise ValueError('Unsupported Steam debugger endpoint')
        # New-document scripts belong to the CDP session. Keep that session alive,
        # draining events without polling; closing it unregisters the bootstrap.
        session = aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=None, sock_connect=2))
        try:
            ws = await session.ws_connect(endpoint, timeout=2)
            await ws.send_json({'id':1,'method':'Page.addScriptToEvaluateOnNewDocument','params':{'source':self.profile_bootstrap(opts)}})
            async def registered():
                async for msg in ws:
                    if msg.type == aiohttp.WSMsgType.TEXT:
                        data=json.loads(msg.data)
                        if data.get('id')==1:
                            return bool(data.get('result',{}).get('identifier'))
                return False
            if not await asyncio.wait_for(registered(),3):
                raise RuntimeError('Profile preload unavailable')
            async def drain():
                try:
                    async for _ in ws:
                        pass
                finally:
                    await session.close()
            self.preloads[target_id]=(session,ws,asyncio.create_task(drain()),fingerprint)
        except BaseException:
            await session.close()
            raise

    async def command(self, session, endpoint, method, params):
        u = urlsplit(endpoint)
        if u.scheme != 'ws' or u.hostname not in ('127.0.0.1', 'localhost') or u.port != 8080:
            raise ValueError('Unsupported Steam debugger endpoint')
        async with session.ws_connect(endpoint, timeout=2) as ws:
            await ws.send_json({'id': 1, 'method': method, 'params': params})
            async def read():
                async for msg in ws:
                    if msg.type == aiohttp.WSMsgType.TEXT:
                        data = json.loads(msg.data)
                        if data.get('id') == 1:
                            return data.get('result', {})
                return {}
            return await asyncio.wait_for(read(), 3)

    def profile_bootstrap(self, opts):
        # Execute before paint on subsequent profile documents in this owned renderer.
        # Unknown/protected routes never get concealed. A bounded guard fails open.
        return '(()=>{if(window!==window.top)return;\n' + self.profile_script + '\n' + '''
if(location.origin==='https://steamcommunity.com' && /^\\/(?:my|id\\/[a-zA-Z0-9_-]+|profiles\\/[0-9]+)\\/edit(?:\\/[a-z]+)?\\/?$/.test(location.pathname)){
 ''' + self.editor_script + '''
 installProfileEditor('''+json.dumps(opts)+','+json.dumps(self.editor_css)+''');return;
}
if(!isGameHubProfileURL(location.href))return;
let done=false,observer,timer;
const release=()=>{done=true;observer?.disconnect();clearTimeout(timer);document.getElementById('ghp-loading-guard')?.remove();};
const attempt=()=>{if(done)return;if(!document.documentElement)return;
 if(!document.getElementById('ghp-loading-guard')){const s=document.createElement('style');s.id='ghp-loading-guard';s.textContent='html{background:#071326!important}body{visibility:hidden!important}html:after{content:"Loading profile…";position:fixed;inset:0;display:grid;place-items:center;color:#d9eaff;font:20px sans-serif;background:#071326;z-index:2147483647}';document.documentElement.append(s);}
 if(document.querySelector('.profile_header_content .actual_persona_name')&&document.readyState!=='loading'){
  try{const result=installGameHubProfile(''' + json.dumps(opts) + ',' + json.dumps(self.css) + ''');if(result.applied)release();}catch{release();}
 }
};
observer=new MutationObserver(attempt);observer.observe(document,{childList:true,subtree:true});timer=setTimeout(release,8000);document.addEventListener('DOMContentLoaded',attempt,{once:true});attempt();
})();'''

    async def evaluate(self, session, endpoint, expression):
        # Never follow a remote debugging endpoint outside Steam's loopback server.
        u = urlsplit(endpoint)
        if u.scheme != 'ws' or u.hostname not in ('127.0.0.1', 'localhost') or u.port != 8080:
            raise ValueError('Unsupported Steam debugger endpoint')
        async with session.ws_connect(endpoint, timeout=2) as ws:
            await ws.send_json({'id':1, 'method':'Runtime.evaluate', 'params':{'expression':expression, 'returnByValue':True}})
            async def read():
                async for msg in ws:
                    if msg.type == aiohttp.WSMsgType.TEXT:
                        data = json.loads(msg.data)
                        if data.get('id') == 1:
                            return data.get('result', {}).get('result', {}).get('value')
                return None
            return await asyncio.wait_for(read(), 3)

    async def update(self, url, options):
        owner = str(options.get('owner', 'main'))[:100]
        revision = self.revisions.get(owner, 0) + 1
        self.revisions[owner] = revision
        opts = {k: options.get(k) is True for k in ('enabled','backgrounds','motion','gloss','subtle')}
        if options.get('shoulders') in ('L1', 'L', 'LB'):
            opts['shoulders'] = options['shoulders']
        active = opts['enabled'] and allowed_url(url)
        if active:
            self.requests[owner] = document_url(url)
        else:
            self.requests.pop(owner, None)
        async with self.lock:
            if revision != self.revisions.get(owner):
                return {'applied':False, 'reason':'Newer Store navigation pending'}
            try:
                async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=5)) as session:
                    targets = []
                    if active or self.requests:
                        async with session.get('http://127.0.0.1:8080/json', allow_redirects=False) as response:
                            targets = await response.json()
                    current_ids = {t.get('id') for t in targets if t.get('type') == 'page' and any(same_renderer(t.get('url', ''), r) for r in self.requests.values())}
                    # Keep the current document's style and shell alive across repeat events.
                    for target_id, endpoint in list(self.owned.items()):
                        if target_id in current_ids:
                            continue
                        try:
                            await self.stop_preload(target_id)
                            await self.evaluate(session, endpoint, "window.__ghEditor?.dispose();document.getElementById('gh-editor-style')?.remove(); window.__gameHubStoreAppearance?.dispose(); true")
                            self.owned.pop(target_id, None)
                        except Exception:
                            pass  # Retry cleanup on the next request if the renderer still exists.
                    if not active:
                        return {'applied':False, 'reason':'Native Steam presentation'}
                    live_ids = {t.get('id') for t in targets}
                    for target_id in list(self.preloads):
                        if target_id not in live_ids:
                            await self.stop_preload(target_id)
                    self.owned = {k:v for k,v in self.owned.items() if k in live_ids}
                    if revision != self.revisions.get(owner):
                        return {'applied':False, 'reason':'Newer Store navigation pending'}
                    result = {'applied':False, 'reason':'Store renderer not ready; reopen Store to retry'}
                    for target in targets:
                        if target.get('type') != 'page' or not same_renderer(target.get('url',''), url):
                            continue
                        endpoint = target.get('webSocketDebuggerUrl', '')
                        # Recheck the actual renderer location; a target can navigate after enumeration.
                        expression = '(()=>{if(location.href.split("#")[0]!==' + json.dumps(document_url(url)) + ')return {applied:false,reason:"Store navigation changed"};\n' + (self.profile_script if urlsplit(url).hostname == 'steamcommunity.com' else self.script) + '\nreturn installGameHubStore(' + json.dumps(opts) + ',' + json.dumps(self.css) + ');})()'
                        if EDITOR_PATH.fullmatch(urlsplit(url).path):
                            expression = ("(()=>{if(location.href.split('#')[0]!==" + json.dumps(document_url(target['url']))
                                          + ")return {applied:false};\n" + self.editor_script
                                          + "\nreturn installProfileEditor(" + json.dumps(opts) + "," + json.dumps(self.editor_css) + ");})()")
                        result = await self.evaluate(session, endpoint, expression) or result
                        if result.get('applied'):
                            self.owned[target['id']] = endpoint
                            if re.fullmatch(r'/(?:id/[a-zA-Z0-9_-]+|profiles/\d+)/?', urlsplit(url).path) and urlsplit(url).netloc == 'steamcommunity.com':
                                try:
                                    await self.start_preload(target['id'], endpoint, opts)
                                except Exception:
                                    pass  # Existing secure post-load presentation remains usable.
                    return result
            except Exception:
                return {'applied':False, 'reason':'Store appearance could not update; reopen Store to recover its native page'}

    async def deliver_cover(self, owner, url, appid, src):
        page = document_url(url)
        if (self.requests.get(owner) != page or not allowed_url(page)
                or urlsplit(page).hostname != 'steamcommunity.com'
                or not isinstance(appid, int) or not 0 < appid < 2**32
                or not isinstance(src, str) or len(src) > 300000
                or not src.startswith(('https://', 'data:image/png;base64,'))):
            return
        await self.profile_event(page, 'gamehub-profile-cover', {'id': appid, 'src': src})

    async def deliver_stats(self, owner, url, account, stats):
        page = document_url(url)
        keys = ('Platinum', 'Gold', 'Silver', 'Bronze', 'total', 'level', 'percent')
        if (self.requests.get(owner) != page or not allowed_url(page)
                or urlsplit(page).hostname != 'steamcommunity.com'
                or not isinstance(account, str) or not re.fullmatch(r'7656119\d{10}', account)
                or not isinstance(stats, dict) or not all(type(stats.get(k)) is int and stats[k] >= 0 for k in keys)):
            return
        await self.profile_event(page, 'gamehub-profile-stats', {'account': account, **{k: stats[k] for k in keys}})

    async def profile_event(self, page, event, data):
        detail = json.dumps(data)
        expression = ('if(location.href.split("#")[0]===' + json.dumps(page)
                      + '){document.dispatchEvent(new CustomEvent(' + json.dumps(event) + ',{detail:'
                      + detail + '}))}')
        async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=3)) as session:
            for endpoint in tuple(self.owned.values()):
                await self.evaluate(session, endpoint, expression)

    async def close(self):
        self.requests.clear()
        return await self.update('', {})
