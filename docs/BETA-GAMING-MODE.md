# Game Hub Beta Gaming Mode

Open Control Center → Settings → Gaming Mode. Enable Gaming Mode applies the selected system power plan for the current session. Console Lock and the Control Center shortcut are separate opt-ins. Console Lock attempts to return desktop or taskbar focus to Big Picture. Ordinary Windows shortcuts, applications and sign-in remain accessible.

## Verification checklist

| Result | Test |
| --- | --- |
| Passed on Windows 11 Home 25H2 | Activated Balanced from the live Beta settings and confirmed the plan with powercfg. A scripted Ctrl+Alt+Shift+F10 exited Console Lock and restored High performance. |
| Passed | Tested a lost frontend heartbeat, a terminated disposable guard and a failed activation. All three ended with the original OS plan active. Four recovery tests also cover interrupted writes, external power changes, retrying failed restoration, and rejecting Stable. |
| Passed | Tomb Raider launched through Steam. On exit, Steam returned to the Game Hub post-game route for app 203160. |
| Partial | Steam launched the Super Smash Bros. Ultimate shortcut. Game Hub reported Game running for app 2712390404. At the first check after requesting exit Steam still listed the game. The next live check found no running games and showed /game-hub/home. The immediate post-game route was unconfirmed. |
| Measured | Four 3.5-second Big Picture samples on the same PC recorded 5.0 ms median and 5.1 ms 95th-percentile animation-frame intervals with Gaming Mode on and off. In-game FPS, latency and energy consumption remain unmeasured. |
| Tested in the live UI | Control Center entry, consent, active profile and dashboard. The dashboard reported i7-9700F, GTX 1660 SUPER and the 2560 × 1440 display at 199 Hz. CPU and system memory readings were available. |
| Pending hardware verification | Physical controller focus, launcher handoff, actual Windows sign-in, SteamOS and Bazzite. The local Linux Beta archive passed package validation only. |
| Pending | Dedicated shell, remote-play testing, in-game frame-time benchmarks and per-game scheduling beyond power profiles. |

## Recovery and rollback

1. Use Exit Gaming Mode in Control Center. A locked session also accepts Ctrl+Alt+Shift+F10. Loss of the frontend heartbeat triggers recovery after 45 seconds.
2. If Steam or Decky is unavailable, run **Recover Gaming Mode.cmd** in the Beta Decky settings directory under **game-base-social/gaming-mode**. It runs the standalone recovery worker and uses the saved session journal. Check the resulting plan with **powercfg /getactivescheme**.
3. If the worker is unavailable, read the **original** GUID in **session.json**. On Windows, run **powercfg /setactive ORIGINAL-GUID** after substituting that recorded value. Preserve a newer power plan if you selected it deliberately after the session started.
4. For plugin rollback, turn off Start in Gaming Mode if you enabled it and exit the session. Stop the isolated Beta loader. Expand **work/gaming-mode-pre-beta.zip** into its **isolated-home/plugins** folder and restart that loader. The backup contains the game-base-social directory. Keep the separate settings and recovery files. If Steam is unavailable, disable the **Game Hub Beta Big Picture** entry in Windows Startup.
5. For a physical-controller check, open Gaming Mode with the D-pad, select a profile, confirm activation, enter and exit a game, then select Exit Gaming Mode. Check that focus returns to the expected Game Hub screen and that Windows shows the original plan.

## Compatibility and implementation

The Windows session uses installed power plans and requires a standalone Python 3 interpreter under Program Files for independent recovery. Background-app closure uses a normal Windows close request following confirmation. The optional current-user startup handoff requires registered Steam and Decky startup. It was left disabled in testing. The Beta update did not install anything into Steam Stable.

On Linux the adapter checks Gamescope and the active local session. In a detected native session, the interface links to Steam performance controls. On a supported desktop, the adapter requires powerprofilesctl, an available profile and permission to select it. Native TDP, frame limiting, GPU clocks and game-specific FPS improvements require device testing. No dedicated shell was installed.

The backend is in main.py and py_modules/gaming_mode*.py. The frontend lives in src/GamingModeSettings.tsx and src/gaming-session.ts, integrated through CenterSettings.tsx, ControlCenter.tsx and index.tsx. The package channel gate is in scripts/package-public.py. Recovery tests live in tests/test_gaming_mode_recovery.py. Screenshots, timing data and the isolated recovery test are under work/gaming-mode-evidence in the workspace.

The research used [Playhub](https://github.com/LoZazaMastro/Playhub), [Gaming Mode](https://github.com/LoZazaMastro/Gaming-Mode), [Microsoft Keyboard Filter](https://learn.microsoft.com/windows/configuration/keyboard-filter/), [Valve Gamescope](https://github.com/ValveSoftware/gamescope) and [Feral GameMode](https://github.com/FeralInteractive/gamemode). The new recovery worker and interface use original project code. No upstream binaries from these projects were added for this feature.
