import asyncio
import json
import os

import decky

from hltb_client import HltbClient

SETTINGS_FILE = os.path.join(decky.DECKY_PLUGIN_SETTINGS_DIR, "home-dashboard.json")
HLTB_CACHE_FILE = os.path.join(decky.DECKY_PLUGIN_RUNTIME_DIR, "home-hltb-cache.json")


class Plugin:
    notices = None
    gaming = None
    guide_task = None
    speaker_overlay = None

    steamcord_install_offer = None

    _square_pause = 0.0

    async def store_square(self, appid: int) -> str:
        # Credentials stay in the Decky process. No authenticated redirects.
        import time
        import http.client
        key = os.environ.get("STEAMGRIDDB_API_KEY", "").strip()
        if not key or type(appid) is not int or not 0 < appid < 2**32:
            return ""
        if time.monotonic() < self._square_pause:
            return ""
        self._square_pause = time.monotonic() + 1

        def lookup():
            conn = http.client.HTTPSConnection("www.steamgriddb.com", timeout=3)
            try:
                path = f"/api/v2/grids/steam/{appid}?dimensions=1024x1024,512x512&types=static&nsfw=false&humor=false&epilepsy=false"
                conn.request("GET", path, headers={"Authorization": "Bearer " + key})
                response = conn.getresponse()
                if response.status == 429:
                    delay = response.getheader("Retry-After", "60")
                    self._square_pause = time.monotonic() + max(60, int(delay) if delay.isdigit() else 60)
                if response.status != 200:
                    return ""
                data = json.loads(response.read(512000)).get("data", [])
                for size in (1024, 512):
                    for row in data:
                        if row.get("width") == row.get("height") == size and not any(
                            row.get(flag) for flag in ("nsfw", "humor", "epilepsy", "animated")
                        ) and row.get("url", "").startswith("https://cdn2.steamgriddb.com/grid/"):
                            return row["url"]
            except (OSError, ValueError, TypeError, AttributeError, http.client.HTTPException):
                pass
            finally:
                conn.close()
            return ""
        return await asyncio.to_thread(lookup)

    async def retro_connect(self, account, username, key):
        from retro_achievements import connect
        return await asyncio.to_thread(connect, decky.DECKY_PLUGIN_SETTINGS_DIR, account, username, key)

    async def retro_query(self, account, operation, number):
        from retro_achievements import query
        return await asyncio.to_thread(query, decky.DECKY_PLUGIN_SETTINGS_DIR, account, operation, number)

    async def bundled_curtain_install(self):
        if os.name != "nt":
            return None
        from pathlib import Path
        from steamcord_companion import install_companion, CURTAIN_DIGEST
        artifact = "launch-curtain/Launch-Curtain.zip"
        root = Path(__file__).resolve().parent
        try:
            installed = await asyncio.to_thread(install_companion, root, decky.DECKY_PLUGIN_SETTINGS_DIR,
                name="Launch Curtain", directory="launch-curtain", artifact=artifact, digest=CURTAIN_DIGEST)
        except PermissionError:
            installed = False
        else:
            if not installed:
                return None
        return {"artifact": "file://" + str(root / "third_party" / artifact), "digest": CURTAIN_DIGEST, "installedHere": installed}

    async def bundled_steamcord_install(self):
        return self.steamcord_install_offer

    async def current_roblox_player(self, previous):
        if os.name != "nt":
            return None
        import winreg
        from pathlib import Path
        from re import fullmatch, match, IGNORECASE
        versions = Path(os.environ["LOCALAPPDATA"]) / "Roblox" / "Versions"

        def official(path):
            return (path.parent.parent == versions
                    and fullmatch(r"version-[0-9a-f]+", path.parent.name, IGNORECASE)
                    and path.name.lower() == "robloxplayerbeta.exe")

        if not official(Path(previous.strip('"'))):
            return None
        try:
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Classes\roblox\shell\open\command") as key:
                command = winreg.QueryValueEx(key, "")[0]
            executable = match(r'^"([^"]+)"', command)
            if executable:
                player = Path(executable[1])
                if official(player) and player.is_file():
                    return str(player)
        except OSError:
            pass
        return None

    async def update_party_speakers(self, speakers, active=False):
        from party_speakers import SpeakerOverlay
        if self.speaker_overlay is None:
            self.speaker_overlay = SpeakerOverlay(decky.DECKY_PLUGIN_RUNTIME_DIR)
        await self.speaker_overlay.update(speakers, active)

    def _gaming(self):
        if self.gaming is None:
            from gaming_mode import GamingMode
            self.gaming = GamingMode(os.path.dirname(__file__), decky.DECKY_PLUGIN_SETTINGS_DIR)
        self.gaming.require_beta()
        return self.gaming

    async def gaming_action(self, action, value="", appid=""):
        return await self._gaming().action(action, value, appid)

    async def gaming_heartbeat(self, appid=""):
        return await self._gaming().pulse(appid)

    async def gaming_dashboard(self, monitor=False):
        from gaming_mode_system import hardware, counters, windows_apps
        service = self._gaming()
        if service.hardware is None:
            service.hardware = await asyncio.to_thread(hardware)
        return {"hardware": service.hardware, "sample": counters() if monitor else {},
                "apps": await asyncio.to_thread(windows_apps)}

    async def gaming_app(self, operation, pid):
        self._gaming()
        if operation not in ("switch", "close") or type(pid) is not int or pid <= 0:
            raise ValueError("Invalid application action")
        from gaming_mode_system import windows_apps
        return await asyncio.to_thread(windows_apps, operation, pid)


    async def ps5_notifications_ready(self):
        return bool(self.notices and self.notices.ready())

    async def emit_ps5_notification(self, payload):
        if not await self.ps5_notifications_ready():
            return {"ok": False, "queued": False}
        return self.notices.enqueue(payload)

    def _require_platform(self):
        from package_platform import require_package
        require_package(os.path.dirname(__file__))

    async def export_center_diagnostic(self, report: dict) -> dict:
        from center_diagnostic import export_report
        return await asyncio.to_thread(export_report, report, os.path.dirname(__file__), decky.DECKY_PLUGIN_SETTINGS_DIR)

    async def player_bio(self, steamid: str) -> dict:
        from player_bio import read_bio
        return await asyncio.to_thread(read_bio, steamid)

    hltb: HltbClient | None = None
    store_appearance_adapter = None

    update_service = None
    update_lock = None

    async def software_update(self, action: str, loader: str = "", channel: str = "stable", auto: bool = True) -> dict:
        from gamehub_updates import Updates
        if self.update_lock is None:
            self.update_lock = asyncio.Lock()
        async with self.update_lock:
            if self.update_service is None:
                self.update_service = Updates(os.path.dirname(__file__), decky.DECKY_PLUGIN_SETTINGS_DIR, decky.DECKY_PLUGIN_RUNTIME_DIR)
            service = self.update_service
            if action == 'status': return service.status()
            if action == 'preferences': return service.preferences(channel, auto)
            if action == 'check': return await asyncio.to_thread(service.check, loader, True)
            if action == 'auto':
                if not service.state.get('autoCheck', True): return service.status()
                return await asyncio.to_thread(service.check, loader)
            if action == 'backup': return await asyncio.to_thread(service.backup)
            if action == 'prepare': return await asyncio.to_thread(service.prepare, loader)
            raise ValueError('Unknown update action')

    async def store_appearance(self, url: str, options: dict) -> dict:
        self._require_platform()
        try:
            if self.store_appearance_adapter is None:
                from store_appearance import StoreAppearance
                self.store_appearance_adapter = StoreAppearance(os.path.dirname(__file__))
            return await self.store_appearance_adapter.update(str(url), options if isinstance(options, dict) else {})
        except Exception:
            return {'applied': False, 'reason': 'Store theme resources unavailable; native Steam remains available'}

    async def profile_stats_ready(self, owner, url, account, stats):
        if self.store_appearance_adapter:
            await self.store_appearance_adapter.deliver_stats(owner, url, account, stats)

    async def profile_cover_ready(self, owner, url, id, src):
        if self.store_appearance_adapter:
            await self.store_appearance_adapter.deliver_cover(owner, url, id, src)

    async def hltb_times(self, appid: int, name: str) -> dict | None:
        """HowLongToBeat times (in seconds) for a game, or None if it isn't found."""
        if self.hltb is None:
            self.hltb = HltbClient(HLTB_CACHE_FILE)
        # The lookup does blocking HTTP; keep it off the loader's event loop.
        return await asyncio.get_running_loop().run_in_executor(None, self.hltb.get, int(appid), str(name))

    async def get_settings(self) -> dict:
        try:
            with open(SETTINGS_FILE, "r", encoding="utf-8") as f:
                value = json.load(f)
            if not isinstance(value, dict):
                raise ValueError("Home preferences must be an object")
            return value
        except FileNotFoundError:
            # Read-only migration seed: the original plugin and its settings remain untouched.
            original = os.path.join(os.path.dirname(decky.DECKY_PLUGIN_SETTINGS_DIR), "ps5-dashboard", "settings.json")
            try:
                with open(original, "r", encoding="utf-8") as f:
                    stored = json.load(f)
                return {"dashboard": stored, "active": True}
            except FileNotFoundError:
                return {"active": True}
            except (OSError, ValueError):
                return {"active": False}
        except Exception as e:
            decky.logger.error(f"Could not read settings: {e}")
            # A read failure is not a saved choice to disable Home. Reject so the
            # frontend's dependency recovery can retry without changing preferences.
            raise RuntimeError("Saved Home preferences are temporarily unavailable") from e

    async def set_settings(self, settings: dict) -> bool:
        self._require_platform()
        try:
            os.makedirs(decky.DECKY_PLUGIN_SETTINGS_DIR, exist_ok=True)
            original = os.path.join(os.path.dirname(decky.DECKY_PLUGIN_SETTINGS_DIR), "ps5-dashboard", "settings.json")
            backup = os.path.join(decky.DECKY_PLUGIN_SETTINGS_DIR, "ps5-dashboard-original-settings.json")
            if os.path.isfile(original) and not os.path.exists(backup):
                import shutil
                shutil.copyfile(original, backup)
            tmp = SETTINGS_FILE + ".tmp"
            with open(tmp, "w", encoding="utf-8") as f:
                json.dump(settings, f, indent=2)
            os.replace(tmp, SETTINGS_FILE)
            return True
        except Exception as e:
            decky.logger.error(f"Could not save settings: {e}")
            return False

    async def welcome_settings(self) -> dict:
        path = os.path.join(decky.DECKY_PLUGIN_SETTINGS_DIR, "welcome.json")
        try:
            with open(path, encoding="utf-8") as f:
                value = json.load(f)
            return value if isinstance(value, dict) else {}
        except (OSError, ValueError):
            return {}

    async def save_welcome_settings(self, settings: dict) -> bool:
        self._require_platform()
        # Separate atomic preferences; never overwrite Home/other plugin settings.
        if not isinstance(settings, dict) or len(json.dumps(settings)) > 7_100_000:
            return False
        path = os.path.join(decky.DECKY_PLUGIN_SETTINGS_DIR, "welcome.json")
        try:
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path + ".tmp", "w", encoding="utf-8") as f:
                json.dump(settings, f)
            os.replace(path + ".tmp", path)
            return True
        except OSError:
            return False

    async def controller_power(self):
        from controller_power import snapshot
        return await asyncio.to_thread(snapshot)

    async def welcome_system(self) -> dict:
        def read():
            from platform_storage import storage_snapshot
            result = {}
            storage = storage_snapshot(getattr(decky, "DECKY_USER_HOME", None), decky.DECKY_PLUGIN_SETTINGS_DIR)
            if storage is not None:
                result["storage"] = storage
            from controller_power import snapshot
            result["controllers"] = [row for row in snapshot() if not row.get("deck")]
            return result
        return await asyncio.to_thread(read)

    _display_preview = None
    _display_timer = None

    async def display_modes(self):
        import display_modes
        return {**display_modes.info(), "preview": self._display_preview is not None}

    def _restore_display(self):
        import display_modes
        if self._display_preview is not None:
            display_modes.apply(self._display_preview[0], 0)
        self._clear_display_preview()

    def _clear_display_preview(self):
        if self._display_timer:
            self._display_timer.cancel()
        self._display_timer = self._display_preview = None

    async def display_resolution(self, action: str, key: str):
        import display_modes
        if action == "preview":
            self._restore_display()
            current, choices = display_modes.modes()
            choice = choices.get(key)
            if choice is None:
                raise ValueError("This resolution is unavailable.")
            display_modes.apply(choice, 2)  # CDS_TEST
            display_modes.apply(choice, 0)
            self._display_preview = (current, choice)
            self._display_timer = asyncio.get_running_loop().call_later(15, self._restore_display)
        elif action == "keep" and self._display_preview:
            display_modes.apply(self._display_preview[1], 1)  # CDS_UPDATEREGISTRY
            self._clear_display_preview()
        elif action == "restore":
            self._restore_display()
        return {**display_modes.info(), "preview": self._display_preview is not None}

    async def _main(self):
        self._require_platform()
        from steamcord_companion import install_companion
        installed_here = False
        try:
            for attempt in range(4):
                try:
                    created = await asyncio.to_thread(install_companion, os.path.dirname(__file__), decky.DECKY_PLUGIN_SETTINGS_DIR)
                    installed_here = bool(created)
                    break
                except PermissionError:
                    if attempt == 3:
                        raise
                    await asyncio.sleep(0.5 * (2 ** attempt))
        except PermissionError:
            created = True
        except (OSError, ValueError) as error:
            created = False
            decky.logger.warning(f"Steamcord companion installation failed: {error}")
        if created:
            # A cold-start Decky scan can finish before the companion directory appears.
            from pathlib import Path
            from steamcord_companion import DIGEST
            archive = Path(__file__).resolve().parent / "third_party/steamcord/Steamcord.zip"
            self.steamcord_install_offer = {"artifact": "file://" + str(archive), "digest": DIGEST, "installedHere": installed_here}
        from gamehub_ps5_notifications import Notifications
        self.notices = Notifications(decky.DECKY_PLUGIN_RUNTIME_DIR, decky.logger)
        if os.name == "nt":
            from roblox_guide import WindowsGuide, watch_guide
            try:
                self.guide_task = asyncio.create_task(watch_guide(WindowsGuide(), decky.emit))
            except (AttributeError, OSError) as error:
                decky.logger.warning(f"Roblox Guide input unavailable: {error}")
        decky.logger.info("PS5 Dashboard loaded")

    async def _unload(self):
        if self.speaker_overlay:
            await self.speaker_overlay.close()
        if self.guide_task:
            self.guide_task.cancel()
            await asyncio.gather(self.guide_task, return_exceptions=True)
            self.guide_task = None
        if self.gaming and self.gaming.token:
            await self.gaming.action("restore")
        if self.notices:
            await self.notices.close()
        self._restore_display()
        if self.store_appearance_adapter is not None:
            await self.store_appearance_adapter.close()
        decky.logger.info("PS5 Dashboard unloaded")
