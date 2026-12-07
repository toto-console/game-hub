"""Read controller power without probing disks or invoking external commands."""
import os
from pathlib import Path


def text(path):
    try:
        return path.read_text().strip()
    except (OSError, UnicodeError):
        return ""


def percent(value):
    try:
        number = int(value)
        return number if 0 <= number <= 100 else None
    except (TypeError, ValueError):
        return None


def is_deck(product):
    return product.strip().lower() in {"jupiter", "galileo", "steam deck", "steam deck oled"}


def linux_devices(sys=Path("/sys")):
    rows = []
    if is_deck(text(sys / "class/dmi/id/product_name")):
        supplies = sorted((sys / "class/power_supply").glob("*"))
        battery = next((p for p in supplies if text(p/"type") == "Battery" and text(p/"scope") != "Device" and p.name.startswith("BAT")), None)
        rows.append({"name": "Steam Deck", "deck": True, "percent": percent(text(battery/"capacity")) if battery else None})
    seen = set()
    for js in sorted((sys/"class/input").glob("js[0-9]*")):
        node = (js/"device").resolve()
        vendor, product = text(node/"id/vendor"), text(node/"id/product")
        if rows and rows[0].get("deck") and vendor == "28de" and product in {"1205","1206"}:
            continue
        if "virtual" in node.parts or node in seen:
            continue
        seen.add(node)
        bus = text(node/"id/bustype")
        power = None
        for parent in node.parents:
            if not (parent/"uevent").is_file() or "HID_ID=" not in text(parent/"uevent"):
                continue
            power = next(iter(sorted((parent/"power_supply").glob("*"))), None)
            break
        name = text(node/"name") or "Controller"
        wireless_receiver = any(word in name.lower() for word in ("wireless receiver", "dongle"))
        rows.append({"name": name, "index": int(js.name[2:])+1,
                     "wired": bus == "0003" and power is None and not wireless_receiver,
                     "percent": percent(text(power/"capacity")) if power else None,
                     "wireless": bus == "0005" or power is not None})
    return rows


def windows_devices():
    import ctypes
    import winreg
    rows = []
    try:
        with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"HARDWARE\DESCRIPTION\System\BIOS") as key:
            product = winreg.QueryValueEx(key, "SystemProductName")[0]
        if is_deck(product):
            from ctypes import wintypes
            class Power(ctypes.Structure):
                _fields_ = [(k, ctypes.c_ubyte) for k in ("ac","flags","percent","saver")] + [(k, wintypes.DWORD) for k in ("remaining","full")]
            state = Power()
            ok = ctypes.windll.kernel32.GetSystemPowerStatus(ctypes.byref(state))
            rows.append({"name":"Steam Deck","deck":True,"percent":percent(state.percent) if ok else None})
    except OSError:
        pass
    class Battery(ctypes.Structure):
        _fields_ = [("type", ctypes.c_ubyte), ("level", ctypes.c_ubyte)]
    try:
        api = ctypes.WinDLL("xinput1_4.dll")
        for index in range(4):
            state = Battery()
            if api.XInputGetBatteryInformation(index, 0, ctypes.byref(state)) or not state.type:
                continue
            level = ("Empty","Low","Medium","Full")[state.level] if state.type in (2,3) and state.level < 4 else None
            rows.append({"name":f"Controller {index+1}","index":index+1,"wired":state.type==1,"wireless":state.type in (2,3),"level":level})
    except (OSError, AttributeError):
        pass
    return rows


def snapshot():
    return windows_devices() if os.name == "nt" else linux_devices()
