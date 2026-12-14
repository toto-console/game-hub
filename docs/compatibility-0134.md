# Game Hub 0.13.4-beta.1 compatibility candidate

All four ZIPs are experimental. Stable and Beta in a filename refer to Steam's client branch. No Game Hub Stable release or automatic update is authorized. Keep the current published build for production. The release compatibility allowlist stays empty.

## Choose and install

Use Windows x64 or the shared SteamOS/Bazzite Linux x64 ZIP matching your Steam client branch. Verify the SHA-256 against the accompanying checksums. The source ZIP is for development only. Leave Decky Direct Updater automatic installation off. Confirm Decky opens in Big Picture or Gaming Mode before installing. Save a copy of your current plugin ZIP and the Game Base Social settings directory under your existing Decky home, including account data. Keep your Steam profile and local storage intact.

Use Decky developer settings to install from ZIP. Keep the same internal plugin identity and existing Decky installation. Avoid installing two copies. Restart Steam if the previous UI remains. Verify the plugin version and active account, Home, Control Center and saved preferences. Beta OS power controls are optional. Do not change Steam, Decky or OS channels for this test. On immutable systems use the existing user-managed Decky installation. No system image edits are required.

If anything fails, use Settings → Control Center → Export compatibility report and check whether Decky itself and the original Steam menu work. Restore your previous matching ZIP via Decky and restore backed-up settings only if needed with the plugin stopped. Do not uninstall first or delete account data. An installer can copy a wrong-platform ZIP even though Game Hub refuses to run it.

## Compatibility boundaries

Decky 3.3.1, 4.0.0-pre1 and pre2 are separate test targets. Game Hub uses the shared API 1.1.3 surface, Steam MenuStore and capability-based module lookup. No pre2 QAM patch slot is required. A missing Decky frontend prevents plugin startup. [Issue 1017](https://github.com/SteamDeckHomebrew/decky-loader/issues/1017) reports that symptom on SteamOS Main 3.11 build 20261119.1000. It does not establish failure on all Steam Stable systems. See [release notes](https://github.com/SteamDeckHomebrew/decky-loader/releases) and [upstream changes](https://github.com/SteamDeckHomebrew/decky-loader/compare/v3.3.1...v4.0.0-pre2).

All targets include the same card material, dock, activity and trophy UI, Home, Store, profile editor, social screens, artwork resolution, navigation and native sound integration. Availability depends on Steam services, account privacy, overlay windows, installed plugins and device capabilities. A running game can be raised when Steam exposes that capability. Activity details depend on actual presence. The Steam Beta package retains the existing experimental Gaming Mode session controls. Steam Stable does not enable OS plan changes. Windows notification helpers and Launch Curtain are Windows-only. Linux uses in-client notifications and Steam display controls. [Bazzite Gaming Mode](https://docs.bazzite.gg/Handheld_and_HTPC_edition/Steam_Gaming_Mode/) and desktop sessions require separate tests.

## Release checks

Run npm ci, npm run build, npm test, python -m unittest discover -s tests, node scripts/verify-compiled-platform.mjs, python scripts/package-public.py OUTPUT and python scripts/verify-platform-packages.py OUTPUT. Build with Node 22 or newer. Use a fresh output directory. The build stamp rejects missing, modified or extra source and theme inputs.

The candidate requires runtime testing on each loader, client and system before promotion. Record OS image, Steam build, Decky tag, package hash, GPU, display scaling and controller. Test fresh install, upgrade from each channel, restart Steam and OS, suspend and resume, uninstall and rollback in isolated settings. Compare both Deck LCD and OLED at 1280 × 800 plus external displays. Test Bazzite desktop and Gamescope separately. Verify Home transitions, game launch and return, automatic activities, MenuStore, all dock items, trophy and social cards, Store tabs and back, trailer playback, profile view and editor keyboard, authorized saves, Audio Loader single cues and native Steam access. Capture matching screenshots, memory and frame times during extended navigation. Check any flash against direct display and simultaneous Steam and desktop capture.
