#!/usr/bin/env bash
# Downloads the Quran text and its metadata from the Tanzil Project, unchanged.
#
# Tanzil's terms (kept in each file's copyright block): verbatim copies only,
# the text may not be changed; name Tanzil Project as the source and link to
# tanzil.net in the app. The metadata (pages of the Madinah mushaf, juz, hizb
# quarters, sajdas) carries license="cc-by".
#
# The tafsir file is Tanzil's copy of التفسير الميسر (see below).
#
# Run by .github/workflows/quran-source.yml (the workspace cannot reach
# tanzil.net). scripts/quran/build.mjs then builds the bundled database.
set -euo pipefail
mkdir -p "$(dirname "$0")/source"
cd "$(dirname "$0")/source"
# Uthmani script, with pause marks, sajdah signs and tatweel (Tanzil's defaults),
# as XML so that the basmala of each sura stays a separate attribute.
curl -fsSL -o quran-uthmani.xml \
  'https://tanzil.net/pub/download/index.php?marks=true&sajdah=true&tatweel=true&quranType=uthmani&outType=xml&agree=true'
curl -fsSL -o quran-data.xml 'https://tanzil.net/res/text/metadata/quran-data.xml'
# التفسير الميسر (King Fahad Quran Complex) as Tanzil distributes it. Tanzil's
# terms for translations: "for non-commercial purposes only"; this app is free,
# with no ads or purchases. Copied unchanged, like the text.
curl -fsSL -o ar.muyassar.txt 'https://tanzil.net/trans/ar.muyassar'
# King Fahd Glorious Quran Printing Complex: the Hafs Uthmanic font v3.0 and the
# digitally signed Word copy of the full Quran text that matches it, from
# https://qurancomplex.gov.sa/fonts/hafs. Its licence: free to use, copy and
# distribute; no selling, modifying or reverse engineering. Kept unchanged, and
# checked against the SHA-256 the Complex publishes on that page.
curl -fsSL -o kfgqpc-hafs-3.0.zip 'https://qurancomplex.gov.sa/files/fonts/hafs-3.0.zip'
echo 'db6329e457b912e012160ec1eaa5cf15bd2116f47ea0f466a6c8951ea5f95c29  kfgqpc-hafs-3.0.zip' | sha256sum -c -
unzip -l kfgqpc-hafs-3.0.zip
grep -q 'Tanzil Quran Text (Uthmani, Version' quran-uthmani.xml
grep -q 'license="cc-by"' quran-data.xml
grep -q 'ID: ar.muyassar' ar.muyassar.txt
sha256sum quran-uthmani.xml quran-data.xml ar.muyassar.txt kfgqpc-hafs-3.0.zip
