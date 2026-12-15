#!/usr/bin/env python3
"""Packs each riwaya built by `mushaf.py <riwaya>` for download inside the app
(Mohamed, 15 Dec: Hafs stays in the app, the other six download when chosen).

One zip per riwaya, stored (not compressed, so the app can read it simply) in
scripts/quran/riwayat/dist/: mushaf.json, suras.json and the Complex's font file
as it comes, plus manifest.json with each file's SHA-256. index.json lists every
pack with its size and SHA-256: the app ships that list and checks a pack against
it after downloading, and each file against the manifest after unpacking.

Run: python3 scripts/quran/pack-riwayat.py
"""
import hashlib, json, os, sys, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from mushaf import RIWAYAT  # noqa: E402

PACK_VERSION = 1
OUT = os.path.join(HERE, 'riwayat', 'dist')


def sha(data):
    return hashlib.sha256(data).hexdigest()


def main():
    os.makedirs(OUT, exist_ok=True)
    index = []
    for rid, (rel, src_sha, _folder, name, total) in RIWAYAT.items():
        if rid == 'hafs':
            continue
        d = os.path.join(HERE, 'riwayat', rid)
        files = {'mushaf.json': None, 'suras.json': None, f'{name}.ttf': None}
        for f in files:
            p = os.path.join(d, f)
            if not os.path.exists(p):
                sys.exit(f'{rid}: {f} missing; run python3 scripts/quran/mushaf.py {rid}')
            files[f] = open(p, 'rb').read()
        manifest = {
            'id': rid, 'version': PACK_VERSION, 'ayahs': total, 'font': f'{name}.ttf',
            'source': {'file': os.path.basename(rel), 'sha256': src_sha, 'by': 'King Fahd Glorious Quran Printing Complex'},
            'files': {f: sha(b) for f, b in files.items()},
        }
        path = os.path.join(OUT, f'riwaya-{rid}-v{PACK_VERSION}.zip')
        with zipfile.ZipFile(path, 'w', zipfile.ZIP_STORED) as z:
            for f, b in sorted(files.items()):
                info = zipfile.ZipInfo(f, date_time=(2026, 12, 15, 0, 0, 0))
                z.writestr(info, b)
            info = zipfile.ZipInfo('manifest.json', date_time=(2026, 12, 15, 0, 0, 0))
            z.writestr(info, json.dumps(manifest, ensure_ascii=False, indent=1))
        data = open(path, 'rb').read()
        index.append({'id': rid, 'version': PACK_VERSION, 'file': os.path.basename(path), 'bytes': len(data), 'sha256': sha(data)})
        print(f'{os.path.basename(path)}: {len(data) / 1e6:.2f} MB, sha256 {sha(data)}')
    open(os.path.join(OUT, 'index.json'), 'w').write(json.dumps(index, indent=1) + '\n')


if __name__ == '__main__':
    main()
