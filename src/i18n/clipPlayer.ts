/** The cards and the parts of «مختارات صوتية», in the app's six languages. */
import type { Lang } from '../domain/types';

export interface ClipPlayerText {
  readonly all: string;
  readonly search: string;
  readonly none: string;
  readonly play: (name: string) => string;
  readonly pause: (name: string) => string;
  readonly place: string;
  /** «٠:٢٣ من ١:٠٨». */
  readonly at: (at: string, length: string) => string;
  readonly loading: string;
  readonly failed: string;
  readonly download: (name: string) => string;
  readonly onPhone: (name: string) => string;
  /** The button's own words, and what it says once the whole clip is on the phone. */
  readonly bring: string;
  readonly offline: string;
  readonly remove: string;
  readonly removeYes: string;
  /** The heart: what it does, and how many there are. */
  readonly like: (name: string) => string;
  readonly unlike: (name: string) => string;
  readonly likes: (n: string) => string;
}

export const CLIP_PLAYER_TEXT: Readonly<Record<Lang, ClipPlayerText>> = {
  ar: {
    all: 'الكل',
    search: 'ابحث في المقاطع',
    none: 'لا مقطع بهذا الاسم.',
    play: (n) => `تشغيل ${n}`,
    pause: (n) => `إيقاف ${n} مؤقتًا`,
    place: 'موضع التشغيل',
    at: (a, l) => `${a} من ${l}`,
    loading: 'جارٍ التشغيل…',
    failed: 'تعذّر تشغيل المقطع. تأكد من الإنترنت ثم حاول مرة أخرى.',
    download: (n) => `تحميل ${n} ليعمل بلا إنترنت`,
    onPhone: (n) => `${n} محمّل على الهاتف`,
    bring: 'تحميل',
    offline: 'متاح بلا إنترنت',
    remove: 'هل تحذف المقطع من هاتفك؟ يمكنك سماعه من الإنترنت وتحميله مرة أخرى متى شئت.',
    removeYes: 'نعم، احذفه',
    like: (n) => `الإعجاب بـ${n}`,
    unlike: (n) => `إلغاء الإعجاب بـ${n}`,
    likes: (n) => `عدد المعجبين ${n}`,
  },
  en: {
    all: 'All',
    search: 'Search the clips',
    none: 'No clip with this name.',
    play: (n) => `Play ${n}`,
    pause: (n) => `Pause ${n}`,
    place: 'Playback position',
    at: (a, l) => `${a} of ${l}`,
    loading: 'Starting…',
    failed: 'The clip could not be played. Check your internet connection, then try again.',
    download: (n) => `Download ${n} to play it without internet`,
    onPhone: (n) => `${n} is on your phone`,
    bring: 'Download',
    offline: 'Available offline',
    remove: 'Remove this clip from your phone? You can still play it online and download it again at any time.',
    removeYes: 'Yes, remove it',
    like: (n) => `Like ${n}`,
    unlike: (n) => `Take back the like of ${n}`,
    likes: (n) => `${n} likes`,
  },
  fr: {
    all: 'Tout',
    search: 'Rechercher',
    none: 'Aucun extrait de ce nom.',
    play: (n) => `Écouter ${n}`,
    pause: (n) => `Mettre ${n} en pause`,
    place: 'Position de lecture',
    at: (a, l) => `${a} sur ${l}`,
    loading: 'Démarrage…',
    failed: 'Impossible de lire l’extrait. Vérifiez votre connexion internet, puis réessayez.',
    download: (n) => `Télécharger ${n} pour l’écouter sans internet`,
    onPhone: (n) => `${n} est sur votre téléphone`,
    bring: 'Télécharger',
    offline: 'Disponible hors ligne',
    remove: 'Supprimer cet extrait de votre téléphone ? Vous pourrez toujours l’écouter en ligne et le télécharger à nouveau.',
    removeYes: 'Oui, supprimer',
    like: (n) => `Aimer ${n}`,
    unlike: (n) => `Ne plus aimer ${n}`,
    likes: (n) => `J’aime : ${n}`,
  },
  de: {
    all: 'Alle',
    search: 'Clips durchsuchen',
    none: 'Kein Clip mit diesem Namen.',
    play: (n) => `${n} abspielen`,
    pause: (n) => `${n} anhalten`,
    place: 'Wiedergabeposition',
    at: (a, l) => `${a} von ${l}`,
    loading: 'Wird gestartet…',
    failed: 'Der Clip konnte nicht abgespielt werden. Prüfen Sie die Internetverbindung und versuchen Sie es erneut.',
    download: (n) => `${n} herunterladen, um ihn ohne Internet zu hören`,
    onPhone: (n) => `${n} ist auf Ihrem Telefon`,
    bring: 'Herunterladen',
    offline: 'Offline verfügbar',
    remove: 'Diesen Clip von Ihrem Telefon löschen? Sie können ihn weiterhin online hören und jederzeit wieder herunterladen.',
    removeYes: 'Ja, löschen',
    like: (n) => `${n} gefällt mir`,
    unlike: (n) => `Gefällt mir für ${n} zurücknehmen`,
    likes: (n) => `Gefällt mir: ${n}`,
  },
  pt: {
    all: 'Tudo',
    search: 'Pesquisar',
    none: 'Nenhum clipe com este nome.',
    play: (n) => `Ouvir ${n}`,
    pause: (n) => `Pausar ${n}`,
    place: 'Posição da reprodução',
    at: (a, l) => `${a} de ${l}`,
    loading: 'A iniciar…',
    failed: 'Não foi possível reproduzir o clipe. Verifique a ligação à internet e tente novamente.',
    download: (n) => `Transferir ${n} para ouvir sem internet`,
    onPhone: (n) => `${n} está no seu telemóvel`,
    bring: 'Transferir',
    offline: 'Disponível offline',
    remove: 'Eliminar este clipe do seu telemóvel? Pode continuar a ouvi-lo online e transferi-lo novamente quando quiser.',
    removeYes: 'Sim, eliminar',
    like: (n) => `Gostar de ${n}`,
    unlike: (n) => `Deixar de gostar de ${n}`,
    likes: (n) => `Gostos: ${n}`,
  },
  ur: {
    all: 'سب',
    search: 'آوازوں میں تلاش کریں',
    none: 'اس نام کی کوئی آواز نہیں ملی۔',
    play: (n) => `${n} چلائیں`,
    pause: (n) => `${n} روکیں`,
    place: 'چلنے کا مقام',
    at: (a, l) => `${l} میں سے ${a}`,
    loading: 'شروع ہو رہی ہے…',
    failed: 'آواز نہیں چل سکی۔ انٹرنیٹ چیک کریں، پھر دوبارہ کوشش کریں۔',
    download: (n) => `${n} ڈاؤن لوڈ کریں تاکہ انٹرنیٹ کے بغیر چلے`,
    onPhone: (n) => `${n} آپ کے فون پر موجود ہے`,
    bring: 'ڈاؤن لوڈ کریں',
    offline: 'انٹرنیٹ کے بغیر دستیاب',
    remove: 'کیا یہ آواز اپنے فون سے حذف کریں؟ آپ اسے انٹرنیٹ سے سن سکتے ہیں اور جب چاہیں دوبارہ ڈاؤن لوڈ کر سکتے ہیں۔',
    removeYes: 'ہاں، حذف کریں',
    like: (n) => `${n} پسند کریں`,
    unlike: (n) => `${n} کی پسند واپس لیں`,
    likes: (n) => `پسند: ${n}`,
  },
};
