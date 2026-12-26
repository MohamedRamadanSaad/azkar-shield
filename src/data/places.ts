/**
 * Places for manual location choice. Riyadh districts are listed separately
 * because the east and west of the city differ by up to a minute or two.
 * Coordinates are approximate district centres (enough for prayer times:
 * 1 km east–west ≈ 2–3 seconds).
 */
import { PLACE_NAMES_DE } from '../i18n/extra.de';
import { PLACE_NAMES_FR } from '../i18n/extra.fr';
import { PLACE_NAMES_PT } from '../i18n/extra.pt';
import { PLACE_NAMES_UR } from '../i18n/extra.ur';
import { isRtl, type AppLocation, type CalcMethod, type Lang } from '../domain/types';

export interface Place {
  readonly id: string;
  readonly name: string;
  readonly nameEn: string;
  readonly group: PlaceGroup;
  readonly latitude: number;
  readonly longitude: number;
  readonly method: CalcMethod;
}

export type PlaceGroup = 'riyadh' | 'saudi' | 'egypt' | 'france' | 'germany' | 'portugal' | 'pakistan' | 'india';

const EN: Record<string, string> = {
  'riyadh': 'Riyadh (city centre)',
  'ry-olaya': 'Olaya',
  'ry-malaz': 'Malaz',
  'ry-ishbiliyah': 'Ishbiliyah',
  'ry-rawdah': 'Al-Rawdah',
  'ry-naseem': 'Al-Naseem',
  'ry-nadhim': 'Al-Nadhim',
  'ry-hamra': 'Al-Hamra',
  'ry-rabwah': 'Al-Rabwah',
  'ry-munsiyah': 'Al-Munsiyah',
  'ry-narjis': 'Al-Narjis',
  'ry-yasmin': 'Al-Yasmin',
  'ry-malqa': 'Al-Malqa',
  'ry-hittin': 'Hittin',
  'ry-diriyah': 'Diriyah',
  'ry-dhahrat-laban': 'Dhahrat Laban',
  'ry-suwaidi': 'Al-Suwaidi',
  'ry-shifa': 'Al-Shifa',
  'ry-aziziyah': 'Al-Aziziyah',
  'makkah': 'Makkah',
  'madinah': 'Madinah',
  'jeddah': 'Jeddah',
  'taif': 'Taif',
  'dammam': 'Dammam',
  'khobar': 'Khobar',
  'dhahran': 'Dhahran',
  'qatif': 'Qatif',
  'jubail': 'Jubail',
  'ahsa': 'Al-Ahsa',
  'kharj': 'Al-Kharj',
  'buraydah': 'Buraydah',
  'unaizah': 'Unaizah',
  'hail': 'Hail',
  'tabuk': 'Tabuk',
  'abha': 'Abha',
  'khamis': 'Khamis Mushait',
  'jazan': 'Jazan',
  'najran': 'Najran',
  'baha': 'Al-Baha',
  'yanbu': 'Yanbu',
  'arar': 'Arar',
  'sakaka': 'Sakaka',
  'cairo': 'Cairo',
  'giza': 'Giza',
  'alexandria': 'Alexandria',
  'mansoura': 'Mansoura',
  'tanta': 'Tanta',
  'zagazig': 'Zagazig',
  'damietta': 'Damietta',
  'kafr-elsheikh': 'Kafr El-Sheikh',
  'port-said': 'Port Said',
  'ismailia': 'Ismailia',
  'suez': 'Suez',
  'fayoum': 'Fayoum',
  'beni-suef': 'Beni Suef',
  'minya': 'Minya',
  'assiut': 'Assiut',
  'sohag': 'Sohag',
  'luxor': 'Luxor',
  'aswan': 'Aswan',
  'paris': 'Paris',
  'marseille': 'Marseille',
  'lyon': 'Lyon',
  'toulouse': 'Toulouse',
  'nice': 'Nice',
  'nantes': 'Nantes',
  'strasbourg': 'Strasbourg',
  'montpellier': 'Montpellier',
  'bordeaux': 'Bordeaux',
  'lille': 'Lille',
  'rennes': 'Rennes',
  'saint-denis': 'Saint-Denis',
  'grenoble': 'Grenoble',
  'mulhouse': 'Mulhouse',
  'berlin': 'Berlin',
  'hamburg': 'Hamburg',
  'munich': 'Munich',
  'cologne': 'Cologne',
  'frankfurt': 'Frankfurt',
  'stuttgart': 'Stuttgart',
  'duesseldorf': 'Düsseldorf',
  'dortmund': 'Dortmund',
  'essen': 'Essen',
  'duisburg': 'Duisburg',
  'bremen': 'Bremen',
  'hanover': 'Hanover',
  'leipzig': 'Leipzig',
  'nuremberg': 'Nuremberg',
  'mannheim': 'Mannheim',
  'lisbon': 'Lisbon',
  'porto': 'Porto',
  'braga': 'Braga',
  'coimbra': 'Coimbra',
  'faro': 'Faro',
  'setubal': 'Setúbal',
  'amadora': 'Amadora',
  'odivelas': 'Odivelas',
  'leiria': 'Leiria',
  'aveiro': 'Aveiro',
  'evora': 'Évora',
  'funchal': 'Funchal',
  'karachi': 'Karachi',
  'lahore': 'Lahore',
  'islamabad': 'Islamabad',
  'rawalpindi': 'Rawalpindi',
  'faisalabad': 'Faisalabad',
  'multan': 'Multan',
  'gujranwala': 'Gujranwala',
  'sialkot': 'Sialkot',
  'peshawar': 'Peshawar',
  'quetta': 'Quetta',
  'hyderabad-pk': 'Hyderabad (Sindh)',
  'bahawalpur': 'Bahawalpur',
  'sukkur': 'Sukkur',
  'muzaffarabad': 'Muzaffarabad',
  'delhi': 'Delhi',
  'mumbai': 'Mumbai',
  'hyderabad-in': 'Hyderabad (Deccan)',
  'lucknow': 'Lucknow',
  'kolkata': 'Kolkata',
  'bengaluru': 'Bengaluru',
  'chennai': 'Chennai',
  'ahmedabad': 'Ahmedabad',
  'srinagar': 'Srinagar',
  'bhopal': 'Bhopal',
  'patna': 'Patna',
  'aligarh': 'Aligarh',
  'deoband': 'Deoband',
  'aurangabad': 'Aurangabad',
  'pune': 'Pune',
  'jaipur': 'Jaipur',
};

const sa = (id: string, name: string, group: 'riyadh' | 'saudi', latitude: number, longitude: number): Place =>
  ({ id, name, nameEn: EN[id] ?? id, group, latitude, longitude, method: 'ummalqura' });
// France: 12°, the angle most apps and calendars there use (15° and 18° are offered in settings).
const fr = (id: string, name: string, latitude: number, longitude: number): Place =>
  ({ id, name, nameEn: EN[id] ?? id, group: 'france', latitude, longitude, method: 'france12' });
const de = (id: string, name: string, latitude: number, longitude: number): Place =>
  ({ id, name, nameEn: EN[id] ?? id, group: 'germany', latitude, longitude, method: 'germany' });
const pt = (id: string, name: string, latitude: number, longitude: number): Place =>
  ({ id, name, nameEn: EN[id] ?? id, group: 'portugal', latitude, longitude, method: 'portugal' });
const eg = (id: string, name: string, latitude: number, longitude: number): Place =>
  ({ id, name, nameEn: EN[id] ?? id, group: 'egypt', latitude, longitude, method: 'egyptian' });

// Pakistan and India: the University of Islamic Sciences, Karachi, the convention followed there.
const south = (group: 'pakistan' | 'india') => (id: string, name: string, latitude: number, longitude: number): Place =>
  ({ id, name, nameEn: EN[id] ?? id, group, latitude, longitude, method: 'karachi' });
const pk = south('pakistan');
const india = south('india');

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
  fr('paris', 'باريس', 48.8566, 2.3522),
  fr('marseille', 'مرسيليا', 43.2965, 5.3698),
  fr('lyon', 'ليون', 45.764, 4.8357),
  fr('toulouse', 'تولوز', 43.6047, 1.4442),
  fr('nice', 'نيس', 43.7102, 7.262),
  fr('nantes', 'نانت', 47.2184, -1.5536),
  fr('strasbourg', 'ستراسبورغ', 48.5734, 7.7521),
  fr('montpellier', 'مونبلييه', 43.6108, 3.8767),
  fr('bordeaux', 'بوردو', 44.8378, -0.5792),
  fr('lille', 'ليل', 50.6292, 3.0573),
  fr('rennes', 'رين', 48.1173, -1.6778),
  fr('saint-denis', 'سان دوني', 48.9362, 2.3574),
  fr('grenoble', 'غرونوبل', 45.1885, 5.7245),
  fr('mulhouse', 'مولوز', 47.7508, 7.3359),
  de('berlin', 'برلين', 52.52, 13.405),
  de('hamburg', 'هامبورغ', 53.5511, 9.9937),
  de('munich', 'ميونخ', 48.1351, 11.582),
  de('cologne', 'كولونيا', 50.9375, 6.9603),
  de('frankfurt', 'فرانكفورت', 50.1109, 8.6821),
  de('stuttgart', 'شتوتغارت', 48.7758, 9.1829),
  de('duesseldorf', 'دوسلدورف', 51.2277, 6.7735),
  de('dortmund', 'دورتموند', 51.5136, 7.4653),
  de('essen', 'إيسن', 51.4556, 7.0116),
  de('duisburg', 'دويسبورغ', 51.4344, 6.7623),
  de('bremen', 'بريمن', 53.0793, 8.8017),
  de('hanover', 'هانوفر', 52.3759, 9.732),
  de('leipzig', 'لايبزيغ', 51.3397, 12.3731),
  de('nuremberg', 'نورنبرغ', 49.4521, 11.0767),
  de('mannheim', 'مانهايم', 49.4875, 8.466),
  pt('lisbon', 'لشبونة', 38.7223, -9.1393),
  pt('porto', 'بورتو', 41.1579, -8.6291),
  pt('braga', 'براغا', 41.5454, -8.4265),
  pt('coimbra', 'كويمبرا', 40.2033, -8.4103),
  pt('faro', 'فارو', 37.0194, -7.9322),
  pt('setubal', 'ستوبال', 38.5244, -8.8882),
  pt('amadora', 'أمادورا', 38.7538, -9.2308),
  pt('odivelas', 'أوديفيلاش', 38.793, -9.1838),
  pt('leiria', 'ليريا', 39.7436, -8.8071),
  pt('aveiro', 'أفيرو', 40.6405, -8.6538),
  pt('evora', 'إيفورا', 38.5714, -7.9135),
  pt('funchal', 'فونشال', 32.6669, -16.9241),
  pk('karachi', 'كراتشي', 24.8607, 67.0011),
  pk('lahore', 'لاهور', 31.5497, 74.3436),
  pk('islamabad', 'إسلام آباد', 33.6844, 73.0479),
  pk('rawalpindi', 'راولبندي', 33.5651, 73.0169),
  pk('faisalabad', 'فيصل آباد', 31.4504, 73.135),
  pk('multan', 'ملتان', 30.1575, 71.5249),
  pk('gujranwala', 'غوجرانوالا', 32.1877, 74.1945),
  pk('sialkot', 'سيالكوت', 32.4945, 74.5229),
  pk('peshawar', 'بيشاور', 34.0151, 71.5249),
  pk('quetta', 'كويتا', 30.1798, 66.975),
  pk('hyderabad-pk', 'حيدر آباد (السند)', 25.396, 68.3578),
  pk('bahawalpur', 'بهاولبور', 29.3956, 71.6836),
  pk('sukkur', 'سكر', 27.7052, 68.8574),
  pk('muzaffarabad', 'مظفر آباد', 34.37, 73.4711),
  india('delhi', 'دلهي', 28.6139, 77.209),
  india('mumbai', 'مومباي', 19.076, 72.8777),
  india('hyderabad-in', 'حيدر آباد (الدكن)', 17.385, 78.4867),
  india('lucknow', 'لكناو', 26.8467, 80.9462),
  india('kolkata', 'كلكتا', 22.5726, 88.3639),
  india('bengaluru', 'بنغالور', 12.9716, 77.5946),
  india('chennai', 'تشيناي', 13.0827, 80.2707),
  india('ahmedabad', 'أحمد آباد', 23.0225, 72.5714),
  india('srinagar', 'سريناغار', 34.0837, 74.7973),
  india('bhopal', 'بوبال', 23.2599, 77.4126),
  india('patna', 'باتنا', 25.5941, 85.1376),
  india('aligarh', 'عليكرة', 27.8974, 78.088),
  india('deoband', 'ديوبند', 29.692, 77.677),
  india('aurangabad', 'أورانغ آباد', 19.8762, 75.3433),
  india('pune', 'بونه', 18.5204, 73.8567),
  india('jaipur', 'جايبور', 26.9124, 75.7873),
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

/** Matches the Arabic name loosely and the English name case-insensitively. */
export function searchPlaces(query: string): readonly Place[] {
  const q = normalizeArabic(query);
  if (!q) return PLACES;
  const lower = query.trim().toLowerCase();
  return PLACES.filter(
    (p) => normalizeArabic(p.name).includes(q) || [p.nameEn, PLACE_NAMES_FR[p.id], PLACE_NAMES_DE[p.id], PLACE_NAMES_PT[p.id], PLACE_NAMES_UR[p.id]].some((n) => n?.toLowerCase().includes(lower)),
  );
}

const PLACE_NAMES: Partial<Record<Lang, Readonly<Record<string, string>>>> = { fr: PLACE_NAMES_FR, de: PLACE_NAMES_DE, pt: PLACE_NAMES_PT, ur: PLACE_NAMES_UR };

export function placeName(p: Place, lang: Lang): string {
  if (lang === 'ar') return p.name;
  return PLACE_NAMES[lang]?.[p.id] ?? (lang === 'ur' ? p.name : p.nameEn);
}

/** Location label in the interface language (manual places have both names; GPS keeps the device's label). */
/** For a GPS fix with no listed place near it, in a script the interface does not use. */
const HERE: Record<Lang, string> = { ar: 'موقعي الحالي', en: 'My location', fr: 'Ma position', de: 'Mein Standort', pt: 'A minha localização', ur: 'میرا موجودہ مقام' };

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LATIN = /[A-Za-z\u00C0-\u024F]/;
/** Whether a name reads in the interface language's script (Arabic for Arabic, Latin otherwise). */
function fitsScript(text: string, lang: Lang): boolean {
  return isRtl(lang) ? !LATIN.test(text) : !ARABIC.test(text);
}

/** Kilometres between two points (equirectangular: plenty for "is a listed place nearby"). */
function km(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }): number {
  const x = ((b.longitude - a.longitude) * Math.PI) / 180 * Math.cos((((a.latitude + b.latitude) / 2) * Math.PI) / 180);
  const y = ((b.latitude - a.latitude) * Math.PI) / 180;
  return Math.hypot(x, y) * 6371;
}

/** A listed place within `limit` km, the closest one. */
export function nearestPlace(at: { latitude: number; longitude: number }, limit = 8): Place | undefined {
  let best: Place | undefined;
  let bestKm = limit;
  for (const p of PLACES) {
    const d = km(at, p);
    if (d <= bestKm) [best, bestKm] = [p, d];
  }
  return best;
}

/**
 * The location's name in the interface language. Listed places have a name in
 * each language. A GPS fix carries the name the phone's geocoder gave, in the
 * phone's language; when that is not the interface's script (Arabic «إشبيلية»
 * in the English widget), the nearest listed place stands in, else "my location".
 */
/**
 * The region a place lies in, for the widget's place line: the emirate from GPS
 * (when it is written in the app's script), or Riyadh for its listed districts.
 * Empty when not known.
 */
/**
 * The big city a location lies in, shown after its name in the widget
 * («حي إشبيلية، الرياض»). A listed Riyadh district, or a GPS fix near one,
 * gives Riyadh; a fix near a listed city gives that city; otherwise the city or
 * region the phone's geocoder gave, if it is in the interface's script. Empty
 * when the location is that city itself.
 */
export function locationArea(location: AppLocation, lang: Lang): string {
  const strip = (s: string) => s.replace(/\s*\(.*\)$/, '');
  const listed = location.placeId ? PLACES.find((p) => p.id === location.placeId) : undefined;
  const near = listed ?? nearestPlace(location, 40);
  const label = locationLabel(location, lang);
  if (near) {
    const city = near.group === 'riyadh' ? PLACES.find((p) => p.id === 'riyadh') : near;
    const name = city ? strip(placeName(city, lang)) : '';
    if (name) return normalizeArabic(name) === normalizeArabic(label) ? '' : name;
  }
  if (location.area && fitsScript(location.area, lang) && normalizeArabic(location.area) !== normalizeArabic(label)) return location.area;
  return '';
}

export function locationLabel(location: AppLocation, lang: Lang): string {
  const strip = (s: string) => s.replace(/\s*\(.*\)$/, '');
  const place = location.placeId
    ? PLACES.find((p) => p.id === location.placeId)
    : PLACES.find((p) => p.name === location.label || normalizeArabic(strip(p.name)) === normalizeArabic(location.label));
  if (place) return strip(placeName(place, lang));
  if (fitsScript(location.label, lang)) return location.label;
  const near = nearestPlace(location);
  return near ? strip(placeName(near, lang)) : HERE[lang];
}
