"""Exercise the installed backend using disposable Decky directories on the native host."""
import asyncio
import json
import logging
import sys
from pathlib import Path
from types import SimpleNamespace

base = Path(sys.argv[1])
plugin = base / "game-base-social"
settings = base / "settings"
runtime = base / "runtime"
settings.mkdir()
runtime.mkdir()
sys.path[:0] = [str(plugin), str(plugin / "py_modules")]
# Representative existing preferences must survive a backend reload.
preferences=settings/"home-dashboard.json"
seed=b'{"active": false, "dashboard": {"enabled": false, "ps5Home": false}, "future": "keep"}'
async def emit(*args):
    pass
sys.modules["decky"] = SimpleNamespace(
    DECKY_PLUGIN_SETTINGS_DIR=str(settings), DECKY_PLUGIN_RUNTIME_DIR=str(runtime),
    logger=logging.getLogger("smoke"), emit=emit,
)
from main import Plugin

async def check():
    for cycle in range(2):
        if cycle: preferences.write_bytes(seed)
        instance = Plugin()
        await instance._main()
        try:
            assert json.loads((base / "Steamcord/plugin.json").read_bytes())["name"] == "Steamcord"
            assert (base / "Steamcord/dist/index.js").stat().st_size > 0
            assert (settings / "steamcord-companion-installed").exists()
        finally:
            await instance._unload()
        if cycle: assert preferences.read_bytes()==seed
asyncio.run(check())
