/** «وصول سريع», the misbaha's three buttons and «أذكار النوم», in the app's six languages (30 Dec 2026). */
import type { Lang } from '../domain/types';

export interface QuickText {
  readonly title: string;
  readonly empty: string;
  readonly emptyHint: string;
  readonly add: string;
  readonly edit: string;
  readonly done: string;
  readonly remove: (name: string) => string;
  readonly sheet: string;
  readonly search: string;
  readonly none: string;
  readonly noBooks: string;
  readonly kinds: { readonly azkar: string; readonly quran: string; readonly books: string; readonly sections: string };
  readonly sleep: string;
  readonly sleepSub: (n: string) => string;
  readonly chapter: (n: string) => string;
  readonly sura: (name: string) => string;
  readonly suraSub: string;
  readonly last: string;
  readonly lastSub: string;
  readonly page: (n: string) => string;
  readonly mark: string;
  readonly section: string;
  readonly fromHisn: string;
  readonly beads: string;
  readonly beadsSub: string;
  readonly beadsSearch: string;
  readonly source: string;
  readonly again: string;
  readonly pin: string;
  readonly unpin: string;
  readonly pins: (n: string, of: string) => string;
  readonly pinsFull: string;
}

export const QUICK_TEXT: Readonly<Record<Lang, QuickText>> = {
  ar: {
    title: 'وصول سريع', empty: 'أضف مفضلتك للوصول السريع', emptyHint: 'دعاء أو سورة أو كتاب، أو أي قسم في التطبيق', add: 'أضف', edit: 'تعديل', done: 'تم', remove: (x) => `إزالة ${x}`,
    sheet: 'أضف إلى الوصول السريع', search: 'ابحث عن دعاء أو سورة أو كتاب', none: 'لا نتيجة بهذا الاسم.', noBooks: 'تظهر الكتب هنا عندما تصل قائمتها. تأكد من الإنترنت.',
    kinds: { azkar: 'أذكار وأدعية', quran: 'القرآن', books: 'كتب', sections: 'أقسام' },
    sleep: 'أذكار النوم', sleepSub: (n) => `${n} ذكرًا بعدّاد`, chapter: (n) => `حصن المسلم، الباب ${n}`, sura: (x) => `سورة ${x}`, suraSub: 'يفتح أول السورة', last: 'آخر موضع قرأته', lastSub: 'يفتح المصحف حيث وقفت',
    page: (n) => `صفحة ${n}`, mark: 'علامة وضعتها', section: 'قسم في التطبيق', fromHisn: 'ذكر من الحصن',
    beads: 'اختر ذكرًا تسبّح به', beadsSub: 'من حصن المسلم، ويُضبط عدده في المسبحة وحده.', beadsSearch: 'ابحث في حصن المسلم', source: 'المصدر', again: 'ابدأ من جديد',
    pin: 'ثبّت في الوصول السريع', unpin: 'حذف من الوصول السريع', pins: (n, of) => `المثبّت على زر المسبحة: ${n} من ${of}`, pinsFull: 'الأيقونات السبع ممتلئة. احذف واحدة أولًا.',
  },
  en: {
    title: 'Quick access', empty: 'Add your favourites for quick access', emptyHint: 'A dua, a sura, a book, or any part of the app', add: 'Add', edit: 'Edit', done: 'Done', remove: (x) => `Remove ${x}`,
    sheet: 'Add to quick access', search: 'Search for a dua, sura or book', none: 'Nothing found with this name.', noBooks: 'Books show here once their list arrives. Check your connection.',
    kinds: { azkar: 'Adhkar and duas', quran: 'Quran', books: 'Books', sections: 'Sections' },
    sleep: 'Sleep adhkar', sleepSub: (n) => `${n} adhkar with a counter`, chapter: (n) => `Hisn al-Muslim, chapter ${n}`, sura: (x) => `Surah ${x}`, suraSub: 'Opens at its beginning', last: 'Where you stopped', lastSub: 'Opens the mushaf at your last page',
    page: (n) => `Page ${n}`, mark: 'A mark you made', section: 'A section of the app', fromHisn: 'From Hisn',
    beads: 'Choose a dhikr to count', beadsSub: 'From Hisn al-Muslim; its count is set for you.', beadsSearch: 'Search Hisn al-Muslim', source: 'Source', again: 'Start again',
    pin: 'Pin to quick access', unpin: 'Remove from quick access', pins: (n, of) => `Pinned to the misbaha button: ${n} of ${of}`, pinsFull: 'All seven places are taken. Remove one first.',
  },
  fr: {
    title: 'Accès rapide', empty: 'Ajoutez vos favoris en accès rapide', emptyHint: 'Une invocation, une sourate, un livre ou une rubrique', add: 'Ajouter', edit: 'Modifier', done: 'Terminé', remove: (x) => `Retirer ${x}`,
    sheet: 'Ajouter à l’accès rapide', search: 'Chercher par nom', none: 'Aucun résultat pour ce nom.', noBooks: 'Les livres s’affichent ici dès que leur liste arrive. Vérifiez votre connexion.',
    kinds: { azkar: 'Invocations', quran: 'Coran', books: 'Livres', sections: 'Rubriques' },
    sleep: 'Adhkar du coucher', sleepSub: (n) => `${n} adhkar avec compteur`, chapter: (n) => `La Citadelle du musulman, chapitre ${n}`, sura: (x) => `Sourate ${x}`, suraSub: 'S’ouvre au début', last: 'Dernier passage lu', lastSub: 'Ouvre le mushaf à votre dernière page',
    page: (n) => `Page ${n}`, mark: 'Votre repère', section: 'Rubrique de l’application', fromHisn: 'De la Citadelle',
    beads: 'Choisissez un dhikr à compter', beadsSub: 'Tiré de La Citadelle du musulman ; son nombre se règle tout seul.', beadsSearch: 'Chercher dans la Citadelle', source: 'Source', again: 'Recommencer',
    pin: 'Épingler en accès rapide', unpin: 'Retirer de l’accès rapide', pins: (n, of) => `Épinglés au bouton du misbaha : ${n} sur ${of}`, pinsFull: 'Les sept places sont prises. Retirez-en une d’abord.',
  },
  de: {
    title: 'Schnellzugriff', empty: 'Favoriten zum Schnellzugriff hinzufügen', emptyHint: 'Ein Bittgebet, eine Sure, ein Buch oder ein Bereich', add: 'Neu', edit: 'Bearbeiten', done: 'Fertig', remove: (x) => `${x} entfernen`,
    sheet: 'Zum Schnellzugriff hinzufügen', search: 'Bittgebet, Sure oder Buch', none: 'Nichts mit diesem Namen gefunden.', noBooks: 'Bücher erscheinen hier, sobald ihre Liste da ist. Prüfe deine Verbindung.',
    kinds: { azkar: 'Bittgebete', quran: 'Qur’an', books: 'Bücher', sections: 'Bereiche' },
    sleep: 'Schlaf-Adhkar', sleepSub: (n) => `${n} Adhkar mit Zähler`, chapter: (n) => `Die Festung des Muslims, Kapitel ${n}`, sura: (x) => `Sure ${x}`, suraSub: 'Öffnet am Anfang', last: 'Zuletzt gelesene Stelle', lastSub: 'Öffnet den Mushaf auf deiner letzten Seite',
    page: (n) => `Seite ${n}`, mark: 'Deine Markierung', section: 'Bereich der App', fromHisn: 'Aus der Festung',
    beads: 'Wähle einen Dhikr zum Zählen', beadsSub: 'Aus der Festung des Muslims; die Anzahl stellt sich von selbst ein.', beadsSearch: 'In der Festung suchen', source: 'Quelle', again: 'Neu beginnen',
    pin: 'An Schnellzugriff anheften', unpin: 'Aus Schnellzugriff entfernen', pins: (n, of) => `An der Misbaha-Taste: ${n} von ${of}`, pinsFull: 'Alle sieben Plätze sind belegt. Entferne zuerst einen.',
  },
  pt: {
    title: 'Acesso rápido', empty: 'Adicione os seus favoritos ao acesso rápido', emptyHint: 'Uma súplica, uma surata, um livro ou uma secção', add: 'Adicionar', edit: 'Editar', done: 'Concluído', remove: (x) => `Remover ${x}`,
    sheet: 'Adicionar ao acesso rápido', search: 'Súplica, surata ou livro', none: 'Nada encontrado com este nome.', noBooks: 'Os livros aparecem aqui quando a lista chegar. Verifique a conexão.',
    kinds: { azkar: 'Súplicas', quran: 'Alcorão', books: 'Livros', sections: 'Secções' },
    sleep: 'Adhkar antes de dormir', sleepSub: (n) => `${n} adhkar com contador`, chapter: (n) => `Fortaleza do Muçulmano, capítulo ${n}`, sura: (x) => `Surata ${x}`, suraSub: 'Abre no início', last: 'Última leitura', lastSub: 'Abre o mushaf na última página lida',
    page: (n) => `Página ${n}`, mark: 'A sua marca', section: 'Secção da aplicação', fromHisn: 'Da Fortaleza',
    beads: 'Escolha um dhikr para contar', beadsSub: 'Da Fortaleza do Muçulmano; o número ajusta-se sozinho.', beadsSearch: 'Procurar na Fortaleza', source: 'Fonte', again: 'Recomeçar',
    pin: 'Fixar no acesso rápido', unpin: 'Remover do acesso rápido', pins: (n, of) => `Fixados no botão da misbaha: ${n} de ${of}`, pinsFull: 'Os sete lugares estão ocupados. Remova um primeiro.',
  },
  ur: {
    title: 'فوری رسائی', empty: 'اپنی پسندیدہ چیزیں یہاں شامل کریں', emptyHint: 'کوئی دعا، سورت، کتاب یا ایپ کا کوئی حصہ', add: 'شامل کریں', edit: 'ترمیم', done: 'ہو گیا', remove: (x) => `${x} ہٹائیں`,
    sheet: 'فوری رسائی میں شامل کریں', search: 'دعا، سورت یا کتاب تلاش کریں', none: 'اس نام سے کچھ نہیں ملا۔', noBooks: 'کتابوں کی فہرست آتے ہی یہاں نظر آئے گی۔ انٹرنیٹ دیکھ لیں۔',
    kinds: { azkar: 'اذکار اور دعائیں', quran: 'قرآن', books: 'کتابیں', sections: 'حصے' },
    sleep: 'سونے کے اذکار', sleepSub: (n) => `${n} اذکار، گنتی کے ساتھ`, chapter: (n) => `حصن المسلم، باب ${n}`, sura: (x) => `سورۃ ${x}`, suraSub: 'سورت کے شروع سے کھلتی ہے', last: 'جہاں آپ نے چھوڑا تھا', lastSub: 'مصحف آپ کے آخری صفحے پر کھلتا ہے',
    page: (n) => `صفحہ ${n}`, mark: 'آپ کا لگایا ہوا نشان', section: 'ایپ کا حصہ', fromHisn: 'حصن سے ذکر',
    beads: 'تسبیح کے لیے ذکر منتخب کریں', beadsSub: 'حصن المسلم سے، اور اس کی گنتی خود مقرر ہو جاتی ہے۔', beadsSearch: 'حصن المسلم میں تلاش کریں', source: 'حوالہ', again: 'دوبارہ شروع کریں',
    pin: 'فوری رسائی میں لگائیں', unpin: 'فوری رسائی سے ہٹائیں', pins: (n, of) => `تسبیح کے بٹن پر لگے ہوئے: ${of} میں سے ${n}`, pinsFull: 'ساتوں جگہیں بھر چکی ہیں۔ پہلے ایک ہٹائیں۔',
  },
};
