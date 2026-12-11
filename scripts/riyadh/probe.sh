#!/usr/bin/env bash
# Samples of the candidate Riyadh as-Salihin sources, to pick one (not part of the app).
set -u
out="$1"; mkdir -p "$out"
UA="Mozilla/5.0 (Linux; Android 14) MuslimShieldProbe"
get() { curl -sL -A "$UA" --max-time 40 -o "$out/$1" -w "%{http_code} %{size_download} $2\n" "$2" >> "$out/index.txt"; }
get islamenc-home.html https://riyadh.islamenc.com/
get islamenc-ar-1.html https://riyadh.islamenc.com/ar/page/1
get islamenc-ar-4.html https://riyadh.islamenc.com/ar/page/4
get islamenc-ar-5.html https://riyadh.islamenc.com/ar/page/5
get islamenc-ar-6.html https://riyadh.islamenc.com/ar/page/6
get islamenc-ar-200.html https://riyadh.islamenc.com/ar/page/200
get islamenc-en-5.html https://riyadh.islamenc.com/en/page/5
get islamenc-id-5.html https://riyadh.islamenc.com/id/page/5
get islamenc-robots.txt https://riyadh.islamenc.com/robots.txt
get islamenc-sitemap.xml https://riyadh.islamenc.com/sitemap.xml
get islamenc-api.json https://riyadh.islamenc.com/api
get hadeethenc-api-langs.json https://hadeethenc.com/api/v1/languages
get islamhouse-riyadh.html "https://islamhouse.com/ar/books/2832427/"
get sunnah-riyad-1.html https://sunnah.com/riyadussalihin:1
get sunnah-riyad-book1.html https://sunnah.com/riyadussalihin/1
get wikisource.html "https://ar.wikisource.org/wiki/%D8%B1%D9%8A%D8%A7%D8%B6_%D8%A7%D9%84%D8%B5%D8%A7%D9%84%D8%AD%D9%8A%D9%86"
get tohed.html https://en.tohed.com/hadith/riyad-al-salihin/
get islamtics.html https://islamtics.com/hadith/riyad-as-salihin/
get dorar.html "https://dorar.net/hadith/search?q=%D8%B1%D9%8A%D8%A7%D8%B6+%D8%A7%D9%84%D8%B5%D8%A7%D9%84%D8%AD%D9%8A%D9%86"
get shamela.html https://shamela.ws/book/12775
cat "$out/index.txt"
