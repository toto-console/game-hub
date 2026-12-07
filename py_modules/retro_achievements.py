"""RetroAchievements read-only client. Keep API keys in account-specific backend files."""
import json
import os
import re
import tempfile
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen


def credential_path(directory, account):
    if not isinstance(account, str) or not re.fullmatch(r"7656119\d{10}", account):
        raise ValueError("Steam account unavailable")
    return Path(directory) / ("retro-account-" + account + ".json")


def request(endpoint, params):
    query = urlencode(params)
    url = "https://retroachievements.org/API/" + endpoint + "?" + query
    try:
        with urlopen(Request(url, headers={"User-Agent": "GameHub/RetroAchievements"}), timeout=12) as response:
            data = json.loads(response.read(8 * 1024 * 1024 + 1))
        if not isinstance(data, dict) or data.get("Error"):
            raise ValueError()
        return data
    except Exception:
        raise RuntimeError("RetroAchievements request failed. Check the connection and Web API key.") from None


def connect(directory, account, username, key):
    path = credential_path(directory, account)
    if not isinstance(username, str) or not re.fullmatch(r"[\w.-]{1,64}", username) or not isinstance(key,str) or not re.fullmatch(r"[A-Za-z0-9]{8,128}",key):
        raise ValueError("Enter your RetroAchievements username and Web API key.")
    if not isinstance(request("API_GetUserCompletionProgress.php", {"u":username,"y":key,"c":1,"o":0}).get("Results"), list):
        raise ValueError("Could not verify the RetroAchievements account.")
    path.parent.mkdir(parents=True,exist_ok=True)
    fd, temporary = tempfile.mkstemp(dir=path.parent)
    try:
        with os.fdopen(fd,"w",encoding="utf-8") as stream:
            json.dump({"username":username,"key":key},stream)
        os.replace(temporary,path)
    finally:
        Path(temporary).unlink(missing_ok=True)
    return True


def query(directory, account, operation, number):
    path = credential_path(directory, account)
    if operation == "disconnect":
        path.unlink(missing_ok=True)
        return True
    if not path.exists():
        return None
    data = json.loads(path.read_text(encoding="utf-8"))
    if operation == "identity":
        return data["username"]
    if type(number) is not int or number < 0 or number > 2147483647:
        raise ValueError("Invalid RetroAchievements identifier")
    params = {"u":data["username"],"y":data["key"]}
    if operation == "collection":
        return request("API_GetUserCompletionProgress.php",dict(params,c=500,o=number))
    if operation == "game" and number:
        return request("API_GetGameInfoAndUserProgress.php",dict(params,g=number,a=1))
    raise ValueError("Unknown RetroAchievements operation")
