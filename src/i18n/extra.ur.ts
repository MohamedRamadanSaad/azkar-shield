/** Urdu names for Islamic events, colour themes and places. */

/** Event id → Urdu name (see domain/islamicEvents.ts). */
export const EVENT_NAMES_UR: Readonly<Record<string, string>> = {
  'new-year': 'ہجری سال کا آغاز',
  'ramadan': 'رمضان کا پہلا دن',
  'last-ten': 'رمضان کا آخری عشرہ',
  'eid-fitr': 'عید الفطر',
  'first-ten': 'عشرۂ ذی الحجہ',
  'tarwiyah': 'یومِ ترویہ',
  'arafah': 'یومِ عرفہ',
  'eid-adha': 'عید الاضحیٰ',
  'tashreeq': 'ایامِ تشریق',
  'fast-arafah': 'یومِ عرفہ کا روزہ',
  'tasua': 'نو محرم کا روزہ',
  'ashura': 'عاشورا کا روزہ',
  'six-shawwal': 'شوال کے چھ روزے',
  'monday': 'پیر کا روزہ',
  'kahf': 'سورۃ الکہف کی تلاوت',
  'thursday': 'جمعرات کا روزہ',
  'white-1': 'ایامِ بیض کا روزہ (پہلا دن)',
  'white-2': 'ایامِ بیض کا روزہ (دوسرا دن)',
  'white-3': 'ایامِ بیض کا روزہ (تیسرا دن)',
};

/** Theme id → Urdu name (see ui/themes.ts). */
export const THEME_NAMES_UR: Readonly<Record<string, string>> = {
  'emerald': 'زمردی',
  'lavender': 'لیونڈر',
  'purple': 'جامنی',
  'teal-sand': 'فیروزی اور ریتلا',
  'navy-ivory': 'نیوی اور ہاتھی دانت',
  'plum-rose': 'آلو بخارا اور گلابی',
  'olive-cream': 'زیتونی اور کریم',
  'terracotta-desert': 'مٹیالا اور صحرائی',
};

/** Place id → Urdu name, where Urdu writes it otherwise than Arabic (see data/places.ts). */
export const PLACE_NAMES_UR: Readonly<Record<string, string>> = {
  'riyadh': 'ریاض (وسط شہر)', 'ry-olaya': 'العلیا', 'ry-ishbiliyah': 'اشبیلیہ', 'ry-rawdah': 'الروضہ', 'ry-hamra': 'الحمرا', 'ry-rabwah': 'الربوہ', 'ry-munsiyah': 'المونسیہ',
  'ry-yasmin': 'الیاسمین', 'ry-hittin': 'حطین', 'ry-diriyah': 'الدرعیہ', 'ry-dhahrat-laban': 'ظہرہ لبن', 'ry-suwaidi': 'السویدی', 'ry-aziziyah': 'العزیزیہ', 'ry-nadhim': 'النظیم', 'ry-naseem': 'النسیم',
  'makkah': 'مکہ مکرمہ', 'madinah': 'مدینہ منورہ', 'jeddah': 'جدہ', 'taif': 'طائف', 'dammam': 'دمام', 'khobar': 'الخبر', 'dhahran': 'ظہران', 'qatif': 'قطیف', 'jubail': 'الجبیل', 'ahsa': 'الاحساء',
  'kharj': 'الخرج', 'buraydah': 'بریدہ', 'unaizah': 'عنیزہ', 'hail': 'حائل', 'tabuk': 'تبوک', 'abha': 'ابہا', 'khamis': 'خمیس مشیط', 'jazan': 'جازان', 'najran': 'نجران', 'baha': 'الباحہ', 'yanbu': 'ینبع',
  'cairo': 'قاہرہ', 'giza': 'جیزہ', 'alexandria': 'اسکندریہ', 'mansoura': 'منصورہ', 'tanta': 'طنطا', 'zagazig': 'زقازیق', 'damietta': 'دمیاط', 'kafr-elsheikh': 'کفر الشیخ', 'port-said': 'پورٹ سعید', 'ismailia': 'اسماعیلیہ', 'suez': 'سویز',
  'fayoum': 'فیوم', 'beni-suef': 'بنی سویف', 'minya': 'منیا', 'assiut': 'اسیوط', 'luxor': 'الاقصر', 'aswan': 'اسوان',
  'paris': 'پیرس', 'marseille': 'مارسیلز', 'lyon': 'لیون', 'toulouse': 'تولوز', 'nice': 'نیس', 'nantes': 'نانت', 'strasbourg': 'اسٹراسبرگ', 'montpellier': 'مونپیلیئے', 'bordeaux': 'بورڈو', 'lille': 'لیل', 'rennes': 'رین', 'saint-denis': 'سینٹ ڈینس', 'grenoble': 'گرینوبل', 'mulhouse': 'مولوز',
  'berlin': 'برلن', 'hamburg': 'ہیمبرگ', 'munich': 'میونخ', 'cologne': 'کولون', 'frankfurt': 'فرینکفرٹ', 'stuttgart': 'اشٹٹگارٹ', 'duesseldorf': 'ڈسلڈورف', 'dortmund': 'ڈورٹمنڈ', 'essen': 'ایسن', 'duisburg': 'ڈوئسبرگ', 'bremen': 'بریمن', 'hanover': 'ہینوور', 'leipzig': 'لائپزگ', 'nuremberg': 'نیورمبرگ', 'mannheim': 'مانہائم',
  'lisbon': 'لزبن', 'porto': 'پورٹو', 'braga': 'براگا', 'coimbra': 'کوئمبرا', 'faro': 'فارو', 'setubal': 'سیتوبال', 'amadora': 'امادورا', 'odivelas': 'اودیویلاس', 'leiria': 'لیریا', 'aveiro': 'آویرو', 'evora': 'ایوورا', 'funchal': 'فنچل',
  'karachi': 'کراچی', 'lahore': 'لاہور', 'islamabad': 'اسلام آباد', 'rawalpindi': 'راولپنڈی', 'faisalabad': 'فیصل آباد', 'multan': 'ملتان', 'gujranwala': 'گوجرانوالہ', 'sialkot': 'سیالکوٹ', 'peshawar': 'پشاور', 'quetta': 'کوئٹہ', 'hyderabad-pk': 'حیدرآباد (سندھ)', 'bahawalpur': 'بہاولپور', 'sukkur': 'سکھر', 'muzaffarabad': 'مظفرآباد',
  'delhi': 'دہلی', 'mumbai': 'ممبئی', 'hyderabad-in': 'حیدرآباد (دکن)', 'lucknow': 'لکھنؤ', 'kolkata': 'کولکاتا', 'bengaluru': 'بنگلور', 'chennai': 'چنئی', 'ahmedabad': 'احمد آباد', 'srinagar': 'سری نگر', 'bhopal': 'بھوپال', 'patna': 'پٹنہ', 'aligarh': 'علی گڑھ', 'deoband': 'دیوبند', 'aurangabad': 'اورنگ آباد', 'pune': 'پونے', 'jaipur': 'جے پور',
};
