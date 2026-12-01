"""Session-scoped desktop focus recovery. Other application windows always pass through."""
import ctypes
from ctypes import wintypes as w
import os
from pathlib import Path


class ConsoleSession:
    def __init__(self):
        self.user=ctypes.WinDLL("user32",use_last_error=True)
        self.kernel=ctypes.WinDLL("kernel32",use_last_error=True)
        self.kernel.OpenProcess.restype=w.HANDLE
        self.kernel.QueryFullProcessImageNameW.argtypes=[w.HANDLE,w.DWORD,w.LPWSTR,ctypes.POINTER(w.DWORD)]
        self.kernel.CloseHandle.argtypes=[w.HANDLE]
        self.user.FindWindowW.restype=w.HWND
        self.user.GetForegroundWindow.restype=w.HWND
        self.window=self.user.FindWindowW(None,"Steam Big Picture Mode")
        if not self.window or not self.user.IsWindowVisible(self.window):
            raise RuntimeError("Open Steam Big Picture before enabling Console Lock.")
        pid=w.DWORD()
        self.user.GetWindowThreadProcessId(self.window,ctypes.byref(pid))
        handle=self.kernel.OpenProcess(0x1000,False,pid.value)
        buf=ctypes.create_unicode_buffer(32768)
        size=w.DWORD(len(buf))
        try:
            if not handle or not self.kernel.QueryFullProcessImageNameW(handle,0,buf,ctypes.byref(size)):
                raise RuntimeError("Cannot verify the Big Picture window owner.")
            if Path(buf.value).name.lower() not in ("steam.exe","steamwebhelper.exe"):
                raise RuntimeError("Unexpected Big Picture window owner.")
        finally:
            if handle:self.kernel.CloseHandle(handle)
        self.registered=False

    def start(self):
        # Ctrl+Alt+Shift+F10. RegisterHotKey reserves only this explicit exit.
        if not self.user.RegisterHotKey(None,0x4748,0x4007,0x79):
            raise RuntimeError("Emergency shortcut is unavailable. Console Lock is off.")
        self.registered=True

    def tick(self,game_running):
        msg=w.MSG()
        if self.user.PeekMessageW(ctypes.byref(msg),None,0x0312,0x0312,1):
            return False
        if not self.user.IsWindow(self.window):
            return False
        if not game_running:
            name=ctypes.create_unicode_buffer(128)
            self.user.GetClassNameW(self.user.GetForegroundWindow(),name,len(name))
            if name.value in ("Progman","WorkerW","Shell_TrayWnd"):
                self.user.SetForegroundWindow(self.window)
        return True

    def close(self):
        if self.registered:
            self.user.UnregisterHotKey(None,0x4748)
