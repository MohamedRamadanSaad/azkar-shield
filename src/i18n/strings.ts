/**
 * Interface text: Arabic (strings.ar.ts), English (strings.en.ts), French, German, Portuguese and Urdu.
 * Azkar themselves stay in Arabic; their titles, rewards and meanings have translations in data/azkar*.ts.
 * Rule: no « · » separators in Arabic (the dot reads like the digit «٠»).
 */
import type { IconKey, Lang } from '../domain/types';
import { ar } from './strings.ar';
import { en } from './strings.en';
import { de, REWARD_NAMES_DE } from './strings.de';
import { fr, REWARD_NAMES_FR } from './strings.fr';
import { pt, REWARD_NAMES_PT } from './strings.pt';
import { REWARD_NAMES_UR, ur } from './strings.ur';

export type Strings = typeof ar;

export const STRINGS: Record<Lang, Strings> = { ar, en, fr, de, pt, ur };
export const strings = (lang: Lang): Strings => STRINGS[lang] ?? ar;

/** Reward names (one per icon). */
const REWARD_BASE: Record<'ar' | 'en', Record<IconKey, string>> = {
  ar: {
    house: 'بيت محفوظ', guardian: 'حافظ من الله', treasure: 'كنز تحت العرش', third: 'ثلث القرآن',
    muawwidhat: 'الكفاية من كل شيء', dawn: 'الإصباح والإمساء', hourglass: 'الحياة والنشور', gate: 'باب الجنة',
    chain: 'العتق من النار', gift: 'شكر النعمة', curtain: 'الستر والعافية', relief: 'تفريج الهم',
    anchor: 'التوكل', pulse: 'عافية البدن', mountain: 'كفاية الهم', umbrella: 'الحفظ من كل جهة',
    unseen: 'الغيب والشهادة', bolt: 'الأمان من فجأة البلاء', crescent: 'رضا الله', lifebuoy: 'الاستغاثة',
    seedling: 'الفطرة', key: 'الفتح والنصر', fortress: 'الحصن من كل شر', nightshield: 'الأمان من الفزع',
    eyeshield: 'الحماية من العين', lamp: 'العلم والرزق', quill: 'حمدٌ يحيّر الكتبة', scale: 'ثقل الميزان',
    dome: 'الشفاعة', waves: 'محو الخطايا', unity: 'عتق عشر رقاب', opening: 'افتتاح الباب في حصن المسلم',
  },
  en: {
    house: 'A protected home', guardian: 'A guardian from Allah', treasure: 'A treasure beneath the Throne', third: 'A third of the Quran',
    muawwidhat: 'Sufficient against everything', dawn: 'Morning and evening', hourglass: 'Life and resurrection', gate: 'A gate to Paradise',
    chain: 'Freedom from the Fire', gift: 'Thanks for blessings', curtain: 'Cover and well-being', relief: 'Relief from worry',
    anchor: 'Reliance on Allah', pulse: 'Health of the body', mountain: 'Relief from what troubles you', umbrella: 'Protection on every side',
    unseen: 'The unseen and the seen', bolt: 'Safety from sudden harm', crescent: "Allah's pleasure", lifebuoy: 'Seeking help',
    seedling: 'The natural faith', key: 'Openings and victory', fortress: 'A fortress from all evil', nightshield: 'Safety from fright',
    eyeshield: 'Protection from the evil eye', lamp: 'Knowledge and provision', quill: 'Praise beyond the scribes', scale: 'A heavy scale',
    dome: 'Intercession', waves: 'Sins wiped away', unity: 'Like freeing ten slaves', opening: 'How Hisn al-Muslim opens this chapter',
  },
};
export const REWARD_NAMES: Record<Lang, Record<IconKey, string>> = {
  ...REWARD_BASE,
  fr: REWARD_NAMES_FR,
  de: REWARD_NAMES_DE,
  pt: REWARD_NAMES_PT,
  ur: REWARD_NAMES_UR,
};
