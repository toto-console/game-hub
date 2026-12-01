"""Forward a Guide press while the supported Windows game owns the foreground."""
import asyncio
import ctypes
import os
from ctypes import wintypes as w


class GamepadState(ctypes.Structure):
    _fields_ = [("packet", w.DWORD), ("buttons", w.WORD),
                ("triggers", ctypes.c_ubyte * 2), ("sticks", ctypes.c_short * 4)]


class WindowsGuide:
    def __init__(self):
        self.user = ctypes.WinDLL("user32")
        self.kernel = ctypes.WinDLL("kernel32")
        self.user.GetForegroundWindow.restype = w.HWND
        self.user.GetWindowThreadProcessId.argtypes = [w.HWND, ctypes.POINTER(w.DWORD)]
        self.kernel.OpenProcess.argtypes = [w.DWORD, w.BOOL, w.DWORD]
        self.kernel.OpenProcess.restype = w.HANDLE
        self.kernel.CloseHandle.argtypes = [w.HANDLE]
        self.kernel.QueryFullProcessImageNameW.argtypes = [w.HANDLE, w.DWORD, w.LPWSTR, ctypes.POINTER(w.DWORD)]
        # GetStateEx includes the Guide bit omitted by the standard XInputGetState.
        self.state = ctypes.WinDLL("xinput1_4.dll", winmode=0x800)[100]
        self.state.argtypes = [w.DWORD, ctypes.POINTER(GamepadState)]
        self.state.restype = w.DWORD
        self.last_window = None
        self.is_supported_game = False

    def foreground_player(self):
        hwnd = self.user.GetForegroundWindow()
        pid = w.DWORD()
        if not hwnd or not self.user.GetWindowThreadProcessId(hwnd, ctypes.byref(pid)):
            self.last_window = None
            return False
        identity = (hwnd, pid.value)
        if identity != self.last_window:
            self.last_window = identity
            self.is_supported_game = False
            handle = self.kernel.OpenProcess(0x1000, False, pid.value)
            if handle:
                try:
                    path = ctypes.create_unicode_buffer(32768)
                    size = w.DWORD(len(path))
                    if self.kernel.QueryFullProcessImageNameW(handle, 0, path, ctypes.byref(size)):
                        self.is_supported_game = os.path.basename(path.value).lower() in ("robloxplayerbeta.exe", "fortniteclient-win64-shipping.exe")
                finally:
                    self.kernel.CloseHandle(handle)
        return self.is_supported_game

    def guide_down(self):
        state = GamepadState()
        return any(self.state(slot, ctypes.byref(state)) == 0 and state.buttons & 0x0400
                   for slot in range(4))


async def watch_guide(reader, emit):
    pressed = False
    while True:
        if reader.foreground_player():
            down = reader.guide_down()
            if down and not pressed:
                await emit("desktop_game_guide")
            pressed = down
            await asyncio.sleep(0.025)
        else:
            pressed = False
            await asyncio.sleep(0.2)
