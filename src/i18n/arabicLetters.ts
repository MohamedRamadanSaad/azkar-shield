/**
 * The Arabic letters' names in each language, for the word sheet's «السبب» line between two words
 * («النون الساكنة في «مِن»، وبعدها الدال في «دُونِي»…»). A hamza on any seat is «الهمزة».
 */
import type { Lang } from '../domain/types';

const LETTERS = 'ءبتثجحخدذرزسشصضطظعغفقكلمنهوي';
const NAMES: Record<Lang, readonly string[]> = {
  ar: ['الهمزة', 'الباء', 'التاء', 'الثاء', 'الجيم', 'الحاء', 'الخاء', 'الدال', 'الذال', 'الراء', 'الزاي', 'السين', 'الشين', 'الصاد', 'الضاد', 'الطاء', 'الظاء', 'العين', 'الغين', 'الفاء', 'القاف', 'الكاف', 'اللام', 'الميم', 'النون', 'الهاء', 'الواو', 'الياء'],
  en: ['hamza', 'bāʾ', 'tāʾ', 'thāʾ', 'jīm', 'ḥāʾ', 'khāʾ', 'dāl', 'dhāl', 'rāʾ', 'zāy', 'sīn', 'shīn', 'ṣād', 'ḍād', 'ṭāʾ', 'ẓāʾ', 'ʿayn', 'ghayn', 'fāʾ', 'qāf', 'kāf', 'lām', 'mīm', 'nūn', 'hāʾ', 'wāw', 'yāʾ'],
  // fr/de/pt follow each language's tajweed texts (tajweedInfo.ts): French and Portuguese «noun»/«nun», «ba», «ṭa»
  // without long-vowel marks and with the emphatics dotted; German «Nūn», «Bā», «ʿAin», «Ghain», «Dsch», «Sch», «Ch».
  fr: ['hamza', 'ba', 'ta', 'tha', 'jim', 'ḥa', 'kha', 'dal', 'dhal', 'ra', 'zay', 'sin', 'chin', 'ṣad', 'ḍad', 'ṭa', 'ẓa', 'ʿayn', 'ghayn', 'fa', 'qaf', 'kaf', 'lam', 'mim', 'noun', 'ha', 'waw', 'ya'],
  de: ['Hamza', 'Bā', 'Tā', 'Thā', 'Dschīm', 'Ḥā', 'Chā', 'Dāl', 'Dhāl', 'Rā', 'Zāy', 'Sīn', 'Schīn', 'Ṣād', 'Ḍād', 'Ṭā', 'Ẓā', 'ʿAin', 'Ghain', 'Fā', 'Qāf', 'Kāf', 'Lām', 'Mīm', 'Nūn', 'Hā', 'Wāw', 'Yā'],
  pt: ['hamza', 'ba', 'ta', 'tha', 'jim', 'ḥa', 'kha', 'dal', 'dhal', 'ra', 'zay', 'sin', 'shin', 'ṣad', 'ḍad', 'ṭa', 'ẓa', 'ʿayn', 'ghayn', 'fa', 'qaf', 'kaf', 'lam', 'mim', 'nun', 'ha', 'waw', 'ya'],
  ur: ['ہمزہ', 'با', 'تا', 'ثا', 'جیم', 'حا', 'خا', 'دال', 'ذال', 'را', 'زا', 'سین', 'شین', 'صاد', 'ضاد', 'طا', 'ظا', 'عین', 'غین', 'فا', 'قاف', 'کاف', 'لام', 'میم', 'نون', 'ہا', 'واو', 'یا'],
};
const SEATS: Record<string, string> = { أ: 'ء', إ: 'ء', آ: 'ء', ؤ: 'ء', ئ: 'ء', ى: 'ي', ة: 'ت' };

/** The name of an Arabic letter in a language («د» → «الدال», "dāl"). */
export function letterName(lang: Lang, ch: string): string {
  const i = LETTERS.indexOf(SEATS[ch] ?? ch);
  return i >= 0 ? NAMES[lang][i] : ch;
}
