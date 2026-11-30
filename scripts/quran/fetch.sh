#!/usr/bin/env bash
# Downloads the Quran text and its metadata from the Tanzil Project, unchanged.
#
# Tanzil's terms (kept in each file's copyright block): verbatim copies only,
# the text may not be changed; name Tanzil Project as the source and link to
# tanzil.net in the app. The metadata (pages of the Madinah mushaf, juz, hizb
# quarters, sajdas) carries license="cc-by".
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
grep -q 'Tanzil Quran Text (Uthmani, Version' quran-uthmani.xml
grep -q 'license="cc-by"' quran-data.xml
sha256sum quran-uthmani.xml quran-data.xml
