/** The words of what is shown of a book before it is brought, in the app's six languages (Mohamed, 30 Dec 2026). */
import type { Lang } from '../domain/types';

export interface BeforeText {
  readonly whose: string;
  readonly translator: string;
  readonly reviewer: string;
  readonly edition: string;
  /** The first ten, by their number. */
  readonly editions: readonly string[];
  readonly introDate: string;
  readonly listed: string;
  readonly hijri: (y: string) => string;
  readonly gregorian: (y: string) => string;
  readonly intro: string;
  readonly index: string;
  readonly first: string;
  readonly asPrinted: string;
  readonly whole: string;
  readonly less: string;
  readonly onlyPart: string;
  readonly allIndex: (n: string) => string;
  readonly page: (n: string) => string;
  readonly lost: string;
}

export const BEFORE_TEXT: Readonly<Record<Lang, BeforeText>> = {
  ar: {
    whose: 'عن المؤلف', translator: 'المترجم', reviewer: 'المراجع', edition: 'الطبعة', editions: ['الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة', 'الثامنة', 'التاسعة', 'العاشرة'],
    introDate: 'تاريخ المقدمة', listed: 'نُشر في المصدر', hijri: (y) => `${y} هـ`, gregorian: (y) => `${y} م`,
    intro: 'مقدمة الكتاب', index: 'فهرس الكتاب', first: 'أول صفحات الكتاب', asPrinted: 'كما في ملف المصدر، اضغط الصفحة لتكبيرها', whole: 'اقرأ المقدمة كاملة', less: 'اعرض أقل', onlyPart: 'باقي المقدمة داخل الكتاب.',
    allIndex: (n) => `اعرض الفهرس كله (${n})`, page: (n) => `صفحة ${n}`, lost: 'تعذّر عرض هذه الصفحة الآن.',
  },
  en: {
    whose: 'About the author', translator: 'Translator', reviewer: 'Reviewer', edition: 'Edition', editions: ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'],
    introDate: 'Introduction dated', listed: 'At the source since', hijri: (y) => `${y} AH`, gregorian: (y) => `${y} CE`,
    intro: 'The introduction', index: 'Contents', first: 'The first pages', asPrinted: 'As in the source’s file. Tap a page to enlarge it', whole: 'Read the whole introduction', less: 'Show less', onlyPart: 'The rest of the introduction is in the book.',
    allIndex: (n) => `Show all the contents (${n})`, page: (n) => `Page ${n}`, lost: 'This page could not be shown now.',
  },
  ur: {
    whose: 'مصنف کے بارے میں', translator: 'مترجم', reviewer: 'نظر ثانی', edition: 'ایڈیشن', editions: ['پہلا', 'دوسرا', 'تیسرا', 'چوتھا', 'پانچواں', 'چھٹا', 'ساتواں', 'آٹھواں', 'نواں', 'دسواں'],
    introDate: 'مقدمے کی تاریخ', listed: 'ماخذ پر اشاعت', hijri: (y) => `${y}ھ`, gregorian: (y) => `${y}ء`,
    intro: 'کتاب کا مقدمہ', index: 'فہرست مضامین', first: 'کتاب کے ابتدائی صفحات', asPrinted: 'جیسا ماخذ کی فائل میں ہے، بڑا کرنے کے لیے صفحہ دبائیں', whole: 'پورا مقدمہ پڑھیں', less: 'کم دکھائیں', onlyPart: 'مقدمے کا باقی حصہ کتاب میں ہے۔',
    allIndex: (n) => `پوری فہرست دکھائیں (${n})`, page: (n) => `صفحہ ${n}`, lost: 'یہ صفحہ ابھی نہیں دکھایا جا سکا۔',
  },
  fr: {
    whose: 'À propos de l’auteur', translator: 'Traducteur', reviewer: 'Relecteur', edition: 'Édition', editions: ['Première', 'Deuxième', 'Troisième', 'Quatrième', 'Cinquième', 'Sixième', 'Septième', 'Huitième', 'Neuvième', 'Dixième'],
    introDate: 'Date de l’introduction', listed: 'À la source depuis', hijri: (y) => `${y} H`, gregorian: (y) => y,
    intro: 'L’introduction du livre', index: 'Table des matières', first: 'Les premières pages', asPrinted: 'Comme dans le fichier de la source. Touche une page pour l’agrandir', whole: 'Lire toute l’introduction', less: 'Afficher moins', onlyPart: 'La suite de l’introduction est dans le livre.',
    allIndex: (n) => `Afficher toute la table (${n})`, page: (n) => `Page ${n}`, lost: 'Cette page n’a pas pu être affichée pour l’instant.',
  },
  de: {
    whose: 'Über den Verfasser', translator: 'Übersetzer', reviewer: 'Prüfer', edition: 'Auflage', editions: ['Erste', 'Zweite', 'Dritte', 'Vierte', 'Fünfte', 'Sechste', 'Siebte', 'Achte', 'Neunte', 'Zehnte'],
    introDate: 'Datum der Einleitung', listed: 'Bei der Quelle seit', hijri: (y) => `${y} n. H.`, gregorian: (y) => y,
    intro: 'Die Einleitung', index: 'Inhaltsverzeichnis', first: 'Die ersten Seiten', asPrinted: 'Wie in der Datei der Quelle. Tippe auf eine Seite, um sie zu vergrößern', whole: 'Die ganze Einleitung lesen', less: 'Weniger zeigen', onlyPart: 'Der Rest der Einleitung steht im Buch.',
    allIndex: (n) => `Das ganze Verzeichnis zeigen (${n})`, page: (n) => `Seite ${n}`, lost: 'Diese Seite konnte gerade nicht gezeigt werden.',
  },
  pt: {
    whose: 'Sobre o autor', translator: 'Tradutor', reviewer: 'Revisor', edition: 'Edição', editions: ['Primeira', 'Segunda', 'Terceira', 'Quarta', 'Quinta', 'Sexta', 'Sétima', 'Oitava', 'Nona', 'Décima'],
    introDate: 'Data da introdução', listed: 'Na fonte desde', hijri: (y) => `${y} H`, gregorian: (y) => y,
    intro: 'A introdução do livro', index: 'Índice', first: 'As primeiras páginas', asPrinted: 'Como no ficheiro da fonte. Toque numa página para a ampliar', whole: 'Ler toda a introdução', less: 'Mostrar menos', onlyPart: 'O resto da introdução está no livro.',
    allIndex: (n) => `Mostrar todo o índice (${n})`, page: (n) => `Página ${n}`, lost: 'Não foi possível mostrar esta página agora.',
  },
};
