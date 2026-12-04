"""Install the optional Game Hub notification bridge into Playhub Notifications 1.3.1."""
import json
import sys
from pathlib import Path

plugin = Path(sys.argv[1]).resolve()
manifest = json.loads((plugin / "package.json").read_text(encoding="utf-8"))
if (manifest["name"], manifest["version"]) != ("playhub-notifications", "1.3.1"):
    raise SystemExit("Expected Playhub Notifications 1.3.1")
bundle = plugin / "dist/index.js"
source = bundle.read_text(encoding="utf-8")


changes = {
    "            await emitNotification(payload);": """            const result = await emitNotification(payload);
            if (result?.queued) notifyGameHubDelivered(payload);""",
    'const hookKey = "__playhubNotificationsHookOwner";': '''function notifyGameHubDelivered(payload) {
    const {steam_notification_id, title, body, kind, image} = payload;
    window.dispatchEvent(new CustomEvent("game-hub:playhub-notice", {
        detail: {id: String(steam_notification_id || ""), title, body, kind, image}
    }));
}
const hookKey = "__playhubNotificationsHookOwner";''',
    "const owner = { cleanup: cleanupNotificationHook };": """const owner = { cleanup: cleanupNotificationHook, handlesSteamToasts: replacementActive };""",
}
if "notifyGameHubDelivered" in source:
    changes.clear()
if "createTrophyVerifier" not in source:
    helper = (Path(__file__).resolve().parents[1] / "src/trophy-notification.js").read_text(encoding="utf8").replace("export function", "function", 1)
    changes["function send(target, notification) {"] = helper + "\nconst verifyTrophy = createTrophyVerifier(id => window.SteamClient.Apps.GetMyAchievementsForApp(id));\nfunction send(target, notification) {"
    boundary = '        void (async () => {\n            if (payload.kind === "controller")'
    changes[boundary] = boundary.replace('            if', '            if (payload.kind === "achievement" && !await verifyTrophy(payload)) return;\n            if')
if "function steamcordNoticeAvatar" not in source:
    avatar_helper = (Path(__file__).resolve().parents[1] / "src/steamcord-notice-avatar.js").read_text(encoding="utf8").replace("export function", "function", 1)
    source = source.replace("function send(target, notification) {", avatar_helper + "\nfunction send(target, notification) {")
    boundary = '        const payload = makeDisplayPayload(String(target?.strTest || ""), raw, notification);'
    changes[boundary] = boundary + '\n        const callerAvatar = steamcordNoticeAvatar(directString(originalData, ["steamid_sender", "steamid"]) || raw.steamid_sender || raw.steamid, window.friendStore);\n        if (callerAvatar) payload.image = callerAvatar;'
for original, replacement in changes.items():
    if source.count(original) != 1:
        raise SystemExit("Unrecognized notification bundle")
    source = source.replace(original, replacement)
staged = bundle.with_suffix(".gamehub.tmp")
staged.write_text(source, encoding="utf-8")
staged.replace(bundle)
