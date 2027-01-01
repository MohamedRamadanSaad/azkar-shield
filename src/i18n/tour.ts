/** «جولة في التطبيق» and «اكتشف درع المسلم», in the app's six languages. Names of sections come from their own words. */
import type { Discovery, TourStop } from '../domain/tour';
import type { Lang } from '../domain/types';

export interface TourText {
  readonly next: string;
  readonly skip: string;
  readonly done: string;
  /** «٢ من ٥». */
  readonly of: (n: string, m: string) => string;
  /** Its name in «المزيد». */
  readonly replay: string;
  readonly cards: string;
  readonly tasmee: string;
  readonly stops: Readonly<Record<TourStop, string>>;
  readonly discover: string;
  /** For a screen reader: the icon on home, with how many are left. */
  readonly discoverOpen: (left: string | null) => string;
  readonly found: string;
  readonly items: Readonly<Record<Discovery, string>>;
}

export const TOUR_TEXT: Readonly<Record<Lang, TourText>> = {
  ar: {
    next: 'التالي', skip: 'تخطٍّ', done: 'تم', of: (n, m) => `${n} من ${m}`, replay: 'جولة في التطبيق', cards: 'بطاقات الرئيسية', tasmee: 'التسميع',
    stops: {
      mail: 'هنا يصلك كل يوم مقال. الرقم الذهبي عدد ما لم تقرأه.',
      cards: 'اسحبها يمينًا ويسارًا: طالب العلم، الأكاديميات، المكتبة وغيرها.',
      azkar: 'أذكار الصباح والمساء بعدّادها، وفيها اللمبة لوضع التركيز.',
      quran: 'المصحف والتفسير، ومعه التسميع: تقرأ من حفظك والتطبيق يتابعك.',
      more: 'المكتبة الإسلامية، الأكاديميات، الإعدادات، وإعادة هذه الجولة.',
      lamp: 'اضغط اللمبة، فتظلم الشاشة ويبقى الذكر وعدّاده.',
    },
    discover: 'اكتشف درع المسلم', discoverOpen: (left) => (left ? `اكتشف درع المسلم، بقي: ${left}` : 'اكتشف درع المسلم'), found: 'فتحته من هنا',
    items: {
      mail: 'مقال جديد كل يوم، تتفاعل معه وتحفظه وتشاركه صورة.',
      focus: 'في الأذكار: اضغط اللمبة، فتظلم الشاشة ويبقى الذكر وعدّاده.',
      tasmee: 'في المصحف: اقرأ من حفظك والتطبيق يتابعك ويعلّم مواضع الخطأ.',
      library: 'كتب موثوقة تقرؤها داخل التطبيق، مع علاماتك وملاحظاتك.',
      talib: 'برنامج تحفظ فيه الأحاديث على مراحل، مع اختبار وشهادة.',
      academy: 'انضم إلى حلقة تحفيظ، أو شارك في مسابقة.',
      clips: 'تلاوات وتكبيرات تسمعها، وتجعلها صوت منبّهك.',
      riyadh: 'رياض الصالحين كاملًا، بأبوابه وعلامة حيث وقفت.',
      kunuz: 'مواقع إسلامية موثوقة، مرتبة حسب موضوعها.',
      stats: 'إنجازك في الأذكار يومًا بيوم.',
    },
  },
  en: {
    next: 'Next', skip: 'Skip', done: 'Done', of: (n, m) => `${n} of ${m}`, replay: 'Tour of the app', cards: 'Home cards', tasmee: 'Recitation check',
    stops: {
      mail: 'An article reaches you here every day. The gold number is how many you have not read.',
      cards: 'Swipe them left and right: Student of Knowledge, the academies, the library and more.',
      azkar: 'The morning and evening adhkar with their counter, and the lamp of focus mode.',
      quran: 'The mushaf and its tafsir, with the recitation check: you recite from memory and the app follows you.',
      more: 'The Islamic library, the academies, the settings, and this tour again.',
      lamp: 'Press the lamp: the screen goes dark, and the dhikr and its counter stay.',
    },
    discover: 'Discover Muslim Shield', discoverOpen: (left) => (left ? `Discover Muslim Shield, left: ${left}` : 'Discover Muslim Shield'), found: 'Opened from here',
    items: {
      mail: 'A new article every day: react to it, save it, and share it as a picture.',
      focus: 'In the adhkar: press the lamp, and the screen goes dark, all but the dhikr and its counter.',
      tasmee: 'In the mushaf: recite from memory, and the app follows you and marks the mistakes.',
      library: 'Trusted books to read inside the app, with your marks and notes.',
      talib: 'A programme to learn hadiths by heart in stages, with a test and a certificate.',
      academy: 'Join a memorisation circle, or take part in a contest.',
      clips: 'Recitations and takbeers to listen to, and to use as your alarm sound.',
      riyadh: 'Riyad as-Salihin in full, by its chapters, with a mark where you stopped.',
      kunuz: 'Trusted Islamic websites, arranged by subject.',
      stats: 'What you completed of the adhkar, day by day.',
    },
  },
  fr: {
    next: 'Suivant', skip: 'Passer', done: 'Terminé', of: (n, m) => `${n} sur ${m}`, replay: 'Visite de l’application', cards: 'Cartes de l’accueil', tasmee: 'Récitation de mémoire',
    stops: {
      mail: 'Un article vous parvient ici chaque jour. Le chiffre doré indique ceux que vous n’avez pas lus.',
      cards: 'Faites-les glisser à gauche et à droite : Étudiant en science, les académies, la bibliothèque et d’autres.',
      azkar: 'Les adhkar du matin et du soir avec leur compteur, et la lampe du mode concentration.',
      quran: 'Le mushaf et son tafsir, avec la récitation de mémoire : vous récitez et l’application vous suit.',
      more: 'La bibliothèque islamique, les académies, les réglages, et cette visite à nouveau.',
      lamp: 'Appuyez sur la lampe : l’écran s’assombrit, et le dhikr et son compteur restent.',
    },
    discover: 'Découvrir le Bouclier du musulman', discoverOpen: (left) => (left ? `Découvrir le Bouclier du musulman, restants : ${left}` : 'Découvrir le Bouclier du musulman'), found: 'Ouvert depuis ici',
    items: {
      mail: 'Un nouvel article chaque jour : réagissez, enregistrez-le et partagez-le en image.',
      focus: 'Dans les adhkar : appuyez sur la lampe, et l’écran s’assombrit, sauf le dhikr et son compteur.',
      tasmee: 'Dans le mushaf : récitez de mémoire, l’application vous suit et marque les erreurs.',
      library: 'Des livres fiables à lire dans l’application, avec vos marques et vos notes.',
      talib: 'Un programme pour mémoriser des hadiths par étapes, avec un test et un certificat.',
      academy: 'Rejoignez un cercle de mémorisation, ou participez à un concours.',
      clips: 'Des récitations et des takbirs à écouter, et à utiliser comme son de réveil.',
      riyadh: 'Riyad as-Salihin en entier, par chapitres, avec un repère là où vous vous êtes arrêté.',
      kunuz: 'Des sites islamiques fiables, classés par sujet.',
      stats: 'Ce que vous avez accompli des adhkar, jour après jour.',
    },
  },
  de: {
    next: 'Weiter', skip: 'Überspringen', done: 'Fertig', of: (n, m) => `${n} von ${m}`, replay: 'Rundgang durch die App', cards: 'Karten der Startseite', tasmee: 'Auswendig-Vortrag',
    stops: {
      mail: 'Hier erreicht dich jeden Tag ein Artikel. Die goldene Zahl zeigt, wie viele du noch nicht gelesen hast.',
      cards: 'Wische sie nach links und rechts: Student des Wissens, die Akademien, die Bibliothek und mehr.',
      azkar: 'Die Adhkar des Morgens und des Abends mit ihrem Zähler, und die Lampe des Fokus-Modus.',
      quran: 'Der Mushaf und sein Tafsir, dazu der Auswendig-Vortrag: Du trägst vor, und die App folgt dir.',
      more: 'Die islamische Bibliothek, die Akademien, die Einstellungen und dieser Rundgang noch einmal.',
      lamp: 'Drücke die Lampe: Der Bildschirm wird dunkel, der Dhikr und sein Zähler bleiben.',
    },
    discover: 'Schild des Muslims entdecken', discoverOpen: (left) => (left ? `Schild des Muslims entdecken, übrig: ${left}` : 'Schild des Muslims entdecken'), found: 'Von hier geöffnet',
    items: {
      mail: 'Jeden Tag ein neuer Artikel: reagiere darauf, speichere ihn und teile ihn als Bild.',
      focus: 'In den Adhkar: Drücke die Lampe, und der Bildschirm wird dunkel, bis auf den Dhikr und seinen Zähler.',
      tasmee: 'Im Mushaf: Trage auswendig vor, die App folgt dir und markiert die Fehler.',
      library: 'Verlässliche Bücher zum Lesen in der App, mit deinen Markierungen und Notizen.',
      talib: 'Ein Programm, um Hadithe in Stufen auswendig zu lernen, mit Test und Urkunde.',
      academy: 'Tritt einem Hifz-Kreis bei oder nimm an einem Wettbewerb teil.',
      clips: 'Rezitationen und Takbire zum Anhören und als Weckton.',
      riyadh: 'Riyad as-Salihin vollständig, nach Kapiteln, mit einer Marke, wo du aufgehört hast.',
      kunuz: 'Verlässliche islamische Webseiten, nach Themen geordnet.',
      stats: 'Was du von den Adhkar vollendet hast, Tag für Tag.',
    },
  },
  pt: {
    next: 'Seguinte', skip: 'Saltar', done: 'Concluído', of: (n, m) => `${n} de ${m}`, replay: 'Visita à aplicação', cards: 'Cartões do início', tasmee: 'Recitação de memória',
    stops: {
      mail: 'Aqui chega-lhe um artigo todos os dias. O número dourado indica os que ainda não leu.',
      cards: 'Deslize-os para a esquerda e para a direita: Estudante do conhecimento, as academias, a biblioteca e mais.',
      azkar: 'Os adhkar da manhã e da tarde com o seu contador, e a lâmpada do modo de foco.',
      quran: 'O mushaf e o seu tafsir, com a recitação de memória: recita e a aplicação acompanha-o.',
      more: 'A biblioteca islâmica, as academias, as definições, e esta visita outra vez.',
      lamp: 'Toque na lâmpada: o ecrã escurece, e ficam o dhikr e o seu contador.',
    },
    discover: 'Descobrir o Escudo do Muçulmano', discoverOpen: (left) => (left ? `Descobrir o Escudo do Muçulmano, restam: ${left}` : 'Descobrir o Escudo do Muçulmano'), found: 'Aberto a partir daqui',
    items: {
      mail: 'Um artigo novo todos os dias: reaja, guarde-o e partilhe-o como imagem.',
      focus: 'Nos adhkar: toque na lâmpada, e o ecrã escurece, ficando só o dhikr e o seu contador.',
      tasmee: 'No mushaf: recite de memória, a aplicação acompanha-o e assinala os erros.',
      library: 'Livros fiáveis para ler na aplicação, com as suas marcas e notas.',
      talib: 'Um programa para memorizar hadiths por etapas, com teste e certificado.',
      academy: 'Junte-se a um círculo de memorização, ou participe num concurso.',
      clips: 'Recitações e takbirs para ouvir, e para usar como som do alarme.',
      riyadh: 'Riyad as-Salihin completo, por capítulos, com uma marca onde parou.',
      kunuz: 'Sítios islâmicos fiáveis, organizados por tema.',
      stats: 'O que concluiu dos adhkar, dia após dia.',
    },
  },
  ur: {
    next: 'اگلا', skip: 'چھوڑیں', done: 'مکمل', of: (n, m) => `${m} میں سے ${n}`, replay: 'ایپ کی سیر', cards: 'ہوم کے کارڈ', tasmee: 'حفظ سنانا',
    stops: {
      mail: 'یہاں ہر روز ایک مضمون آپ تک پہنچتا ہے۔ سنہری عدد ان مضامین کی تعداد ہے جو آپ نے نہیں پڑھے۔',
      cards: 'انہیں دائیں بائیں سرکائیں: طالبِ علم، اکیڈمیاں، لائبریری اور دیگر۔',
      azkar: 'صبح و شام کے اذکار اپنی گنتی کے ساتھ، اور یکسوئی کے انداز کا لیمپ۔',
      quran: 'مصحف اور اس کی تفسیر، ساتھ حفظ سنانا: آپ حفظ سے پڑھیں اور ایپ آپ کے ساتھ چلتی ہے۔',
      more: 'اسلامی لائبریری، اکیڈمیاں، ترتیبات، اور یہی سیر دوبارہ۔',
      lamp: 'لیمپ دبائیں: اسکرین تاریک ہو جاتی ہے، اور ذکر اور اس کی گنتی باقی رہتی ہے۔',
    },
    discover: 'درع المسلم کو دریافت کریں', discoverOpen: (left) => (left ? `درع المسلم کو دریافت کریں، باقی: ${left}` : 'درع المسلم کو دریافت کریں'), found: 'یہاں سے کھولا گیا',
    items: {
      mail: 'ہر روز ایک نیا مضمون: اس پر اپنا کلمہ دیں، محفوظ کریں اور تصویر کی صورت میں شیئر کریں۔',
      focus: 'اذکار میں: لیمپ دبائیں، اور ذکر اور اس کی گنتی کے سوا اسکرین تاریک ہو جاتی ہے۔',
      tasmee: 'مصحف میں: حفظ سے پڑھیں، ایپ آپ کے ساتھ چلتی ہے اور غلطیوں کی نشان دہی کرتی ہے۔',
      library: 'معتبر کتابیں ایپ کے اندر پڑھیں، اپنے نشانات اور نوٹس کے ساتھ۔',
      talib: 'احادیث کو مرحلہ وار حفظ کرنے کا پروگرام، امتحان اور سند کے ساتھ۔',
      academy: 'حفظ کے حلقے میں شامل ہوں، یا مقابلے میں حصہ لیں۔',
      clips: 'تلاوتیں اور تکبیرات سنیں، اور انہیں اپنے الارم کی آواز بنائیں۔',
      riyadh: 'ریاض الصالحین مکمل، ابواب کے ساتھ، اور جہاں آپ رکے وہاں نشان۔',
      kunuz: 'معتبر اسلامی ویب سائٹیں، موضوع کے لحاظ سے مرتب۔',
      stats: 'اذکار میں آپ کی تکمیل، دن بہ دن۔',
    },
  },
};
