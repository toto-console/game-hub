"""Install the bundled upstream Decky companion on first use."""
import hashlib
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import zipfile

DIGEST = '599ab775491d17c2ef831beed36e25dde68fd7d8399f604154e565abf4827cae'


def install_companion(plugin_dir, settings_dir):
    root = Path(plugin_dir)
    plugins = root.parent
    marker = Path(settings_dir) / 'steamcord-companion-installed'
    target = plugins / 'Steamcord'
    if marker.exists():
        # Only offer recovery for an intact bundled backend. Respect removal and
        # third-party replacements even when an old installation marker remains.
        manifest = target / 'plugin.json'
        backend = target / 'main.py'
        if not manifest.is_file() or not backend.is_file():
            return False
        with zipfile.ZipFile(root / 'third_party/steamcord/Steamcord.zip') as bundle:
            return (manifest.read_bytes() == bundle.read('Steamcord/plugin.json')
                    and backend.read_bytes() == bundle.read('Steamcord/main.py'))
    created = False
    if not target.exists():
        # Decky installations can use a directory name different from the plugin name.
        import json
        for manifest in plugins.glob('*/plugin.json'):
            try:
                if json.loads(manifest.read_bytes()).get('name') == 'Steamcord':
                    break
            except (OSError, ValueError):
                continue
        else:
            archive = root / 'third_party/steamcord/Steamcord.zip'
            if hashlib.sha256(archive.read_bytes()).hexdigest() != DIGEST:
                raise ValueError('Invalid Steamcord companion archive')
            with TemporaryDirectory(dir=plugins, prefix='.steamcord-install-') as staging:
                with zipfile.ZipFile(archive) as bundle:
                    bundle.extractall(staging)
                    for entry in bundle.infolist():
                        if not entry.is_dir() and entry.external_attr >> 16 & 0o111:
                            os.chmod(Path(staging) / entry.filename, 0o755)
                Path(staging, 'Steamcord').rename(target)
                created = True
    marker.parent.mkdir(parents=True, exist_ok=True)
    marker.touch()
    return created
