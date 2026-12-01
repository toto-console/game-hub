"""Standalone Game Hub power session. Runs as the interactive user, outside Decky."""
import argparse
import contextlib
import ctypes
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time
import uuid

WINDOWS = sys.platform == "win32"
PLANS = {"Balanced": "381b4222-f694-41f0-9685-ff5bb260df2e",
         "Performance": "8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c",
         "Power Saving": "a1841308-3541-4fab-bc81-f71556f20b4a"}
GUID = re.compile(r"\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b", re.I)
LINUX_PLANS = dict(zip(PLANS, ("balanced", "performance", "power-saver")))


def read(path, default=None):
    try:
        return json.loads(path.read_text(encoding="utf8"))
    except FileNotFoundError:
        return default


def write(path, value):
    tmp = path.with_name(path.name + "." + uuid.uuid4().hex + ".tmp")
    with tmp.open("w", encoding="utf8") as file:
        json.dump(value, file)
        file.flush()
        os.fsync(file.fileno())
    os.replace(tmp, path)


def command(*args):
    program = (str(Path(os.environ["SystemRoot"]) / "System32/powercfg.exe") if WINDOWS
               else "/usr/bin/powerprofilesctl")
    result = subprocess.run([program, *args], capture_output=True, timeout=8,
                            creationflags=subprocess.CREATE_NO_WINDOW if WINDOWS else 0)
    if result.returncode:
        raise RuntimeError(result.stderr.decode(errors="replace").strip() or "Power service declined the request.")
    return result.stdout.decode(errors="replace")


def gamescope():
    names = [os.environ.get(k, "") for k in ("XDG_CURRENT_DESKTOP","DESKTOP_SESSION","XDG_SESSION_DESKTOP")]
    # Decky's service may have a different environment from the foreground login.
    seat = Path("/run/systemd/seats/seat0")
    try:
        active = re.search(r"^ACTIVE=(\w+)$", seat.read_text(), re.M)
        if active:
            session = (Path("/run/systemd/sessions") / active[1]).read_text()
            names.extend(re.findall(r"^(?:DESKTOP|SERVICE)=(.*)$", session, re.M))
    except (FileNotFoundError, PermissionError):
        pass
    return "gamescope" in " ".join(names).lower() or os.getenv("SteamOSGameMode") == "1"


def plans():
    if WINDOWS:
        ids = {s.lower() for s in GUID.findall(command("/list"))}
        return {k:v for k,v in PLANS.items() if v in ids}
    if gamescope() or not Path("/usr/bin/powerprofilesctl").is_file():
        return {}
    names = set(re.findall(r"^\s*\*?\s*(balanced|performance|power-saver):", command("list"), re.M))
    return {k:v for k,v in LINUX_PLANS.items() if v in names}


def current():
    if WINDOWS:
        match = GUID.search(command("/getactivescheme"))
        if not match:
            raise RuntimeError("Cannot read the current power scheme.")
        return match.group().lower()
    return command("get").strip()


def select(value):
    if WINDOWS and not GUID.fullmatch(value) or not WINDOWS and value not in LINUX_PLANS.values():
        raise ValueError("Invalid saved power configuration")
    command("/setactive" if WINDOWS else "set", value)
    if current() != value:
        raise RuntimeError("Power service did not confirm the requested profile.")


@contextlib.contextmanager
def exclusive(folder):
    with (folder / "session.lock").open("a+b") as lock:
        lock.seek(0)
        if WINDOWS:
            import msvcrt
            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        yield


def restore(folder, record):
    if not record or record.get("state")=="Disabled":
        return
    record["state"]="Restoring"
    write(folder/"session.json",record)
    try:
        observed=current()
        if observed==record["original"]:
            result="Original setting already active."
        elif observed in (record.get("applied"),record.get("pending")):
            select(record["original"])
            result="Original power configuration restored."
        else:
            result="Power configuration changed outside Game Hub. Kept your change."
        record.update(state="Disabled",restoration=result)
    except Exception as error:
        record.update(state="Recovery required",restoration=str(error))
    write(folder/"session.json",record)


def run(folder, token):
    journal=folder/"session.json"
    with exclusive(folder):
        old=read(journal)
        restore(folder,old)
        if old and old["state"]=="Recovery required":
            raise RuntimeError(old["restoration"])
        request=read(folder/"request.json",{})
        if request.get("id")!=token or request.get("stop"):
            return
        original=current()
        record=dict(schema=1,id=token,state="Activating",original=original,applied=original,
                    pending=None,profile="",permissions="Current user",restoration="Pending")
        write(journal,record)
        console=None
        try:
            available=plans()
            if request.get("console"):
                from gaming_mode_console import ConsoleSession
                console=ConsoleSession()
                console.start()
                record["console"]=True
            while True:
                request=read(folder/"request.json",{})
                if (request.get("id")!=token or request.get("stop") or
                    time.time()-(folder/"heartbeat").stat().st_mtime>45):
                    break
                if request["profile"]!=record["profile"]:
                    target=original if request["profile"]=="Custom" else available[request["profile"]]
                    if current()!=record["applied"]:
                        break
                    record.update(state="Activating",pending=target)
                    write(journal,record)
                    if current()!=target:
                        select(target)
                    record.update(state="Active",applied=target,pending=None,profile=request["profile"])
                    write(journal,record)
                if console and not console.tick(request.get("game",False)):
                    break
                time.sleep(.4)
        except Exception as error:
            record["error"]=str(error)
        finally:
            if console:console.close()
            record["console"]=False
            restore(folder,record)


def recover(folder):
    request=read(folder/"request.json",{})
    write(folder/"request.json",{**request,"stop":True})
    for _ in range(50):
        try:
            with exclusive(folder):
                restore(folder,read(folder/"session.json"))
                final=read(folder/"session.json",{})
                if final.get("state","Disabled")!="Disabled":
                    raise RuntimeError(final.get("restoration"))
                return
        except (BlockingIOError,PermissionError,OSError) as error:
            if getattr(error,"errno",None) not in (11,13,36):
                raise
            time.sleep(.2)
    raise RuntimeError("Recovery is busy. Retry after the current power operation finishes.")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("folder",type=Path)
    parser.add_argument("--recover",action="store_true")
    parser.add_argument("--session")
    args=parser.parse_args()
    if args.recover:
        recover(args.folder)
    elif args.session:
        run(args.folder,args.session)
