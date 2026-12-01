# Game Hub: separate Steam Beta diagnostic

This is a diagnostic packet, not a Game Hub installer. It does not install the compatibility build. PR #2 and releases remain on hold pending real-client testing and approval.

## 1. Protect the working Stable computer

Run this packet on the separate tester's computer with Steam Beta and its existing Decky setup already configured. Do not switch the working Steam Stable computer to Beta. A second Windows account, Steam shortcut, or folder on the same installation is not an isolated Steam environment.

If the tester does not already have the separate Beta environment, stop and report that. Setting up Beta, Decky, or debugging changes the environment; this read-only packet does none of those things. A virtual machine can supply CSS evidence but cannot prove real controller or gameplay compatibility.

## 2. Record the versions without changing them

On the tester's machine, inspect Steam Settings > Interface > Client Beta Participation. Record the exact displayed selection; do not change it. Use Help > About Steam to record its build/version and build date. Do not confuse a game's Betas setting with the Steam client channel.

Also record Windows/Linux version, Decky Loader version, PlayHub version, and Game Hub version if installed. Record any enabled integrations. Write UNKNOWN if a version cannot be found; do not update software merely to collect it.

Official Steam channel instructions: https://help.steampowered.com/en/faqs/view/276C-85A0-C531-AFA3

## 3. Extract the packet

1. Save GameHub-Steam-Beta-Diagnostics.zip on the tester's computer.
2. Right-click it, choose Extract All, and extract into Documents\GameHub-Beta-Diagnostic.
3. Open the extracted folder containing START-HERE.md and the scripts folder. Do not place it in Steam, a plugin folder, or a settings folder.
4. Click File Explorer's address bar, type powershell, and press Enter. A normal PowerShell window opens in that folder. Administrator access is not required.
5. Enter:

   ```powershell
   node --version
   ```

Node.js 22 or newer is required. If Node is missing or older, stop and report that. Installing Node is a separate setup change, not part of the diagnostic. If the tester chooses to prepare their separate machine, the official source is https://nodejs.org/en/download. No npm install, execution-policy change, or downloaded installer script is needed for this packet.

## 4. Check that the existing diagnostic connection is available

With Steam running, open http://127.0.0.1:8080/json in the tester's browser. A text listing means the local debugging endpoint is reachable. Do not send that raw listing: it may contain page addresses.

If the page cannot connect, stop and report “Local diagnostic endpoint unavailable.” Do not add launch flags, enable debugging, change the firewall, or modify the Stable machine. We will arrange separate tester setup if needed.

## 5. Capture the Home screen

Open Steam's Big Picture interface on the tester's Beta machine and leave its Home screen visible. In the PowerShell window, enter:

```powershell
node .\scripts\capture-steam-ui.mjs beta-home
```

The terminal prints the full location of the saved report. It is always in the extracted packet's results folder, alongside START-HERE.md:

```text
GameHub-Beta-Diagnostic\results\beta-home.json
```

The report deliberately says UNCONFIRMED for Steam build and channel. Supply those manually from Step 2; the tool does not guess them.

## 6. Capture the other screens

Navigate normally to each available screen, then run its command. Record whether the visible page is native Steam or Game Hub. Do not install Game Hub to complete this initial diagnostic.

```powershell
node .\scripts\capture-steam-ui.mjs beta-library
node .\scripts\capture-steam-ui.mjs beta-store
node .\scripts\capture-steam-ui.mjs beta-profile
```

Run each command only while that named screen is visible. If a screen cannot open, record the steps and error instead. For a second capture use a new label, such as beta-home-2. Existing files are never overwritten.

This first phase does not require launching a game, restarting Steam, changing settings, or installing the candidate. Normal Steam navigation may update Steam's own navigation state; the collector does not alter it.

## 7. What the collector does and does not do

It connects only to the existing local debugging endpoint on port 8080 and evaluates a read-only inspection. It reads selected Decky CSS module keys, class strings, matching element counts and tag names, platform information, known plugin versions, and whether certain APIs exist. It does not call launch/install/navigation APIs, inject CSS, or change settings.

Its only filesystem writes are creating its own results folder and a new JSON report. It does not upload anything, capture chats, collect cookies or passwords, save full page text/HTML, or save the raw debugging target list.

The report is limited to the main Big Picture window. It is not a complete in-game overlay audit. Zero matches can mean a component was not mounted on that screen. Missing class roles do not identify their replacements automatically. Real Beta selector compatibility is not confirmed until these results are reviewed.

## 8. If something fails

- “node is not recognized”: record that Node is unavailable; stop.
- “Cannot find module”: open PowerShell from the extracted folder containing scripts, not from inside the ZIP.
- Connection refused or timeout: report endpoint unavailable; do not change Steam or firewall settings.
- “SharedJSContext unavailable”: confirm the tester's existing Big Picture interface is open, retry once with a new label, then send the error if it persists.
- “EEXIST”: the report already exists. Use a new label; keep the original.
- Access denied: extract to a normal writable Documents folder; do not run as administrator.
- Empty roles or false capabilities: send the report as-is. Do not edit it to look successful.
- Steam becomes unusable: stop and describe what happened. Do not reset settings or reinstall anything for this diagnostic.

## 9. Send results back

1. Copy TEST-RESULTS-TEMPLATE.txt into the results folder and fill it in using Notepad.
2. Include all generated JSON reports. Add optional screenshots showing relevant UI/errors, cropped to remove account names, chats, and personal information.
3. Right-click results and use Windows' Compress to ZIP file (or Send to > Compressed folder). Name it GameHub-Beta-Results.zip.
4. Send that ZIP back to the Game Hub owner, who can attach it in this conversation. Nothing is sent automatically.

Do not include Steam settings, credentials, full logs, or the raw localhost target listing. Review the reports before sharing.

After review we will identify selectors that match actual Beta DOM nodes, fix mismatches on the isolated compatibility branch, and prepare a separately controlled candidate test. Home, Control Center, full controller navigation, library, launching, exiting back to Game Hub, and native Steam recovery still require real-client acceptance. Unperformed tests remain UNTESTED. No merge or release until verification and owner approval.
