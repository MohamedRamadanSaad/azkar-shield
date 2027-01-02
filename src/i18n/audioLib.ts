/** The side menu of «المكتبة الصوتية», its libraries and the marks, in the app's six languages. */
import type { LibId } from '../domain/audioLib';
import type { Lang } from '../domain/types';

export interface AudioLibText {
  readonly menu: string;
  readonly libs: Readonly<Record<LibId | 'marks', string>>;
  /** The kinds of full recitations. */
  readonly recited: Readonly<Record<string, string>>;
  readonly open: (name: string) => string;
  /** How many parts an item has: the label, then the number. */
  readonly parts: (n: string) => string;
  readonly source: string;
  readonly offline: string;
  readonly mark: string;
  readonly from: (at: string) => string;
  readonly unmark: (at: string) => string;
}

export const AUDIO_LIB_TEXT: Readonly<Record<Lang, AudioLibText>> = {
  ar: {
    menu: 'قائمة المكتبات',
    libs: { q: 'المكتبة القرآنية', f: 'المكتبة الفقهية', i: 'الابتهالات', a: 'العقيدة', s: 'السنة النبوية', h: 'السيرة والتاريخ', m: 'المواعظ والأخلاق', k: 'الخطب المنبرية', l: 'الدروس والعلوم', g: 'متنوعات', marks: 'علاماتي' },
    recited: { murattal: 'المصاحف المرتلة', muallim: 'المصاحف المعلّمة', riwayat: 'روايات وقراءات', haramain: 'مصاحف الحرمين', tarjama: 'مصاحف مترجمة' },
    open: (n) => `افتح أجزاء ${n}`,
    parts: (n) => `عدد الأجزاء: ${n}`,
    source: 'المصدر: دار الإسلام',
    offline: 'تعذّر تحميل القائمة. تأكد من الإنترنت ثم حاول مرة أخرى.',
    mark: 'ضع علامة هنا',
    from: (at) => `اسمع من ${at}`,
    unmark: (at) => `حذف العلامة عند ${at}`,
  },
  en: {
    menu: 'Libraries',
    libs: { q: 'Quran library', f: 'Fiqh library', i: 'Ibtihalat', a: 'Creed', s: 'The Sunnah', h: 'Sirah and history', m: 'Reminders and character', k: 'Friday sermons', l: 'Lessons and knowledge', g: 'Various', marks: 'My marks' },
    recited: { murattal: 'Full recitations', muallim: 'Teaching recitations', riwayat: 'Other readings', haramain: 'The Two Holy Mosques', tarjama: 'With translation' },
    open: (n) => `Open the parts of ${n}`,
    parts: (n) => `Parts: ${n}`,
    source: 'Source: IslamHouse',
    offline: 'The list could not be loaded. Check the internet and try again.',
    mark: 'Mark this place',
    from: (at) => `Play from ${at}`,
    unmark: (at) => `Remove the mark at ${at}`,
  },
  fr: {
    menu: 'Bibliothèques',
    libs: { q: 'Bibliothèque du Coran', f: 'Bibliothèque de fiqh', i: 'Chants d’invocation', a: 'La croyance', s: 'La Sunna', h: 'Sîra et histoire', m: 'Exhortations et morale', k: 'Sermons du vendredi', l: 'Leçons et savoir', g: 'Divers', marks: 'Mes repères' },
    recited: { murattal: 'Récitations complètes', muallim: 'Récitations d’apprentissage', riwayat: 'Autres lectures', haramain: 'Les deux Saintes Mosquées', tarjama: 'Avec traduction' },
    open: (n) => `Ouvrir les parties de ${n}`,
    parts: (n) => `Parties : ${n}`,
    source: 'Source : IslamHouse',
    offline: 'Impossible de charger la liste. Vérifiez votre connexion internet, puis réessayez.',
    mark: 'Marquer ici',
    from: (at) => `Écouter à partir de ${at}`,
    unmark: (at) => `Supprimer le repère à ${at}`,
  },
  de: {
    menu: 'Bibliotheken',
    libs: { q: 'Koranbibliothek', f: 'Fiqh-Bibliothek', i: 'Bittgesänge', a: 'Glaubenslehre', s: 'Die Sunna', h: 'Sira und Geschichte', m: 'Ermahnung und Charakter', k: 'Freitagspredigten', l: 'Unterricht und Wissen', g: 'Verschiedenes', marks: 'Meine Markierungen' },
    recited: { murattal: 'Vollständige Rezitationen', muallim: 'Rezitationen zum Lernen', riwayat: 'Andere Lesarten', haramain: 'Die zwei Heiligen Moscheen', tarjama: 'Mit Übersetzung' },
    open: (n) => `Teile von ${n} öffnen`,
    parts: (n) => `Teile: ${n}`,
    source: 'Quelle: IslamHouse',
    offline: 'Die Liste konnte nicht geladen werden. Prüfen Sie die Internetverbindung und versuchen Sie es erneut.',
    mark: 'Hier markieren',
    from: (at) => `Ab ${at} abspielen`,
    unmark: (at) => `Markierung bei ${at} entfernen`,
  },
  pt: {
    menu: 'Bibliotecas',
    libs: { q: 'Biblioteca do Alcorão', f: 'Biblioteca de fiqh', i: 'Cânticos de súplica', a: 'A crença', s: 'A Sunnah', h: 'Sira e história', m: 'Exortações e carácter', k: 'Sermões de sexta-feira', l: 'Lições e saber', g: 'Diversos', marks: 'As minhas marcas' },
    recited: { murattal: 'Recitações completas', muallim: 'Recitações para aprender', riwayat: 'Outras leituras', haramain: 'As Duas Mesquitas Sagradas', tarjama: 'Com tradução' },
    open: (n) => `Abrir as partes de ${n}`,
    parts: (n) => `Partes: ${n}`,
    source: 'Fonte: IslamHouse',
    offline: 'Não foi possível carregar a lista. Verifique a ligação à internet e tente novamente.',
    mark: 'Marcar aqui',
    from: (at) => `Ouvir a partir de ${at}`,
    unmark: (at) => `Eliminar a marca em ${at}`,
  },
  ur: {
    menu: 'لائبریریوں کی فہرست',
    libs: { q: 'قرآنی لائبریری', f: 'فقہی لائبریری', i: 'ابتہالات', a: 'عقیدہ', s: 'سنتِ نبوی', h: 'سیرت اور تاریخ', m: 'نصیحتیں اور اخلاق', k: 'جمعہ کے خطبے', l: 'دروس اور علوم', g: 'متفرقات', marks: 'میرے نشان' },
    recited: { murattal: 'مکمل تلاوتیں', muallim: 'سیکھنے کے لیے تلاوتیں', riwayat: 'دیگر روایات اور قراءات', haramain: 'حرمین کی تلاوتیں', tarjama: 'ترجمے کے ساتھ' },
    open: (n) => `${n} کے حصے کھولیں`,
    parts: (n) => `حصوں کی تعداد: ${n}`,
    source: 'ماخذ: دار الاسلام',
    offline: 'فہرست لوڈ نہیں ہو سکی۔ انٹرنیٹ چیک کریں، پھر دوبارہ کوشش کریں۔',
    mark: 'یہاں نشان لگائیں',
    from: (at) => `${at} سے سنیں`,
    unmark: (at) => `${at} کا نشان ہٹائیں`,
  },
};
