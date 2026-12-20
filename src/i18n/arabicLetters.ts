/**
 * The Arabic letters' names in each language, for the word sheet's «السبب» line between two words
 * («النون الساكنة في «مِن»، وبعدها الدال في «دُونِي»…»). A hamza on any seat is «الهمزة».
 */
import type { Lang } from '../domain/types';

const LETTERS = 'ءبتثجحخدذرزسشصضطظعغفقكلمنهوي';
const NAMES: Record<Lang, readonly string[]> = {
  ar: ['الهمزة', 'الباء', 'التاء', 'الثاء', 'الجيم', 'الحاء', 'الخاء', 'الدال', 'الذال', 'الراء', 'الزاي', 'السين', 'الشين', 'الصاد', 'الضاد', 'الطاء', 'الظاء', 'العين', 'الغين', 'الفاء', 'القاف', 'الكاف', 'اللام', 'الميم', 'النون', 'الهاء', 'الواو', 'الياء'],
  en: ['hamza', 'bāʾ', 'tāʾ', 'thāʾ', 'jīm', 'ḥāʾ', 'khāʾ', 'dāl', 'dhāl', 'rāʾ', 'zāy', 'sīn', 'shīn', 'ṣād', 'ḍād', 'ṭāʾ', 'ẓāʾ', 'ʿayn', 'ghayn', 'fāʾ', 'qāf', 'kāf', 'lām', 'mīm', 'nūn', 'hāʾ', 'wāw', 'yāʾ'],
  fr: ['hamza', 'bāʾ', 'tāʾ', 'thāʾ', 'jīm', 'ḥāʾ', 'khāʾ', 'dāl', 'dhāl', 'rāʾ', 'zāy', 'sīn', 'shīn', 'ṣād', 'ḍād', 'ṭāʾ', 'ẓāʾ', 'ʿayn', 'ghayn', 'fāʾ', 'qāf', 'kāf', 'lām', 'mīm', 'nūn', 'hāʾ', 'wāw', 'yāʾ'],
  de: ['Hamza', 'Bāʾ', 'Tāʾ', 'Thāʾ', 'Dschīm', 'Ḥāʾ', 'Chāʾ', 'Dāl', 'Dhāl', 'Rāʾ', 'Zāy', 'Sīn', 'Schīn', 'Ṣād', 'Ḍād', 'Ṭāʾ', 'Ẓāʾ', 'ʿAyn', 'Ghayn', 'Fāʾ', 'Qāf', 'Kāf', 'Lām', 'Mīm', 'Nūn', 'Hāʾ', 'Wāw', 'Yāʾ'],
  pt: ['hamza', 'bāʾ', 'tāʾ', 'thāʾ', 'jīm', 'ḥāʾ', 'khāʾ', 'dāl', 'dhāl', 'rāʾ', 'zāy', 'sīn', 'shīn', 'ṣād', 'ḍād', 'ṭāʾ', 'ẓāʾ', 'ʿayn', 'ghayn', 'fāʾ', 'qāf', 'kāf', 'lām', 'mīm', 'nūn', 'hāʾ', 'wāw', 'yāʾ'],
};
const SEATS: Record<string, string> = { أ: 'ء', إ: 'ء', آ: 'ء', ؤ: 'ء', ئ: 'ء', ى: 'ي', ة: 'ت' };

/** The name of an Arabic letter in a language («د» → «الدال», "dāl"). */
export function letterName(lang: Lang, ch: string): string {
  const i = LETTERS.indexOf(SEATS[ch] ?? ch);
  return i >= 0 ? NAMES[lang][i] : ch;
}
