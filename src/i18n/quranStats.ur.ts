/** «إحصاءات القرآن» in Urdu. */
import { fmt } from './format';
import type { QuranStatsStrings } from './quranStats';

const ur = fmt('ur');
const pages = (n: number) => (n === 0 ? 'کوئی صفحہ نہیں' : n === 1 ? '1 صفحہ' : `${n} صفحات`);
export const QSTATS_UR: QuranStatsStrings = {
  tabs: { azkar: 'اذکار', quran: 'قرآن', misbaha: 'تسبیح' },
  tabsA11y: 'اعداد و شمار کے حصے',
  pages,
  pagesShort: (n) => (n === 1 ? 'صفحہ' : 'صفحات'),
  ofWird: (n) => `آج کے ورد کے ${n} میں سے`,
  noWird: 'آج کی تلاوت',
  minutes: 'تلاوت کے منٹ',
  streak: 'مسلسل دن',
  tasmeeToday: 'آج کی تسمیع',
  listenToday: (min, p) => `ان میں سے تلاوت کی سماعت: ${min} منٹ${p ? `، ${pages(p)}` : ''}`,
  best: (n) => (n === 0 ? 'آج سے اپنا سلسلہ شروع کریں' : `بہترین سلسلہ: ${ur.days(n)}`),
  rule: 'جو صفحہ دن میں تیس سیکنڈ اسکرین پر رہے وہ پڑھا ہوا شمار ہوتا ہے، اور تسمیع میں سنایا ہوا ہر صفحہ شمار ہوتا ہے۔ یہ سب صرف آپ کے فون پر ہے۔',
  week: 'اس ہفتے (صفحات)',
  weekDayA11y: (day, n) => `${day}، ${pages(n)}`,
  khatma: 'موجودہ ختم',
  khatmaSub: (pct, juz) => `${pct}، پارہ ${juz}`,
  khatmaPages: 'آپ کے پڑھے ہوئے صفحات سے، کیونکہ کوئی ورد مقرر نہیں۔',
  juzA11y: (juz, pct) => `پارہ ${juz}، ${pct}`,
  suras: 'سورتیں',
  surasNone: 'جو سورتیں آپ پڑھیں یا سنائیں وہ یہاں نظر آئیں گی۔',
  suraA11y: (name, pct) => `${name}، ${pct}`,
  accuracy: 'تسمیع کی درستی',
  lastSessions: (n) => (n === 1 ? 'آخری تسمیع' : `آخری ${n} تسمیع`),
  accuracyHint: 'ان آیات کا تناسب جن پر کوئی تنبیہ نہیں ہوئی۔ یہ فون کا اندازہ ہے، سننے میں غلطی ہو سکتی ہے، اس لیے یہ جائزے کے لیے ہے، فیصلے کے لیے نہیں۔',
  accuracyNone: 'پہلی تسمیع کے بعد نظر آئے گی۔',
  accuracyA11y: (list) => `آخری تسمیع کی درستی: ${list}`,
  weak: 'وہ الفاظ جن پر تسمیع سب سے زیادہ رکی',
  weakRef: (sura, aya) => `${sura} ${aya}`,
  monthA11y: (month, days) => `${month}: قرآن ${ur.days(days)}`,
  dayA11y: (date, n) => `${date}، ${pages(n)}`,
  beadsToday: 'آج کی تسبیحات',
  beadsMonth: 'اس مہینے کی تسبیحات',
  beadsAll: 'تمام تسبیحات',
  beadsWeek: 'اس ہفتے (تسبیحات)',
  beadsDayA11y: (day, n) => `${day}، ${n}`,
};
