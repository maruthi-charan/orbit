"""Check that the downloads offered inside Orbit match their source folders."""
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent


def verify(bundle, folder):
    sources = {p.name: p.read_bytes() for p in (ROOT / folder).iterdir() if p.is_file()}
    with ZipFile(ROOT / 'dist' / bundle) as archive:
        if sorted(archive.namelist()) != sorted(sources):
            raise ValueError(f'{bundle} has missing, extra or duplicated files')
        for name, content in sources.items():
            # Git can check out text files with different line endings on Windows.
            if archive.read(name).replace(b'\r\n', b'\n') != content.replace(b'\r\n', b'\n'):
                raise ValueError(f'{bundle} contains a stale copy of {name}')
    print(f'{bundle} matches {folder}/')


if __name__ == '__main__':
    verify('Orbit-Chrome.zip', 'extension')
    verify('Orbit-Desktop.zip', 'desktop')
