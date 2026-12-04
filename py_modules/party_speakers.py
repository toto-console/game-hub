import asyncio
import json
import os
from pathlib import Path
from urllib.parse import urlsplit
import re


class SpeakerOverlay:
    def __init__(self, runtime):
        self.path = Path(runtime) / "party-speakers.json"
        self.process = None
        self.lock = asyncio.Lock()

    async def update(self, rows, active=False):
        if os.name != "nt":
            return
        async with self.lock:
            speakers = []
            for row in rows[:32]:
                avatar = row.get("avatar") or ""
                url = urlsplit(avatar)
                if url.scheme != "https" or url.hostname not in ("cdn.discordapp.com", "media.discordapp.net", "avatars.steamstatic.com"):
                    avatar = ""
                elif url.hostname in ("cdn.discordapp.com", "media.discordapp.net"):
                    # WPF has a built-in PNG decoder. Discord serves this rendition
                    # for both static and animated profile portraits.
                    if re.fullmatch(r"/(?:avatars/|guilds/[^/]+/users/[^/]+/avatars/|embed/avatars/)[\w/-]+\.(?:webp|gif|jpe?g|png)", url.path, re.I):
                        avatar = url._replace(path=url.path.rsplit(".", 1)[0] + ".png",
                                              query="size=128", fragment="").geturl()
                speakers.append({"name": str(row.get("name", ""))[:120], "avatar": avatar})
            running = self.process is not None and self.process.returncode is None
            if not running and not (active or speakers):
                return
            self.path.parent.mkdir(parents=True, exist_ok=True)
            temp = self.path.with_suffix(".tmp")
            temp.write_text(json.dumps(speakers, ensure_ascii=True), encoding="utf8")
            os.replace(temp, self.path)
            if (active or speakers) and not running:
                shell = Path(os.environ["SystemRoot"]) / "System32/WindowsPowerShell/v1.0/powershell.exe"
                self.process = await asyncio.create_subprocess_exec(
                    str(shell), "-NoProfile", "-NonInteractive", "-STA", "-ExecutionPolicy", "Bypass",
                    "-File", str(Path(__file__).with_name("party-speakers.ps1")), str(self.path),
                    creationflags=0x08000000)

    async def close(self):
        async with self.lock:
            if self.process and self.process.returncode is None:
                self.process.terminate()
                await self.process.wait()
            self.path.unlink(missing_ok=True)
