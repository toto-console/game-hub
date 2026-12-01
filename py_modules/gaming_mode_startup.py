"""Opt-in Windows sign-in handoff. Steam and Decky keep their existing startup entries."""
from pathlib import Path
import os
import re
import subprocess
import winreg

RUN = r"Software\Microsoft\Windows\CurrentVersion\Run"
ENTRY = "Game Hub Beta Big Picture"


def steam_command():
    with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Valve\Steam") as key:
        exe = Path(winreg.QueryValueEx(key, "SteamExe")[0]).resolve(strict=True)
    if exe.name.lower() != "steam.exe":
        raise ValueError("Steam installation could not be confirmed.")
    return subprocess.list2cmdline([str(exe), "steam://open/bigpicture"])


def inspect():
    try:
        command = steam_command()
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, RUN) as key:
            try:
                value = winreg.QueryValueEx(key, ENTRY)[0]
            except FileNotFoundError:
                value = None
            try:
                loader = bool(winreg.QueryValueEx(key, "DeckyLoader")[0])
            except FileNotFoundError:
                loader = False
        return {"available": loader and value in (None, command), "enabled": value == command}
    except (OSError, ValueError):
        return {"available": False, "enabled": False}


def configure(on):
    command = steam_command()
    with winreg.OpenKey(winreg.HKEY_CURRENT_USER, RUN, 0, winreg.KEY_QUERY_VALUE | winreg.KEY_SET_VALUE) as key:
        try:
            value = winreg.QueryValueEx(key, ENTRY)[0]
        except FileNotFoundError:
            value = None
        if value not in (None, command):
            raise ValueError("A different startup entry already uses this name.")
        if on:
            if not inspect()["available"]:
                raise ValueError("Configure Decky Loader startup first.")
            winreg.SetValueEx(key, ENTRY, 0, winreg.REG_SZ, command)
        elif value:
            winreg.DeleteValue(key, ENTRY)


def logon_id():
    exe = Path(os.environ["SystemRoot"])/"System32/whoami.exe"
    data = subprocess.check_output([str(exe), "/logonid"], timeout=4,creationflags=subprocess.CREATE_NO_WINDOW)
    match = re.search(rb"S-1-5-5-\d+-\d+", data, re.I)
    if not match:
        raise RuntimeError("Windows sign-in session ID unavailable.")
    return match.group().decode()
