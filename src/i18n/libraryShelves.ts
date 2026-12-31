/** The words of the library's shelves, its book page and «علّق», in the app's six languages (29 Dec 2026, design أ «الرفوف»). */
import type { ListLang, Subject } from '../domain/library';
import type { Lang } from '../domain/types';

/** Each language by its own name, wherever it is read. */
export const LIST_NAMES: Readonly<Record<ListLang, string>> = { ar: 'العربية', en: 'English', ur: 'اردو', fr: 'Français', de: 'Deutsch', pt: 'Português' };

export interface ShelvesText {
  readonly subjects: Readonly<Record<Subject, string>>;
  /** «٥٬١٤٥ كتابًا، ومصدر كل كتاب مكتوب معه». */
  readonly lead: (books: string) => string;
  readonly search: string;
  readonly find: string;
  readonly none: string;
  readonly mine: string;
  readonly saved: string;
  readonly langOf: string;
  readonly allBooks: string;
  readonly by: (name: string) => string;
  readonly read: string;
  readonly goOn: (page: string) => string;
  /** It is brought from the source once, then opens with no network. */
  readonly once: string;
  readonly download: string;
  readonly volume: (n: string) => string;
  readonly only: string;
  readonly reserved: string;
  readonly noFile: string;
  readonly keep: string;
  readonly kept: string;
  readonly share: string;
  readonly comment: string;
  readonly notes: string;
  /** The marks he put with no words. */
  readonly myMarks: string;
  readonly findNote: string;
  readonly findMark: string;
  readonly about: string;
  readonly near: string;
  readonly commentTitle: string;
  readonly commentLead: string;
  readonly message: string;
  readonly email: string;
  readonly send: string;
  readonly thanks: string;
  readonly short: string;
  readonly badEmail: string;
  readonly tooMany: string;
  readonly failed: string;
  readonly noPage: string;
  readonly toPage: string;
  readonly go: string;
  readonly bringing: string;
  /** Before a book comes that the source has in other languages too. */
  readonly bringTitle: string;
  readonly bringOthers: string;
  readonly bringNow: string;
}

export const SHELVES_TEXT: Readonly<Record<Lang, ShelvesText>> = {
  ar: {
    subjects: { t: 'المتون', a: 'العقيدة', f: 'الفقه', h: 'الحديث', q: 'القرآن وعلومه', s: 'السيرة والتاريخ', m: 'الآداب والرقائق', w: 'للمرأة', c: 'للطفل', d: 'التعريف بالإسلام', r: 'الفرق والأديان', l: 'اللغة العربية', o: 'موضوعات أخرى' },
    lead: (x) => `${x}، ومصدر كل كتاب مكتوب معه`, search: 'اسم الكتاب أو المؤلف', find: 'ابحث في كل الكتب', none: 'لا يوجد كتاب بهذا الاسم. جرّب كلمة أخرى.',
    mine: 'على هاتفك', saved: 'كتبك المحفوظة', langOf: 'لغة الكتب', allBooks: 'كل الكتب', by: (x) => `كتب ${x}`,
    read: 'اقرأ', goOn: (p) => `أكمل من صفحة ${p}`, once: 'يُنزَّل الكتاب مرة واحدة، ثم يفتح بلا إنترنت.', download: 'التحميل من المصدر', volume: (n) => `الجزء ${n}`, only: 'اقرأه في المصدر',
    reserved: 'حقوق هذا الكتاب محفوظة لناشره، فلا نعرضه هنا حتى يأذن.', noFile: 'هذا الكتاب متاح في صفحة المصدر فقط.', keep: 'احفظ', kept: 'محفوظ', share: 'شارك', comment: 'علّق', notes: 'ملاحظاتي', about: 'عن الكتاب', near: 'كتب قريبة منه',
    myMarks: 'علاماتي', findNote: 'ابحث في ملاحظاتك', findMark: 'ابحث في علاماتك',
    bringTitle: 'تنزيل الكتاب', bringOthers: 'هل تريد تنزيله بلغات أخرى أيضًا؟', bringNow: 'تنزيل',
    commentTitle: 'تعليقك على الكتاب', commentLead: 'يصل إلى إدارة سبيل المؤمنين مع اسم الكتاب.', message: 'رأيك', email: 'البريد (اختياري)', send: 'أرسل رأيك', thanks: 'وصلنا تعليقك، جزاك الله خيرًا.', short: 'اكتب عشرة أحرف على الأقل.', badEmail: 'تأكد من البريد.', tooMany: 'أرسلت رسائل كثيرة. حاول بعد ساعة.', failed: 'لم يصل التعليق. تأكد من الإنترنت ثم أعد الإرسال.', noPage: 'تعذّر عرض هذه الصفحة.', toPage: 'اذهب إلى صفحة', go: 'اذهب', bringing: 'جارٍ تنزيل الكتاب',
  },
  en: {
    subjects: { t: 'Core texts', a: 'Creed', f: 'Fiqh', h: 'Hadith', q: 'The Quran and its sciences', s: 'Seerah and history', m: 'Manners and the heart', w: 'For women', c: 'For children', d: 'About Islam', r: 'Sects and religions', l: 'The Arabic language', o: 'Other subjects' },
    lead: (x) => `${x}, each with its source`, search: 'Title or author', find: 'Search all books', none: 'No book has this name. Try another word.',
    mine: 'On your phone', saved: 'Your saved books', langOf: 'Language of the books', allBooks: 'All books', by: (x) => `Books by ${x}`,
    read: 'Read', goOn: (p) => `Go on from page ${p}`, once: 'The book is downloaded once, then opens without internet.', download: 'Download from the source', volume: (n) => `Volume ${n}`, only: 'Read it at the source',
    reserved: 'The publisher keeps the rights of this book, so it is not shown here until he allows it.', noFile: 'This book is only on its page at the source.', keep: 'Save', kept: 'Saved', share: 'Share', comment: 'Comment', notes: 'Notes', about: 'About the book', near: 'Books like it',
    myMarks: 'Bookmarks', findNote: 'Search your notes', findMark: 'Search your bookmarks',
    bringTitle: 'Download the book', bringOthers: 'Would you like it in other languages too?', bringNow: 'Download',
    commentTitle: 'Your comment on the book', commentLead: 'It reaches Sabil Elmomneen with the name of the book.', message: 'Your words', email: 'Email (optional)', send: 'Send', thanks: 'Your comment has reached us. May Allah reward you.', short: 'Write at least ten letters.', badEmail: 'Check the email.', tooMany: 'You have sent many messages. Try again in an hour.', failed: 'The comment was not sent. Check your connection and send it again.', noPage: 'This page could not be shown.', toPage: 'Go to page', go: 'Go', bringing: 'Downloading the book',
  },
  ur: {
    subjects: { t: 'متون', a: 'عقیدہ', f: 'فقہ', h: 'حدیث', q: 'قرآن اور علوم قرآن', s: 'سیرت اور تاریخ', m: 'آداب و رقائق', w: 'خواتین کے لیے', c: 'بچوں کے لیے', d: 'تعارف اسلام', r: 'فرقے اور مذاہب', l: 'عربی زبان', o: 'دیگر موضوعات' },
    lead: (x) => `${x}، ہر کتاب کا ماخذ ساتھ درج ہے`, search: 'کتاب یا مصنف کا نام', find: 'تمام کتابوں میں تلاش کریں', none: 'اس نام کی کوئی کتاب نہیں۔ دوسرا لفظ آزمائیں۔',
    mine: 'آپ کے فون پر', saved: 'آپ کی محفوظ کتابیں', langOf: 'کتابوں کی زبان', allBooks: 'تمام کتابیں', by: (x) => `${x} کی کتابیں`,
    read: 'پڑھیں', goOn: (p) => `صفحہ ${p} سے جاری رکھیں`, once: 'کتاب ایک بار ڈاؤن لوڈ ہوتی ہے، پھر انٹرنیٹ کے بغیر کھلتی ہے۔', download: 'ماخذ سے ڈاؤن لوڈ کریں', volume: (n) => `جلد ${n}`, only: 'ماخذ پر پڑھیں',
    reserved: 'اس کتاب کے حقوق ناشر کے پاس محفوظ ہیں، اس لیے اجازت تک یہاں نہیں دکھائی جاتی۔', noFile: 'یہ کتاب صرف ماخذ کے صفحے پر موجود ہے۔', keep: 'محفوظ کریں', kept: 'محفوظ ہے', share: 'شیئر کریں', comment: 'تبصرہ', notes: 'میرے نوٹس', about: 'کتاب کے بارے میں', near: 'اس جیسی کتابیں',
    myMarks: 'میرے نشانات', findNote: 'اپنے نوٹس میں تلاش کریں', findMark: 'اپنے نشانات میں تلاش کریں',
    bringTitle: 'کتاب ڈاؤن لوڈ کریں', bringOthers: 'کیا آپ اسے دوسری زبانوں میں بھی ڈاؤن لوڈ کرنا چاہتے ہیں؟', bringNow: 'ڈاؤن لوڈ کریں',
    commentTitle: 'کتاب پر آپ کا تبصرہ', commentLead: 'کتاب کے نام کے ساتھ سبیل المؤمنین کی انتظامیہ تک پہنچتا ہے۔', message: 'آپ کی رائے', email: 'ای میل (اختیاری)', send: 'بھیجیں', thanks: 'آپ کا تبصرہ مل گیا، جزاک اللہ خیرا۔', short: 'کم از کم دس حروف لکھیں۔', badEmail: 'ای میل دیکھ لیں۔', tooMany: 'آپ نے بہت سے پیغامات بھیجے ہیں۔ ایک گھنٹے بعد کوشش کریں۔', failed: 'تبصرہ نہیں پہنچا۔ انٹرنیٹ دیکھ کر دوبارہ بھیجیں۔', noPage: 'یہ صفحہ نہیں دکھایا جا سکا۔', toPage: 'صفحے پر جائیں', go: 'جائیں', bringing: 'کتاب ڈاؤن لوڈ ہو رہی ہے',
  },
  fr: {
    subjects: { t: 'Textes de base', a: 'La croyance', f: 'Le fiqh', h: 'Le hadith', q: 'Le Coran et ses sciences', s: 'La sira et l’histoire', m: 'Les bonnes manières et le cœur', w: 'Pour la femme', c: 'Pour l’enfant', d: 'Découvrir l’islam', r: 'Sectes et religions', l: 'La langue arabe', o: 'Autres sujets' },
    lead: (x) => `${x}, chacun avec sa source`, search: 'Titre ou auteur', find: 'Chercher dans tous les livres', none: 'Aucun livre ne porte ce nom. Essaie un autre mot.',
    mine: 'Sur ton téléphone', saved: 'Tes livres enregistrés', langOf: 'Langue des livres', allBooks: 'Tous les livres', by: (x) => `Livres de ${x}`,
    read: 'Lire', goOn: (p) => `Reprendre à la page ${p}`, once: 'Le livre est téléchargé une seule fois, puis s’ouvre sans internet.', download: 'Télécharger depuis la source', volume: (n) => `Tome ${n}`, only: 'Le lire à la source',
    reserved: 'L’éditeur garde les droits de ce livre : il n’est pas affiché ici tant qu’il ne l’autorise pas.', noFile: 'Ce livre n’est disponible que sur sa page à la source.', keep: 'Garder', kept: 'Gardé', share: 'Partager', comment: 'Commenter', notes: 'Mes notes', about: 'À propos du livre', near: 'Livres proches',
    myMarks: 'Mes signets', findNote: 'Chercher dans tes notes', findMark: 'Chercher dans tes signets',
    bringTitle: 'Télécharger le livre', bringOthers: 'Le veux-tu aussi dans d’autres langues ?', bringNow: 'Télécharger',
    commentTitle: 'Ton commentaire sur le livre', commentLead: 'Il parvient à Sabil Elmomneen avec le nom du livre.', message: 'Ton avis', email: 'E-mail (facultatif)', send: 'Envoyer', thanks: 'Ton commentaire est bien arrivé. Qu’Allah te récompense.', short: 'Écris au moins dix lettres.', badEmail: 'Vérifie l’e-mail.', tooMany: 'Tu as envoyé beaucoup de messages. Réessaie dans une heure.', failed: 'Le commentaire n’est pas parti. Vérifie ta connexion et renvoie-le.', noPage: 'Cette page n’a pas pu être affichée.', toPage: 'Aller à la page', go: 'Aller', bringing: 'Téléchargement du livre',
  },
  de: {
    subjects: { t: 'Grundtexte', a: 'Glaubenslehre', f: 'Fiqh', h: 'Hadith', q: 'Koran und seine Wissenschaften', s: 'Sira und Geschichte', m: 'Benehmen und Herz', w: 'Für Frauen', c: 'Für Kinder', d: 'Über den Islam', r: 'Sekten und Religionen', l: 'Arabische Sprache', o: 'Andere Themen' },
    lead: (x) => `${x}, jedes mit seiner Quelle`, search: 'Titel oder Verfasser', find: 'In allen Büchern suchen', none: 'Kein Buch hat diesen Namen. Versuche ein anderes Wort.',
    mine: 'Auf deinem Handy', saved: 'Deine gemerkten Bücher', langOf: 'Sprache der Bücher', allBooks: 'Alle Bücher', by: (x) => `Bücher von ${x}`,
    read: 'Lesen', goOn: (p) => `Weiter ab Seite ${p}`, once: 'Das Buch wird einmal geladen und öffnet sich dann ohne Internet.', download: 'Von der Quelle laden', volume: (n) => `Band ${n}`, only: 'An der Quelle lesen',
    reserved: 'Der Verlag behält die Rechte an diesem Buch, daher wird es hier erst mit seiner Erlaubnis gezeigt.', noFile: 'Dieses Buch gibt es nur auf seiner Seite bei der Quelle.', keep: 'Merken', kept: 'Gemerkt', share: 'Teilen', comment: 'Kommentar', notes: 'Notizen', about: 'Über das Buch', near: 'Ähnliche Bücher',
    myMarks: 'Lesezeichen', findNote: 'In deinen Notizen suchen', findMark: 'In deinen Lesezeichen suchen',
    bringTitle: 'Buch laden', bringOthers: 'Möchtest du es auch in anderen Sprachen?', bringNow: 'Laden',
    commentTitle: 'Dein Kommentar zum Buch', commentLead: 'Er erreicht Sabil Elmomneen mit dem Namen des Buches.', message: 'Deine Meinung', email: 'E-Mail (freiwillig)', send: 'Senden', thanks: 'Dein Kommentar ist angekommen. Möge Allah dich belohnen.', short: 'Schreibe mindestens zehn Buchstaben.', badEmail: 'Prüfe die E-Mail.', tooMany: 'Du hast viele Nachrichten gesendet. Versuche es in einer Stunde.', failed: 'Der Kommentar wurde nicht gesendet. Prüfe die Verbindung und sende ihn erneut.', noPage: 'Diese Seite konnte nicht gezeigt werden.', toPage: 'Zur Seite gehen', go: 'Los', bringing: 'Das Buch wird geladen',
  },
  pt: {
    subjects: { t: 'Textos de base', a: 'A crença', f: 'Fiqh', h: 'Hadith', q: 'O Alcorão e as suas ciências', s: 'Sira e história', m: 'Boas maneiras e o coração', w: 'Para a mulher', c: 'Para a criança', d: 'Sobre o Islão', r: 'Seitas e religiões', l: 'A língua árabe', o: 'Outros temas' },
    lead: (x) => `${x}, cada um com a sua fonte`, search: 'Título ou autor', find: 'Procurar em todos os livros', none: 'Nenhum livro tem este nome. Tente outra palavra.',
    mine: 'No seu telemóvel', saved: 'Os seus livros guardados', langOf: 'Língua dos livros', allBooks: 'Todos os livros', by: (x) => `Livros de ${x}`,
    read: 'Ler', goOn: (p) => `Continuar na página ${p}`, once: 'O livro é transferido uma vez e depois abre sem internet.', download: 'Transferir da fonte', volume: (n) => `Volume ${n}`, only: 'Ler na fonte',
    reserved: 'O editor reserva os direitos deste livro, por isso não é mostrado aqui até autorizar.', noFile: 'Este livro só está na sua página na fonte.', keep: 'Guardar', kept: 'Guardado', share: 'Partilhar', comment: 'Comentar', notes: 'Notas', about: 'Sobre o livro', near: 'Livros parecidos',
    myMarks: 'Marcadores', findNote: 'Procurar nas suas notas', findMark: 'Procurar nos seus marcadores',
    bringTitle: 'Transferir o livro', bringOthers: 'Quer também noutras línguas?', bringNow: 'Transferir',
    commentTitle: 'O seu comentário ao livro', commentLead: 'Chega a Sabil Elmomneen com o nome do livro.', message: 'A sua opinião', email: 'E-mail (opcional)', send: 'Enviar', thanks: 'O seu comentário chegou. Que Allah o recompense.', short: 'Escreva pelo menos dez letras.', badEmail: 'Verifique o e-mail.', tooMany: 'Enviou muitas mensagens. Tente daqui a uma hora.', failed: 'O comentário não foi enviado. Verifique a ligação e envie de novo.', noPage: 'Não foi possível mostrar esta página.', toPage: 'Ir para a página', go: 'Ir', bringing: 'A transferir o livro',
  },
};
