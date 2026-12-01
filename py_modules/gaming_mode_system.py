import ctypes
import json
import os
import platform
import subprocess
from pathlib import Path
from ctypes import wintypes as w

# Only named discretionary desktop applications are offered for graceful closure.
APPS={"chrome.exe":"Chrome","msedge.exe":"Edge","firefox.exe":"Firefox","spotify.exe":"Spotify","notepad.exe":"Notepad"}


def windows_apps(operation="",pid=0):
    if os.name!="nt":return []
    u=ctypes.WinDLL("user32");k=ctypes.WinDLL("kernel32")
    k.OpenProcess.restype=w.HANDLE
    k.QueryFullProcessImageNameW.argtypes=[w.HANDLE,w.DWORD,w.LPWSTR,ctypes.POINTER(w.DWORD)]
    k.CloseHandle.argtypes=[w.HANDLE]
    rows={}
    callback=ctypes.WINFUNCTYPE(w.BOOL,w.HWND,w.LPARAM)
    @callback
    def visit(hwnd,_):
        if not u.IsWindowVisible(hwnd) or not u.GetWindowTextLengthW(hwnd):return True
        ident=w.DWORD()
        u.GetWindowThreadProcessId(hwnd,ctypes.byref(ident))
        handle=k.OpenProcess(0x1000,False,ident.value)
        if not handle:return True
        try:
            buf=ctypes.create_unicode_buffer(32768);size=w.DWORD(len(buf))
            if not k.QueryFullProcessImageNameW(handle,0,buf,ctypes.byref(size)):return True
            name=APPS.get(Path(buf.value).name.lower())
            if not name:return True
            rows[ident.value]={"pid":ident.value,"name":name}
            if ident.value==pid:
                if operation=="close":u.PostMessageW(hwnd,0x0010,0,0)
                elif operation=="switch":u.SetForegroundWindow(hwnd)
        finally:k.CloseHandle(handle)
        return True
    u.EnumWindows(visit,0)
    return list(rows.values())


def hardware():
    if os.name=="nt":
        script="""$ErrorActionPreference='Stop'
        $sys=Get-CimInstance Win32_ComputerSystem
        $win=Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion'
        [pscustomobject]@{cpu=(Get-CimInstance Win32_Processor|Select-Object -First 1 -ExpandProperty Name);
        gpu=@(Get-CimInstance Win32_VideoController|ForEach-Object {$_.Name});
        displays=@(Get-CimInstance Win32_VideoController|Where-Object {$_.CurrentHorizontalResolution}|ForEach-Object {"$($_.CurrentHorizontalResolution) x $($_.CurrentVerticalResolution) @ $($_.CurrentRefreshRate) Hz"});
        edition=$win.EditionID;version=$win.DisplayVersion;ram=[math]::Round($sys.TotalPhysicalMemory/1GB,1);
        device=$sys.PCSystemType} | ConvertTo-Json -Compress"""
        ps=Path(os.environ["SystemRoot"])/"System32/WindowsPowerShell/v1.0/powershell.exe"
        result=subprocess.run([str(ps),"-NoProfile","-NonInteractive","-Command",script],capture_output=True,
            timeout=15,creationflags=subprocess.CREATE_NO_WINDOW)
        if result.returncode:raise RuntimeError("Windows hardware inventory unavailable.")
        return json.loads(result.stdout)
    cpu=Path("/proc/cpuinfo").read_text()
    name=next((s.split(":",1)[1].strip() for s in cpu.splitlines() if s.startswith("model name")),platform.machine())
    osinfo=platform.freedesktop_os_release()
    return {"cpu":name,"edition":osinfo.get("PRETTY_NAME"),"gpu":[],"displays":[]}


def counters():
    if os.name=="nt":
        k=ctypes.windll.kernel32
        idle,kernel,user=(ctypes.c_uint64() for _ in range(3))
        if not k.GetSystemTimes(ctypes.byref(idle),ctypes.byref(kernel),ctypes.byref(user)):return {}
        class Memory(ctypes.Structure):
            _fields_=[("length",w.DWORD),("load",w.DWORD)]+[(name,ctypes.c_uint64) for name in
                ("total","available","page","freepage","virtual","freevirtual","extended")]
        m=Memory();m.length=ctypes.sizeof(m)
        k.GlobalMemoryStatusEx(ctypes.byref(m))
        return dict(total=kernel.value+user.value,idle=idle.value,used=round((m.total-m.available)/2**30,1),ram=round(m.total/2**30,1))
    cols=[int(x) for x in Path("/proc/stat").read_text().splitlines()[0].split()[1:9]]
    mem={l.split(":")[0]:int(l.split()[1]) for l in Path("/proc/meminfo").read_text().splitlines()}
    return dict(total=sum(cols),idle=sum(cols[3:5]),used=round((mem["MemTotal"]-mem["MemAvailable"])/2**20,1),ram=round(mem["MemTotal"]/2**20,1))
