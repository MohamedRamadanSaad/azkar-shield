#!/usr/bin/env python3
"""
Builds src/data/hisn.ur.ts: the Urdu of حصن المسلم for the chapters and adhkar of src/data/hisn.ts.

Source: «حصن المسلم 4.0» in Urdu, Islamic content encyclopedia (IslamHouse.com), book 12306, read from
https://cnt.islamhouse.com/api/v1/books/page-data/12306?page_number=N&transes=ur (N = 1..14), 26 Dec 2026, kept here
as source-ur.json: [tag, Arabic, Urdu].

Each dhikr takes the Urdu standing beside the same Arabic in the book, never by its number alone: the two
editions number their chapters one apart after 28. The words are the encyclopedia's own; only the note numbers
«[12]» and the running numbers before a dhikr are left out, and the notes themselves become its reference.
A dhikr with no match is printed and stays without Urdu.

Three things are not taken as they stand:
- The suras of protection: the book's Urdu of al-Ikhlas dropped a «نہ», which turns its meaning round («اس کی کوئی
  اولاد ہے»). Every place that holds the three suras takes them from the translation of Muhammad Junagarhi
  (QuranEnc.com, urdu_junagarhi 1.1.3), the one the app shows in the mushaf.
- What the Islamic review of 26 Dec 2026 found (FIX, WORDS): slips of the pen that broke a meaning («معبود نبرحق ہیں ہے»),
  a dhikr that stood under the words of another, and paragraphs of several adhkar divided one by one.
- The evening: the book gives the morning wording and says beside it what changes in the evening. EVENING holds
  the same wording with that change made, for the chapter of the evening.
"""
import difflib
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(os.path.dirname(os.path.dirname(HERE)), 'src', 'data')
MARK = '(?:\\[[0-9۰-۹]+\\])'


def norm(x: str) -> str:
    x = re.sub('[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]', '', x)
    x = re.sub('[إأآٱا]', 'ا', x).replace('ى', 'ي').replace('ة', 'ه').replace('ؤ', 'و').replace('ئ', 'ي')
    x = re.sub(r'\s+', ' ', re.sub('[^\u0621-\u064a ]', '', x))
    # «ﷺ» in one edition is written out in the other.
    return re.sub(r'\s+', ' ', x.replace('صلي الله عليه وسلم', '')).strip()


def split(text: str) -> tuple:
    """The words and their notes: the notes open at the second «[n]» of the first number."""
    text = re.sub(r'\s+', ' ', text).strip()
    first = re.search(r'\[([0-9۰-۹]+)\]', text)
    at = -1
    if first:
        for m in re.finditer(r'\[([0-9۰-۹]+)\]', text):
            if m.start() > first.start() and m[1] == first[1]:
                at = m.start()
                break
    body, notes = (text, '') if at < 0 else (text[:at], text[at:])
    clean = lambda s: re.sub(r'\s+([۔،؛:])', r'\1', re.sub(r'\s+', ' ', re.sub(MARK, ' ', s))).strip()  # noqa: E731
    body = re.sub(r'^\s*[0-9۰-۹]+\s*[-ـ.)]+\s*(?:\([0-9۰-۹]+\)\s*)?', '', clean(body))
    return body.strip(' ۔') + ('۔' if body.strip().endswith('۔') else ''), clean(notes)


with open(os.path.join(DATA, 'hisn.ts'), encoding='utf-8') as f:
    s = f.read()
mark = 'readonly HisnChapter[] = '
OURS = json.loads(s[s.index(mark) + len(mark):].rstrip().rstrip(';'))
with open(os.path.join(HERE, 'source-ur.json'), encoding='utf-8') as f:
    RAW = json.load(f)

book = []
for tag, ar, ur in RAW:
    m = re.match(r'\s*(\d+)\s*[.-]', ar)
    if tag != 'p' and m:
        book.append({'title': norm(ar), 'ur': re.sub(r'^\s*[0-9۰-۹]+\s*[-ـ.–]*\s*', '', split(ur)[0]), 'items': []})
    elif tag == 'p' and book:
        body, _ = split(ar)
        book[-1]['items'].append((norm(body), norm(ar), ur))


def near(a: str, b: str) -> float:
    """How much of the dhikr `a` stands in the paragraph `b`."""
    if not a:
        return 0
    if a in b:
        return 1
    blocks = difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks()
    return sum(x.size for x in blocks if x.size >= 4) / len(a)


# Chapters the editions divide or word differently: ours -> the book's title.
SAME = {27: 'اذكار الصباح والمساء', 28: 'اذكار الصباح والمساء', 73: 'التعريض بالدعاء لطلب الطعام او الشراب'}

with open(os.path.join(HERE, '..', 'quran', 'source', 'quranenc', 'quranenc-urdu_junagarhi-v1.1.3.json'), encoding='utf-8') as f:
    QURAN = json.load(f)


def plain(x: str) -> str:
    """Arabic presentation forms («ﻻ», «ﻇ», «ﷲ») as ordinary letters, and no stray full stop at the start."""
    x = x.replace('\ufefb', 'لا').replace('\ufec7', 'ظ').replace('\ufdf2', 'اللہ').replace('\ufefc', 'لا')
    return re.sub(r'\s+', ' ', re.sub(r'^[\s۔]+', '', x)).strip()


def sura(n: int) -> str:
    rows = [plain(re.sub(r'\s*\[\d+\]', '', x['translation'])).rstrip('. ') for x in QURAN if x['sura'] == str(n)]
    return '۔ '.join(rows) + '۔'


THREE = ' '.join(f'[{name}] {sura(n)}' for n, name in ((112, 'سورۂ اخلاص'), (113, 'سورۂ فلق'), (114, 'سورۂ ناس')))
HANDS = 'اپنی دونوں ہتھیلیاں ملائے، پھر ان میں پھونک مارے اور یہ سورتیں پڑھے: ' + THREE + ' پھر جہاں تک ہو سکے دونوں ہاتھ اپنے جسم پر پھیرے، سر، چہرے اور جسم کے سامنے کے حصے سے شروع کرے۔'
SURAS = {(25, 5): THREE, (27, 3): THREE, (28, 3): THREE, (29, 1): HANDS}
REFS = {
    (25, 5): 'سنن ابو داود: 2/ 86، نسائی: 3/ 68، دیکھیے: صحیح الترمذی: 2/ 8۔ ان تینوں سورتوں کو معوذات کہا جاتا ہے، دیکھیے: فتح الباری: 9/ 62۔',
    (27, 3): 'جو انھیں صبح اور شام تین تین مرتبہ پڑھے، یہ اسے ہر چیز سے کافی ہو جاتی ہیں۔ سنن ابو داود: 4/ 322، ترمذی: 5/ 567، دیکھیے: صحیح الترمذی: 3/ 182۔',
    (29, 1): 'صحیح بخاری مع الفتح: 9/ 62، صحیح مسلم: 4/ 1723۔',
}
REFS[(28, 3)] = REFS[(27, 3)]
GOOD = 'اللہ کے سوا کوئی معبود برحق نہیں، وہ اکیلا ہے، اس کا کوئی شریک نہیں، اسی کی بادشاہت ہے اور اسی کے لیے سب تعریف ہے اور وہ ہر چیز پر کامل قدرت رکھتا ہے'
EVENING = {
    4: f'’’ہم نے شام کی اور اللہ کے سارے ملک نے شام کی اور سب تعریف اللہ ہی کے لیے ہے، {GOOD}، اے میرے رب! میں تجھ سے اس رات کی بہتری کا سوال کرتا ہوں اور اس رات کی بہتری کا جو اس کے بعد آنے والی ہے اور میں اس رات کے شر سے تیری پناہ میں آتا ہوں اور اس کے بعد آنے والی رات کے شر سے، اے میرے رب! میں کاہلی اور بڑھاپے کی خرابی سے تیری پناہ میں آتا ہوں، اے میرے رب! میں آگ کے عذاب سے اور قبر کے عذاب سے تیری پناہ میں آتا ہوں۔‘‘',
    5: '’’اے اللہ! تیری ہی حفاظت میں ہم نے شام کی اور تیری ہی حفاظت میں صبح کی اور تیرے ہی نام پر ہم زندہ ہوتے ہیں اور تیرے ہی نام پر ہم مرتے ہیں اور تیری ہی طرف لوٹنا ہے۔‘‘',
    7: ('میں نے صبح کی', 'میں نے شام کی'),
    8: ('صبح کے وقت', 'شام کے وقت'),
    16: '’’ہم نے شام کی اور اللہ رب العالمین کے سارے ملک نے شام کی۔ اے اللہ! میں تجھ سے اس رات کی بہتری مانگتا ہوں، اس کی فتح ونصرت، اس کا نور، اس کی برکت اور اس کی ہدایت اور میں اس رات کے شر اور اس کے بعد کے شر سے تیری پناہ چاہتا ہوں۔‘‘',
    17: ('کی ملت پر صبح کی', 'کی ملت پر شام کی'),
}
TITLES = {27: 'صبح کے اذکار', 28: 'شام کے اذکار', 8: 'وضو سے پہلے کا ذکر', 109: 'سلام کو پھیلانا',
          89: 'وہ اذکار جن کے اختیار کرنے کی وجہ سے اللہ تعالیٰ دجال سے محفوظ رکھے گا'}
TAHLIL = 'اللہ کے سوا کوئی معبود برحق نہیں، وہ اکیلا ہے، اس کا کوئی شریک نہیں، اسی کے لیے بادشاہت اور ہر قسم کی تعریف ہے، اور وہ ہر چیز پر قادر ہے۔'
TEN = (TAHLIL + ' (دس مرتبہ، یا سستی کے وقت ایک مرتبہ)',
       'نسائی، عمل الیوم واللیلۃ، حدیث: 24، اور دیکھیے: صحیح الترغیب والترہیب: 1/272، تحفۃ الأخیار لابن باز رحمہ اللہ، ص 44، اور اس کی فضیلت حدیث نمبر 255 میں دیکھیے۔ '
       'ابو داود، حدیث: 5077، ابن ماجہ، حدیث: 3798، احمد، حدیث: 8719، اور دیکھیے: صحیح الترغیب والترہیب: 1/270، صحیح ابی داود: 3/957، صحیح ابن ماجہ: 2/331، زاد المعاد: 2/377۔')
BED = '"جو شخص بستر پر لیٹتے ہوئے یہ کلمات کہے، تو یہ اس کے لیے ایک نوکر سے بہتر ہیں"۔ صحیح بخاری مع الفتح: 7/ 71، حدیث: 3705، صحیح مسلم: 4/ 2091، حدیث: 2726۔'
# The whole text where the book joined several adhkar, or the same Arabic stands twice: (words, reference or None for the book's own).
FIX = {
    (12, 2): ('اے اللہ! میرے لیے میری قبر میں نور کر دے اور میری ہڈیوں میں بھی۔', None),
    (12, 3): ('اور مجھے اور نور عطا کر، مجھے نور میں زیادتی عطا فرما، مجھ کو زیادہ سے زیادہ نور عطا فرما۔', None),
    (12, 4): ('اور مجھے نور پر نور عطا فرما۔', None),
    (13, 1): ('(پہلے دایاں پاؤں اندر رکھیں) اور کہیں: ’’میں عظمت والے اللہ کی، اس کے عزت و شرف والے چہرے اور اس کی قدیم سلطنت کی پناہ مانگتا ہوں شیطان مردود سے۔‘‘', None),
    (13, 2): ('اللہ کے نام کے ساتھ (داخل ہوتا ہوں) اور درود و سلام ہو اللہ کے رسول پر۔ اے اللہ! میرے لیے اپنی رحمت کے دروازے کھول دے۔', None),
    (25, 4): ('اللہ پاک ہے، سب تعریف اللہ ہی کے لیے ہے، اللہ سب سے بڑا ہے (33 مرتبہ)۔ اللہ کے سوا کوئی معبود برحق نہیں، وہ اکیلا ہے، اس کا کوئی شریک نہیں، اسی کی بادشاہت ہے اور اسی کے لیے سب تعریف ہے اور وہی ہر چیز پر کامل قدرت رکھتا ہے (ایک مرتبہ)۔',
              'مسلم: 1/ 418، حدیث: 597، صحیح مسلم کی روایت میں یہ الفاظ بھی ہیں: ’’جو شخص ہر نماز کے بعد یہ ذکر کرے، اس کے گناہ سمندر کی جھاگ کے برابر ہوں تب بھی ان کی مغفرت ہو جاتی ہے۔‘‘'),
    (27, 19): TEN,
    (28, 19): TEN,
    (29, 8): ('اللہ پاک ہے۔ (33 مرتبہ)', BED),
    (29, 9): ('ہر تعریف اللہ کے لیے ہے۔ (33 مرتبہ)', BED),
    (29, 10): ('اللہ سب سے بڑا ہے۔ (34 مرتبہ)', BED),
    (89, 1): ('جو شخص سورۂ کہف کے شروع کی دس آیتیں حفظ کرے گا وہ دجال سے محفوظ ہو جائے گا۔', None),
    (89, 2): ('اور ہر نماز کے آخری تشہد میں دجال کے فتنے سے اللہ کی پناہ مانگنا بھی اس سے تحفظ کا باعث ہے۔', None),
    (121, 1): (None, 'صحیح مسلم: 2/ 891، حدیث نمبر: 1218'),
}
# Slips of the pen in the book's Urdu: what it has -> what the Arabic beside it says.
WORDS = {
    (1, 4): ('قت کردیے گئے', 'قتل کر دیے گئے'),
    (16, 2): ('معبود نبرحق ہیں ہے', 'معبود برحق نہیں ہے'),
    (17, 3): ('جيرائیل', 'جبرائیل'),
    (19, 3): ('جيرائیل', 'جبرائیل'),
    (24, 8): ('ٹھنٹک', 'ٹھنڈک'),
    (27, 15): ('فریاد ہوں', 'فریاد کرتا ہوں'),
    (28, 15): ('فریاد ہوں', 'فریاد کرتا ہوں'),
    (29, 3): ('رب طرف سے نازل کی گئی ہے', 'رب کی طرف سے نازل کیا گیا ہے'),
    (42, 1): ('اپنے حلال کردہ', 'اپنی حلال کردہ'),
    (49, 1): ('کلمات کے پناہ', 'کلمات کی پناہ'),
    (56, 1): ('اسى کى مغفرت', 'اس کی مغفرت'),
    (78, 1): ('الحمد اللہ', 'الحمد للہ'),
    (81, 1): ('تو اس چاہیے', 'تو اسے چاہیے'),
    (93, 1): ('بے شک تیری پناہ', 'بے شک میں تیری پناہ'),
    (97, 1): ('ہمیں سفر کی مشقت', 'میں سفر کی مشقت'),
    (98, 1): ('اور شیطانوں اور ان کے رب اور جن کو انھوں نے گمراہ کیا ہے', 'اور شیطانوں اور ان سب کے رب جنھیں انھوں نے گمراہ کیا ہے'),
    (121, 1): (' [285 صحیح مسلم‘ ۲/۸۹۱‘ حدیث نمبر: ۱۲۱۸', ''),
    (122, 1): ('کے بعد دعا', 'کے بعد قبلہ رخ کھڑے ہو کر، دونوں ہاتھ اٹھا کر دعا'),
    (129, 1): ('کلمات کے پناہ', 'کلمات کی پناہ'),
    (131, 1): ('رسول اللہ نے فرمایا', 'رسول اللہ ﷺ نے فرمایا'),
}
# The book's words to the reader on the evening, which the evening's own chapter makes needless.
NOTE = re.compile(r'\s*اور شام کے وقت (?:یہ )?جب یہ دعا پڑھے.*$')


QUOTES = '’‘“”"'


def unquoted(x: str) -> str:
    """The marks around a whole text go (the book opens and closes them unevenly); marks inside it stay."""
    m = re.match(f'^[{QUOTES}]+\\s*(.*?)\\s*[{QUOTES}]+([۔.]?)$', x)
    if m and not re.search(f'[{QUOTES}]', m[1]):
        return m[1].rstrip('۔ ') + '۔'
    m = re.match(r'^\(\s*([^()]*(?:\([^()]*\)[^()]*)*)\)\s*[۔.]?$', x)
    return m[1].strip().rstrip('۔ ') + '۔' if m else x


def finish(chapter: int, n: int, item):
    if (chapter, n) in SURAS:
        return {'text': SURAS[(chapter, n)], 'ref': REFS[(chapter, n)]}
    if not item:
        return None
    text, ref = plain(item['text']), plain(item['ref'])
    if chapter in (27, 28):
        text = NOTE.sub('', text)
        ref = re.sub(r'^(?:(?:اور )?شام کے وقت جب یہ دعا پڑھے تو[^:]*: ’’.*?(?:‘‘|"۔)\s*)+', '', ref)
    if chapter == 28 and n in EVENING:
        e = EVENING[n]
        if isinstance(e, tuple):
            assert e[0] in text, (n, text)
            text = text.replace(*e)
        else:
            text = e
    text = unquoted(text)
    if (chapter, n) in WORDS:
        was, now = WORDS[(chapter, n)]
        assert was in text, (chapter, n, was, text)
        text = text.replace(was, now)
    if (chapter, n) == (25, 3):
        text = text.split('‘‘')[0].lstrip('’')
        ref = ref.split(' مسلم؛')[0]
    words, note = FIX.get((chapter, n), (None, None))
    return {'text': words or text, 'ref': note or ref}


out, lost = {}, []
for c in OURS:
    t = SAME.get(c['id'], norm(c['title']))
    best = max(book, key=lambda b: difflib.SequenceMatcher(None, t, b['title']).ratio())
    r = difflib.SequenceMatcher(None, t, best['title']).ratio()
    if r < 0.8:
        print('chapter', c['id'], c['title'], '~', best['title'], round(r, 2))
    items = []
    for i, it in enumerate(c['items']):
        a = norm(it['text'])
        body, _, ur = max(best['items'], key=lambda x: (near(a, x[1]) - abs(len(x[0]) - len(a)) / 5000))
        full = next(x[1] for x in best['items'] if x[2] == ur)
        q = near(a, full)
        if q < 0.72:
            lost.append((c['id'], i + 1, round(q, 2), it['text'][:90]))
            items.append(None)
            continue
        words, notes = split(ur)
        items.append({'text': words, 'ref': notes})
    items = [finish(c['id'], i, x) for i, x in enumerate(items, 1)]
    out[c['id']] = {'title': plain(TITLES.get(c['id'], best['ur'])), 'items': items}

with open(os.path.join(DATA, 'hisn.ur.ts'), 'w', encoding='utf-8') as f:
    f.write('/* Generated by scripts/hisn/urdu.py from «حصن المسلم 4.0» in Urdu (IslamHouse.com) — do not edit by hand. */\n')
    f.write("import type { HisnTranslation } from '../domain/hisn';\n\n")
    f.write(f'export const HISN_UR: Readonly<Record<number, HisnTranslation>> = {json.dumps(out, ensure_ascii=False, indent=1)};\n')
n = sum(len(x['items']) for x in out.values())
print(f"{len(out)} chapters, {sum(1 for x in out.values() for i in x['items'] if i)} of {n} adhkar")
for x in lost:
    print(' no Urdu:', *x)
