/** «بريد درع المسلم», in the app's six languages. The articles themselves are in Arabic, as they are written. */
import type { Lang } from '../domain/types';

export interface LettersText {
  readonly title: string;
  /** What points at the icon while an article has not been opened. */
  readonly fresh: string;
  readonly daily: string;
  readonly open: (unread: string | null) => string;
  readonly all: string;
  readonly read: string;
  readonly watch: string;
  readonly video: string;
  readonly minutes: (n: number, shown: string) => string;
  readonly next: string;
  readonly previous: string;
  readonly unread: string;
  readonly loading: string;
  readonly ten: string;
  readonly end: string;
  readonly empty: string;
  readonly offline: string;
  readonly retry: string;
  readonly saved: string;
  readonly noSaved: string;
  readonly save: string;
  readonly unsave: string;
  readonly larger: string;
  readonly smaller: string;
  readonly share: string;
  readonly sharePicture: string;
  /** What is sent: the whole article as a message, or a picture with its beginning. */
  readonly asText: string;
  readonly asPicture: string;
  /** «مقالات اليوم: ٣», over a day of more than one. */
  readonly ofDay: (n: string) => string;
  /** «١ من ٣». */
  readonly nth: (n: string, of: string) => string;
  readonly another: string;
  readonly preparing: string;
  readonly words: readonly [string, string, string, string];
  readonly react: string;
  readonly others: string;
  readonly saidBy: (n: string) => string;
  readonly opens: (n: string) => string;
  /** `x`: minutes and seconds, «١:٤٠». */
  readonly average: (x: string) => string;
  readonly notSent: string;
  readonly step: string;
  readonly gone: string;
  /** A part of the mail could not be drawn (LettersGuard). */
  readonly broken: string;
}

export const LETTERS_TEXT: Readonly<Record<Lang, LettersText>> = {
  ar: {
    title: 'بريد درع المسلم', fresh: 'مقال جديد', daily: 'مقال كل يوم', open: (n) => (n ? `بريد درع المسلم، الجديد: ${n}` : 'بريد درع المسلم'),
    all: 'جميع ما سبق', read: 'اقرأ', watch: 'مشاهدة', video: 'فيديو', minutes: (n, s) => (n === 1 ? 'قراءة دقيقة' : n === 2 ? 'قراءة دقيقتين' : n <= 10 ? `قراءة ${s} دقائق` : `قراءة ${s} دقيقة`),
    next: 'المقال الأقدم', previous: 'المقال الأحدث', unread: 'لم يُقرأ', loading: 'تحميل المقالات', ten: 'تحميل عشرة مقالات أخرى', end: 'هذه كل المقالات',
    empty: 'يصلك هنا أول مقال قريبًا إن شاء الله.', offline: 'لا يوجد اتصال بالإنترنت.', retry: 'إعادة المحاولة',
    saved: 'المحفوظة', noSaved: 'لم تحفظ أي مقال بعد. افتح مقالًا واضغط علامة الحفظ.', save: 'حفظ المقال', unsave: 'إزالة من المحفوظة', larger: 'تكبير الخط', smaller: 'تصغير الخط',
    share: 'مشاركة', sharePicture: 'شارك المقال', asText: 'المقال كاملًا في رسالة', asPicture: 'صورة مع أول المقال', ofDay: (n) => `مقالات هذا اليوم: ${n}`, nth: (n, of) => `${n} من ${of}`, another: 'صورة أخرى', preparing: 'تجهيز الصورة',
    words: ['أعجبني', 'جزاكم الله خيرًا', 'ما شاء الله', 'آمين'], react: 'التفاعل مع المقال', others: 'كلمات أخرى', opens: (n) => `عدد مرات الفتح: ${n}`, average: (x) => `متوسط القراءة ${x}`, saidBy: (n) => `عدد المتفاعلين مع المقال: ${n}`, notSent: 'لم تصل كلمتك. تأكد من الإنترنت ثم حاول.',
    step: 'خطوة اليوم', gone: 'لم يعد هذا المقال متاحًا.', broken: 'تعذّر عرض البريد الآن.',
  },
  en: {
    title: 'Shield Mail', fresh: 'New article', daily: 'An article every day, in Arabic', open: (n) => (n ? `Shield Mail, new: ${n}` : 'Shield Mail'),
    all: 'All articles', read: 'Read', watch: 'Watch', video: 'Video', minutes: (n, s) => (n === 1 ? '1 minute read' : `${s} minutes read`),
    next: 'Older article', previous: 'Newer article', unread: 'Unread', loading: 'Loading the articles', ten: 'Loading ten more', end: 'These are all the articles',
    empty: 'The first article will reach you here soon, in sha Allah.', offline: 'No internet connection.', retry: 'Try again',
    saved: 'Saved', noSaved: 'Nothing saved yet. Open an article and press the bookmark.', save: 'Save the article', unsave: 'Remove from saved', larger: 'Larger text', smaller: 'Smaller text',
    share: 'Share', sharePicture: 'Share the article', asText: 'The whole article in a message', asPicture: 'A picture with its beginning', ofDay: (n) => `Articles of this day: ${n}`, nth: (n, of) => `${n} of ${of}`, another: 'Another picture', preparing: 'Preparing the picture',
    words: ['I like it', 'Jazakum Allahu khayran', 'Ma sha’ Allah', 'Ameen'], react: 'React to the article', others: 'Other words', opens: (n) => `Times opened: ${n}`, average: (x) => `Average read ${x}`, saidBy: (n) => `Reactions to the article: ${n}`, notSent: 'Your word was not sent. Check your connection and try again.',
    step: 'Step of the day', gone: 'This article is no longer available.', broken: 'The mail cannot be shown right now.',
  },
  fr: {
    title: 'Courrier du Bouclier', fresh: 'Nouvel article', daily: 'Un article par jour, en arabe', open: (n) => (n ? `Courrier du Bouclier, nouveaux : ${n}` : 'Courrier du Bouclier'),
    all: 'Tous les articles', read: 'Lire', watch: 'Regarder', video: 'Vidéo', minutes: (n, s) => (n === 1 ? '1 minute de lecture' : `${s} minutes de lecture`),
    next: 'Article plus ancien', previous: 'Article plus récent', unread: 'Non lu', loading: 'Chargement des articles', ten: 'Chargement de dix autres', end: 'Vous avez tous les articles',
    empty: 'Le premier article vous parviendra ici bientôt, in cha Allah.', offline: 'Pas de connexion internet.', retry: 'Réessayer',
    saved: 'Enregistrés', noSaved: 'Rien d’enregistré. Ouvrez un article et touchez le signet.', save: 'Enregistrer l’article', unsave: 'Retirer des enregistrés', larger: 'Agrandir le texte', smaller: 'Réduire le texte',
    share: 'Partager', sharePicture: 'Partager l’article', asText: 'L’article entier en message', asPicture: 'Une image avec le début', ofDay: (n) => `Articles de ce jour : ${n}`, nth: (n, of) => `${n} sur ${of}`, another: 'Autre image', preparing: 'Préparation de l’image',
    words: ['J’aime', 'Jazakoum Allahou khayran', 'Ma cha’ Allah', 'Amine'], react: 'Réagir à l’article', others: 'Autres mots', opens: (n) => `Ouvertures : ${n}`, average: (x) => `Lecture moyenne ${x}`, saidBy: (n) => `Réactions à l’article : ${n}`, notSent: 'Votre mot n’est pas parti. Vérifiez la connexion et réessayez.',
    step: 'Pas du jour', gone: 'Cet article n’est plus disponible.', broken: 'Le courrier ne peut pas être affiché pour le moment.',
  },
  de: {
    title: 'Schild-Post', fresh: 'Neuer Artikel', daily: 'Jeden Tag ein Artikel, auf Arabisch', open: (n) => (n ? `Schild-Post, neu: ${n}` : 'Schild-Post'),
    all: 'Alle Artikel', read: 'Lesen', watch: 'Ansehen', video: 'Video', minutes: (n, s) => (n === 1 ? '1 Minute Lesezeit' : `${s} Minuten Lesezeit`),
    next: 'Älterer Artikel', previous: 'Neuerer Artikel', unread: 'Ungelesen', loading: 'Artikel werden geladen', ten: 'Zehn weitere werden geladen', end: 'Das sind alle Artikel',
    empty: 'Der erste Artikel erreicht dich hier bald, in scha’ Allah.', offline: 'Keine Internetverbindung.', retry: 'Erneut versuchen',
    saved: 'Gespeichert', noSaved: 'Noch nichts gespeichert. Öffne einen Artikel und tippe auf das Lesezeichen.', save: 'Artikel speichern', unsave: 'Aus Gespeichert entfernen', larger: 'Größerer Text', smaller: 'Kleinerer Text',
    share: 'Teilen', sharePicture: 'Artikel teilen', asText: 'Ganzer Artikel als Nachricht', asPicture: 'Bild mit dem Anfang', ofDay: (n) => `Artikel dieses Tages: ${n}`, nth: (n, of) => `${n} von ${of}`, another: 'Anderes Bild', preparing: 'Bild wird vorbereitet',
    words: ['Gefällt mir', 'Dschazakum Allahu khairan', 'Ma scha’ Allah', 'Amin'], react: 'Auf den Artikel reagieren', others: 'Andere Worte', opens: (n) => `Geöffnet: ${n} Mal`, average: (x) => `Ø Lesezeit ${x}`, saidBy: (n) => `Reaktionen auf den Artikel: ${n}`, notSent: 'Dein Wort kam nicht an. Prüfe die Verbindung und versuche es erneut.',
    step: 'Schritt des Tages', gone: 'Dieser Artikel ist nicht mehr verfügbar.', broken: 'Die Post kann gerade nicht angezeigt werden.',
  },
  pt: {
    title: 'Correio do Escudo', fresh: 'Novo artigo', daily: 'Um artigo por dia, em árabe', open: (n) => (n ? `Correio do Escudo, novos: ${n}` : 'Correio do Escudo'),
    all: 'Todos os artigos', read: 'Ler', watch: 'Ver', video: 'Vídeo', minutes: (n, s) => (n === 1 ? '1 minuto de leitura' : `${s} minutos de leitura`),
    next: 'Artigo mais antigo', previous: 'Artigo mais recente', unread: 'Não lido', loading: 'A carregar os artigos', ten: 'A carregar mais dez', end: 'Estes são todos os artigos',
    empty: 'O primeiro artigo chegará aqui em breve, in sha’ Allah.', offline: 'Sem ligação à internet.', retry: 'Tentar de novo',
    saved: 'Guardados', noSaved: 'Nada guardado. Abra um artigo e toque no marcador.', save: 'Guardar o artigo', unsave: 'Retirar dos guardados', larger: 'Aumentar o texto', smaller: 'Diminuir o texto',
    share: 'Partilhar', sharePicture: 'Partilhar o artigo', asText: 'O artigo inteiro numa mensagem', asPicture: 'Uma imagem com o início', ofDay: (n) => `Artigos deste dia: ${n}`, nth: (n, of) => `${n} de ${of}`, another: 'Outra imagem', preparing: 'A preparar a imagem',
    words: ['Gosto', 'Jazakum Allahu khairan', 'Ma sha’ Allah', 'Amin'], react: 'Reagir ao artigo', others: 'Outras palavras', opens: (n) => `Aberturas: ${n}`, average: (x) => `Leitura média ${x}`, saidBy: (n) => `Reações ao artigo: ${n}`, notSent: 'A sua palavra não chegou. Verifique a ligação e tente de novo.',
    step: 'Passo do dia', gone: 'Este artigo já não está disponível.', broken: 'Não é possível mostrar o correio neste momento.',
  },
  ur: {
    title: 'ڈاک درع المسلم', fresh: 'نیا مضمون', daily: 'ہر روز ایک مضمون، عربی میں', open: (n) => (n ? `ڈاک درع المسلم، نئے: ${n}` : 'ڈاک درع المسلم'),
    all: 'تمام مضامین', read: 'پڑھیں', watch: 'دیکھیں', video: 'ویڈیو', minutes: (_, s) => `${s} منٹ کا مطالعہ`,
    next: 'پرانا مضمون', previous: 'نیا مضمون', unread: 'پڑھا نہیں گیا', loading: 'مضامین آ رہے ہیں', ten: 'مزید دس مضامین آ رہے ہیں', end: 'یہی تمام مضامین ہیں',
    empty: 'پہلا مضمون ان شاء اللہ جلد یہاں پہنچے گا۔', offline: 'انٹرنیٹ دستیاب نہیں۔', retry: 'دوبارہ کوشش کریں',
    saved: 'محفوظ', noSaved: 'ابھی کوئی مضمون محفوظ نہیں۔ مضمون کھول کر نشان دبائیں۔', save: 'مضمون محفوظ کریں', unsave: 'محفوظ سے ہٹائیں', larger: 'بڑا خط', smaller: 'چھوٹا خط',
    share: 'شیئر کریں', sharePicture: 'مضمون شیئر کریں', asText: 'پورا مضمون پیغام میں', asPicture: 'تصویر، مضمون کے آغاز کے ساتھ', ofDay: (n) => `اس دن کے مضامین: ${n}`, nth: (n, of) => `${of} میں سے ${n}`, another: 'دوسری تصویر', preparing: 'تصویر تیار ہو رہی ہے',
    words: ['پسند آیا', 'جزاکم اللہ خیرًا', 'ما شاء اللہ', 'آمین'], react: 'مضمون پر ردعمل', others: 'دوسرے کلمات', opens: (n) => `کھولنے کی تعداد: ${n}`, average: (x) => `اوسط مطالعہ ${x}`, saidBy: (n) => `مضمون پر ردعمل: ${n}`, notSent: 'آپ کا کلمہ نہیں پہنچا۔ انٹرنیٹ دیکھ کر دوبارہ کوشش کریں۔',
    step: 'آج کا قدم', gone: 'یہ مضمون اب دستیاب نہیں۔', broken: 'ڈاک اس وقت نہیں دکھائی جا سکتی۔',
  },
};
