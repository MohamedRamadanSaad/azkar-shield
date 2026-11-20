/**
 * Places for manual location choice. Riyadh districts are listed separately
 * because the east and west of the city differ by up to a minute or two.
 * Coordinates are approximate district centres (enough for prayer times:
 * 1 km east–west ≈ 2–3 seconds).
 */
import type { CalcMethod } from '../domain/types';

export interface Place {
  readonly id: string;
  readonly name: string;
  readonly group: PlaceGroup;
  readonly latitude: number;
  readonly longitude: number;
  readonly method: CalcMethod;
}

export type PlaceGroup = 'riyadh' | 'saudi' | 'egypt';

export const PLACE_GROUP_NAMES: Record<PlaceGroup, string> = {
  riyadh: 'أحياء الرياض',
  saudi: 'مدن السعودية',
  egypt: 'مدن مصر',
};

const sa = (id: string, name: string, group: 'riyadh' | 'saudi', latitude: number, longitude: number): Place =>
  ({ id, name, group, latitude, longitude, method: 'ummalqura' });
const eg = (id: string, name: string, latitude: number, longitude: number): Place =>
  ({ id, name, group: 'egypt', latitude, longitude, method: 'egyptian' });

export const PLACES: readonly Place[] = [
  sa('riyadh', 'الرياض (وسط المدينة)', 'riyadh', 24.6312, 46.7135),
  sa('ry-olaya', 'العليا', 'riyadh', 24.694, 46.6853),
  sa('ry-malaz', 'الملز', 'riyadh', 24.6656, 46.7312),
  sa('ry-ishbiliyah', 'إشبيلية', 'riyadh', 24.788, 46.802),
  sa('ry-rawdah', 'الروضة', 'riyadh', 24.7347, 46.772),
  sa('ry-naseem', 'النسيم', 'riyadh', 24.733, 46.82),
  sa('ry-nadhim', 'النظيم', 'riyadh', 24.758, 46.855),
  sa('ry-hamra', 'الحمراء', 'riyadh', 24.775, 46.755),
  sa('ry-rabwah', 'الربوة', 'riyadh', 24.692, 46.76),
  sa('ry-munsiyah', 'المونسية', 'riyadh', 24.835, 46.77),
  sa('ry-narjis', 'النرجس', 'riyadh', 24.83, 46.66),
  sa('ry-yasmin', 'الياسمين', 'riyadh', 24.825, 46.642),
  sa('ry-malqa', 'الملقا', 'riyadh', 24.804, 46.607),
  sa('ry-hittin', 'حطين', 'riyadh', 24.76, 46.6),
  sa('ry-diriyah', 'الدرعية', 'riyadh', 24.733, 46.575),
  sa('ry-dhahrat-laban', 'ظهرة لبن', 'riyadh', 24.629, 46.56),
  sa('ry-suwaidi', 'السويدي', 'riyadh', 24.5867, 46.663),
  sa('ry-shifa', 'الشفا', 'riyadh', 24.556, 46.695),
  sa('ry-aziziyah', 'العزيزية', 'riyadh', 24.57, 46.76),
  sa('makkah', 'مكة المكرمة', 'saudi', 21.4225, 39.8262),
  sa('madinah', 'المدينة المنورة', 'saudi', 24.4672, 39.6111),
  sa('jeddah', 'جدة', 'saudi', 21.5433, 39.1728),
  sa('taif', 'الطائف', 'saudi', 21.2854, 40.4245),
  sa('dammam', 'الدمام', 'saudi', 26.4207, 50.0888),
  sa('khobar', 'الخبر', 'saudi', 26.2172, 50.1971),
  sa('dhahran', 'الظهران', 'saudi', 26.2361, 50.0393),
  sa('qatif', 'القطيف', 'saudi', 26.5196, 50.0115),
  sa('jubail', 'الجبيل', 'saudi', 27.0174, 49.6225),
  sa('ahsa', 'الأحساء', 'saudi', 25.3833, 49.5867),
  sa('kharj', 'الخرج', 'saudi', 24.1556, 47.3346),
  sa('buraydah', 'بريدة', 'saudi', 26.326, 43.975),
  sa('unaizah', 'عنيزة', 'saudi', 26.084, 43.993),
  sa('hail', 'حائل', 'saudi', 27.5114, 41.7208),
  sa('tabuk', 'تبوك', 'saudi', 28.3835, 36.5662),
  sa('abha', 'أبها', 'saudi', 18.2164, 42.5053),
  sa('khamis', 'خميس مشيط', 'saudi', 18.3, 42.7333),
  sa('jazan', 'جازان', 'saudi', 16.8892, 42.5511),
  sa('najran', 'نجران', 'saudi', 17.5656, 44.2289),
  sa('baha', 'الباحة', 'saudi', 20.0129, 41.4677),
  sa('yanbu', 'ينبع', 'saudi', 24.0895, 38.0618),
  sa('arar', 'عرعر', 'saudi', 30.9753, 41.0381),
  sa('sakaka', 'سكاكا', 'saudi', 29.9697, 40.2064),
  eg('cairo', 'القاهرة', 30.0444, 31.2357),
  eg('giza', 'الجيزة', 30.0131, 31.2089),
  eg('alexandria', 'الإسكندرية', 31.2001, 29.9187),
  eg('mansoura', 'المنصورة', 31.0409, 31.3785),
  eg('tanta', 'طنطا', 30.7865, 31.0004),
  eg('zagazig', 'الزقازيق', 30.5877, 31.502),
  eg('damietta', 'دمياط', 31.4165, 31.8133),
  eg('kafr-elsheikh', 'كفر الشيخ', 31.1107, 30.9388),
  eg('port-said', 'بورسعيد', 31.2653, 32.3019),
  eg('ismailia', 'الإسماعيلية', 30.5965, 32.2715),
  eg('suez', 'السويس', 29.9668, 32.5498),
  eg('fayoum', 'الفيوم', 29.3084, 30.8428),
  eg('beni-suef', 'بني سويف', 29.0661, 31.0994),
  eg('minya', 'المنيا', 28.1099, 30.7503),
  eg('assiut', 'أسيوط', 27.1783, 31.1859),
  eg('sohag', 'سوهاج', 26.5591, 31.6957),
  eg('luxor', 'الأقصر', 25.6872, 32.6396),
  eg('aswan', 'أسوان', 24.0889, 32.8998),
];

/** Arabic-insensitive search: ignores hamza forms, taa marbuta and diacritics. */
export function normalizeArabic(s: string): string {
  return s
    .replace(/[ً-ْٰ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/^ال/, '')
    .replace(/\sال/g, ' ')
    .trim();
}

export function searchPlaces(query: string): readonly Place[] {
  const q = normalizeArabic(query);
  if (!q) return PLACES;
  return PLACES.filter((p) => normalizeArabic(p.name).includes(q));
}
