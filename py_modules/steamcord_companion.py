"""Install the bundled upstream Decky companion on first use."""
import hashlib
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import zipfile

DIGEST = '599ab775491d17c2ef831beed36e25dde68fd7d8399f604154e565abf4827cae'


CURTAIN_DIGEST = '03d10b29ca5f83e193943d0208e0441fc11a7b60741f1bf3f2af2c766373d6ef'

def install_companion(plugin_dir, settings_dir, *, name='Steamcord', directory='Steamcord', artifact='steamcord/Steamcord.zip', digest=DIGEST):
    root = Path(plugin_dir)
    plugins = root.parent
    marker = Path(settings_dir) / (name.lower().replace(' ', '-') + '-companion-installed')
    target = plugins / directory
    if marker.exists():
        # Only offer recovery for an intact bundled backend. Respect removal and
        # third-party replacements even when an old installation marker remains.
        manifest = target / 'plugin.json'
        backend = target / 'main.py'
        if not manifest.is_file() or not backend.is_file():
            return False
        with zipfile.ZipFile(root / 'third_party' / artifact) as bundle:
            return (manifest.read_bytes() == bundle.read(f'{directory}/plugin.json')
                    and backend.read_bytes() == bundle.read(f'{directory}/main.py'))
    created = False
    if not target.exists():
        # Decky installations can use a directory name different from the plugin name.
        import json
        for manifest in plugins.glob('*/plugin.json'):
            try:
                if json.loads(manifest.read_bytes()).get('name') == name:
                    break
            except (OSError, ValueError):
                continue
        else:
            archive = root / 'third_party' / artifact
            if hashlib.sha256(archive.read_bytes()).hexdigest() != digest:
                raise ValueError(f'Invalid {name} companion archive')
            with TemporaryDirectory(dir=plugins, prefix='.gamehub-install-') as staging:
                with zipfile.ZipFile(archive) as bundle:
                    bundle.extractall(staging)
                    for entry in bundle.infolist():
                        if not entry.is_dir() and entry.external_attr >> 16 & 0o111:
                            os.chmod(Path(staging) / entry.filename, 0o755)
                Path(staging, directory).rename(target)
                created = True
    marker.parent.mkdir(parents=True, exist_ok=True)
    marker.touch()
    return created
