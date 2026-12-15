#!/usr/bin/env bash
# Downloads the King Fahd Glorious Quran Printing Complex's files for six more
# riwayat, unchanged: each zip holds the riwaya's font and the digitally signed
# Word copy of its full mushaf text (604 pages, line by line), like the Hafs zip
# that fetch.sh gets. Every file is checked against its SHA-256 and the script
# fails on any difference. The zips are not committed: the riwayat workflow keeps
# them as a job artifact and builds the download packs from them.
#
# Licence (EULA inside each font): free to use, copy and distribute; no selling,
# modifying, translating or reverse engineering. The Complex's copyright policy
# allows the digital copy free of charge in software and apps:
# https://web.archive.org/web/20240518045023/https://dm.qurancomplex.gov.sa/copyright/
# The fonts are shipped exactly as they come (no subsetting, no conversion).
set -euo pipefail
OUT="${1:-$(dirname "$0")/source/riwayat}"
mkdir -p "$OUT"
cd "$OUT"
fetch() { # name url sha256
  curl -fsSL --retry 3 -o "$1" "$2"
  echo "$3  $1" | sha256sum -c -
  unzip -l "$1"
}
fetch kfgqpc-shubah-3.0.zip 'https://qurancomplex.gov.sa/files/fonts/shubah-3.0.zip' cc65fec3a9f5cd3f16d1369686183b19cfa7dd2d46f551e9933c5aa6d00f3e59
fetch kfgqpc-warsh-3.0.zip  'https://qurancomplex.gov.sa/files/fonts/warsh-3.0.zip'  e5d46d18336b16eb8d8e3a2585ed5cb7fe9c91b9149a43d7b319069c43fb0777
fetch kfgqpc-qalun-3.0.zip  'https://qurancomplex.gov.sa/files/fonts/qalun-3.0.zip'  db8b4aa65797431af98fed3cfb5ed9b402c2f6adef3dbf631dc277f9e7884bae
fetch kfgqpc-duri-2.0.zip   'https://qurancomplex.gov.sa/files/fonts/duri-2.0.zip'   89fe6773ada1a8c153d24005453fa8c183bc33919887664c102e5a9c9c2c5e67
fetch kfgqpc-susi-3.0.zip   'https://qurancomplex.gov.sa/files/fonts/susi-3.0.zip'   18adbe3965b2836b88802e50f385cad244e3327fbc860d2e3a2cb4b29126acfb
fetch kfgqpc-bazzi-3.0.zip  'https://qurancomplex.gov.sa/files/fonts/bazzi-3.0.zip'  2fba9493fc4d199a6de44566a7e9cea009a421df48d48499daefa10596be5340
sha256sum kfgqpc-*.zip
