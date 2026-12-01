"""Beta Gaming Mode controller. RPC inputs select fixed operations only."""
import asyncio
import ctypes
import json
import os
from pathlib import Path
import platform
import shutil
import subprocess
import sys
import time
import uuid

import gaming_mode_guard as guard


def interpreter():
    if not guard.WINDOWS:
        return "/usr/bin/python3" if Path("/usr/bin/python3").is_file() else None
    root=Path(os.environ.get("ProgramFiles","C:/Program Files"))
    return next((str(p) for p in sorted(root.glob("Python3*/python.exe"),reverse=True)),None)


def power_source():
    if guard.WINDOWS:
        data=(ctypes.c_ubyte*12)()
        if ctypes.windll.kernel32.GetSystemPowerStatus(data):
            return {0:"Battery",1:"AC"}.get(data[0],"Unknown")
    else:
        for p in Path("/sys/class/power_supply").glob("*/online"):
            if p.read_text().strip()=="1":return "AC"
        if list(Path("/sys/class/power_supply").glob("BAT*")):return "Battery"
    return "Unknown"


def session_type():
    if guard.WINDOWS:
        window=ctypes.windll.user32.FindWindowW(None,"Steam Big Picture Mode")
        return "Windows desktop · Steam Big Picture" if window and ctypes.windll.user32.IsWindowVisible(window) else "Windows desktop"
    return "Native Gamescope session" if guard.gamescope() else "Linux desktop · Big Picture"


class GamingMode:
    def __init__(self,root,settings):
        self.marker=Path(root)/"platform-target.json"
        self.folder=Path(settings)/"gaming-mode"
        self.lock=asyncio.Lock()
        self.proc=None
        self.token=None
        self.game=""
        self.profile_cache=None
        self.hardware=None

    def require_beta(self):
        if guard.read(self.marker,{}).get("steamChannel")!="beta":
            raise RuntimeError("Gaming Mode is restricted to this Beta installation.")

    def config(self):
        return guard.read(self.folder/"preferences.json",{"profile":"Balanced","tile":False,
            "console":False,"games":{},"battery":"","ac":""})

    def snapshot(self):
        self.require_beta()
        record=guard.read(self.folder/"session.json",{})
        state=record.get("state","Disabled")
        if self.proc and self.proc.poll() is not None and state not in ("Disabled","Recovery required"):
            state="Recovery required"
        if state=="Active" and self.game:state="Game running"
        if self.profile_cache is None:
            try:self.profile_cache=guard.plans()
            except (RuntimeError,OSError,subprocess.TimeoutExpired):self.profile_cache={}
        plans=self.profile_cache
        startup={}
        if guard.WINDOWS:
            import gaming_mode_startup
            startup=gaming_mode_startup.inspect()
        return dict(startup=startup,state=state,record=record,config=self.config(),os=platform.platform(),
            session=session_type(),plans=plans,source=power_source(),game=self.game,
            recovery=str(self.folder/"Recover Gaming Mode.cmd") if guard.WINDOWS else str(self.folder/"gaming_mode_guard.py"),
            supported=bool(interpreter() and plans),native=not guard.WINDOWS and guard.gamescope())

    def prepare(self):
        self.folder.mkdir(parents=True,exist_ok=True)
        for file in ("gaming_mode_guard.py","gaming_mode_console.py"):
            shutil.copyfile(Path(__file__).with_name(file),self.folder/file)
        if guard.WINDOWS:
            # Relative to this recovery file so uninstalling the plugin is harmless.
            path=self.folder/"Recover Gaming Mode.cmd"
            path.write_text('@echo off\n"'+interpreter()+'" "%~dp0gaming_mode_guard.py" "%~dp0." --recover\npause\n')

    def requested(self,config):
        by_game=config["games"].get(self.game)
        by_source=config["battery" if power_source()=="Battery" else "ac"]
        selection=by_game or by_source or config["profile"]
        if selection=="Performance" and power_source()=="Battery":
            return "Balanced" if "Balanced" in (self.profile_cache or {}) else "Custom"
        return selection

    async def pulse(self,game):
        async with self.lock:
            if not self.token:return False
            if not self.proc or self.proc.poll() is not None:
                self.token=None
                return False
            self.game=str(game) if str(game).isdigit() and int(game)>0 else ""
            req=guard.read(self.folder/"request.json",{})
            if req.get("stop") or req.get("id")!=self.token:return False
            selected=self.requested(self.config())
            if selected!=req["profile"] or bool(self.game)!=req.get("game"):
                guard.write(self.folder/"request.json",{**req,"profile":selected,"game":bool(self.game)})
            (self.folder/"heartbeat").touch()
            return True

    async def action(self,action,value="",appid=""):
        async with self.lock:
            self.require_beta()
            self.folder.mkdir(parents=True,exist_ok=True)
            cfg=self.config()
            record=guard.read(self.folder/"session.json",{})
            live=self.proc is not None and self.proc.poll() is None
            if not live and record.get("state","Disabled") not in ("Disabled","Recovery required"):
                await asyncio.to_thread(guard.recover,self.folder)
                record=guard.read(self.folder/"session.json",{})
            if action=="status":return await asyncio.to_thread(self.snapshot)
            if action in ("startup","signin"):
                if not guard.WINDOWS:raise ValueError("Windows sign-in only")
                import gaming_mode_startup as startup
                if action=="startup":
                    if value not in ("on","off"):raise ValueError("Invalid startup option")
                    if value=="on":
                        guard.write(self.folder/"sign-in.json",await asyncio.to_thread(startup.logon_id))
                    startup.configure(value=="on")
                    return self.snapshot()
                if live or not startup.inspect()["enabled"] or "Big Picture" not in session_type():
                    return self.snapshot()
                logon=await asyncio.to_thread(startup.logon_id)
                if guard.read(self.folder/"sign-in.json")==logon:return self.snapshot()
                guard.write(self.folder/"sign-in.json",logon)
                action="enable"
            if action in ("tile","console"):
                if action=="console" and (live or not guard.WINDOWS):raise ValueError("Exit Gaming Mode before configuring Console Lock.")
                if value not in ("on","off"):raise ValueError("Unknown option")
                cfg[action]=value=="on"
            elif action in ("profile","game","battery","ac"):
                if value not in (*guard.PLANS,"Custom",""):raise ValueError("Unknown profile")
                if action=="profile" and not value:raise ValueError("Choose a profile")
                if action=="game":
                    if not str(appid).isdigit() or not 0<int(appid)<2**64:raise ValueError("Select a running game")
                    if value:cfg["games"][str(appid)]=value
                    else:cfg["games"].pop(str(appid),None)
                else:cfg[action]=value
                if value=="Performance" and power_source()=="Battery":raise ValueError("Connect AC power before selecting Performance.")
            elif action=="enable":
                if live:return self.snapshot()
                if not interpreter():raise RuntimeError("An independent Python 3 installation is required for recovery.")
                if not self.snapshot()["supported"]:raise RuntimeError("Use the native performance controls available for this session.")
                if record.get("state","Disabled")!="Disabled":raise RuntimeError("Restore the previous session first.")
                selected=self.requested(cfg)
                if selected=="Performance" and power_source()=="Battery":raise ValueError("Connect AC power or choose another profile.")
                self.prepare()
                self.token=uuid.uuid4().hex
                (self.folder/"heartbeat").touch()
                guard.write(self.folder/"request.json",dict(id=self.token,profile=selected,console=cfg["console"],stop=False))
                with (self.folder/"guard.log").open("ab") as log:
                    self.proc=subprocess.Popen([interpreter(),str(self.folder/"gaming_mode_guard.py"),str(self.folder),"--session",self.token],
                        stdout=log,stderr=log,stdin=subprocess.DEVNULL,creationflags=subprocess.CREATE_NO_WINDOW if guard.WINDOWS else 0)
                for _ in range(100):
                    await asyncio.sleep(.1)
                    latest=guard.read(self.folder/"session.json",{})
                    if latest.get("id")==self.token and latest.get("state")=="Active":return self.snapshot()
                    if self.proc.poll() is not None:break
                await asyncio.to_thread(guard.recover,self.folder)
                raise RuntimeError(guard.read(self.folder/"session.json",{}).get("error") or "Session failed to start. See guard.log.")
            elif action=="restore":
                await asyncio.to_thread(guard.recover,self.folder)
                self.token=None
                self.game=""
                return self.snapshot()
            else:raise ValueError("Unknown Gaming Mode operation")
            guard.write(self.folder/"preferences.json",cfg)
            if live and action in ("profile","game","ac","battery"):
                req=guard.read(self.folder/"request.json",{})
                guard.write(self.folder/"request.json",{**req,"profile":self.requested(cfg)})
            return self.snapshot()
