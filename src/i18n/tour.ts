/** «جولة في التطبيق» and «اكتشف درع المسلم», in the app's six languages. Names of sections come from their own words. */
import type { Discovery, Tile, TourStop } from '../domain/tour';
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
  /** The pages of «المزيد» that are not among `items`, in the walk. */
  readonly tiles: Readonly<Record<Tile, string>>;
}

export const TOUR_TEXT: Readonly<Record<Lang, TourText>> = {
  ar: {
    next: 'التالي', skip: 'تخطٍّ', done: 'تم', of: (n, m) => `${n} من ${m}`, replay: 'جولة في التطبيق', cards: 'بطاقات الرئيسية', tasmee: 'التسميع',
    stops: {
      mail: 'هنا يصلك كل يوم مقال. الرقم الذهبي عدد ما لم تقرأه.',
      cards: 'اسحبها يمينًا ويسارًا: طالب العلم، الأكاديميات، المكتبة وغيرها.',
      azkar: 'أذكار الصباح والمساء بعدّادها، وفيها اللمبة لوضع التركيز.',
      quran: 'المصحف والتفسير، ومعه التسميع: تقرأ من حفظك والتطبيق يتابعك.',
      more: 'هنا بقية أقسام التطبيق. اضغط «التالي» لنفتحها ونمر عليها.',
      discover: 'قائمة بأهم ما في التطبيق، وعليها عدد ما لم تفتحه بعد.',
      times: 'اضغط أي صلاة لتضبط أذانها، ومنبّهًا قبلها، وصوت كل منهما.',
      teach: 'يقرأ القارئ الآية، ثم يترك لك وقتًا لتردّدها خلفه.',
      nawawi: 'تحفظ الأربعين النووية حديثًا بعد حديث، ونجومها تعدّ ما حفظت.',
      misbaha: 'سبّح باللمس، واختر الذكر والعدد. اضغطها وأنت فيها لتصل إلى أذكارك السريعة.',
      hisn: 'أدعية وأذكار كل أحوالك: السفر، الطعام، الكرب وغيرها.',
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
      clips: 'منشاويات وابتهالات ومقاطع قرآنية، تسمعها والهاتف مقفل، أو تجعلها منبّهك.',
      riyadh: 'رياض الصالحين كاملًا، بأبوابه وعلامة حيث وقفت.',
      kunuz: 'مواقع إسلامية موثوقة، مرتبة حسب موضوعها.',
      stats: 'إنجازك في الأذكار يومًا بيوم.',
    },
    tiles: {
      wird: 'ختمة بقدر ما تستطيع: تختار المدة، ونقسم لك ورد كل يوم.',
      hadith: 'أحاديث مصنّفة حسب الموضوع، مع شرحها ودرجتها.',
      ask: 'عندك كتاب تريد أن يقرأه الناس؟ أرسله من هنا لنراجعه.',
      calendar: 'التقويم الهجري والميلادي، ومواقيت الصلاة في أي يوم.',
      qibla: 'بوصلة تدلّك على اتجاه الكعبة من مكانك.',
      settings: 'اللغة والمظهر والمؤذن والتنبيهات. وتعيد هذه الجولة من جوارها متى شئت.',
    },
  },
  en: {
    next: 'Next', skip: 'Skip', done: 'Done', of: (n, m) => `${n} of ${m}`, replay: 'Tour of the app', cards: 'Home cards', tasmee: 'Recitation check',
    stops: {
      mail: 'An article reaches you here every day. The gold number is how many you have not read.',
      cards: 'Swipe them left and right: Student of Knowledge, the academies, the library and more.',
      azkar: 'The morning and evening adhkar with their counter, and the lamp of focus mode.',
      quran: 'The mushaf and its tafsir, with the recitation check: you recite from memory and the app follows you.',
      more: 'The rest of the app is here. Press “Next” to open it and go through it.',
      discover: 'A list of the best of the app, with how many you have not opened yet.',
      times: 'Press any prayer to set its adhan, an alarm before it, and the sound of each.',
      teach: 'The reciter reads the ayah, then leaves you time to repeat it after him.',
      nawawi: 'Learn the Forty of an-Nawawi hadith by hadith; its stars count what you know.',
      misbaha: 'Count with a touch, and choose the dhikr and the number. Press it again while you are in it for your quick adhkar.',
      hisn: 'Duas and adhkar for every moment: travel, food, distress and more.',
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
      clips: 'Recitations and devotional chants, heard with the phone locked, or used as your alarm.',
      riyadh: 'Riyad as-Salihin in full, by its chapters, with a mark where you stopped.',
      kunuz: 'Trusted Islamic websites, arranged by subject.',
      stats: 'What you completed of the adhkar, day by day.',
    },
    tiles: {
      wird: 'A khatmah at your own pace: you choose how long, and each day’s portion is set for you.',
      hadith: 'Hadiths arranged by subject, with their explanation and grade.',
      ask: 'Have a book you want people to read? Send it from here for review.',
      calendar: 'The Hijri and Gregorian calendar, with the prayer times of any day.',
      qibla: 'A compass that shows the direction of the Kaaba from where you are.',
      settings: 'Language, look, muezzin and notifications. The tour beside it can be taken again at any time.',
    },
  },
  fr: {
    next: 'Suivant', skip: 'Passer', done: 'Terminé', of: (n, m) => `${n} sur ${m}`, replay: 'Visite de l’application', cards: 'Cartes de l’accueil', tasmee: 'Récitation de mémoire',
    stops: {
      mail: 'Un article vous parvient ici chaque jour. Le chiffre doré indique ceux que vous n’avez pas lus.',
      cards: 'Faites-les glisser à gauche et à droite : Étudiant en science, les académies, la bibliothèque et d’autres.',
      azkar: 'Les adhkar du matin et du soir avec leur compteur, et la lampe du mode concentration.',
      quran: 'Le mushaf et son tafsir, avec la récitation de mémoire : vous récitez et l’application vous suit.',
      more: 'Le reste de l’application est ici. Appuyez sur « Suivant » pour l’ouvrir et le parcourir.',
      discover: 'Une liste de l’essentiel de l’application, avec le nombre de ce que vous n’avez pas encore ouvert.',
      times: 'Appuyez sur une prière pour régler son adhan, une alarme avant elle, et le son de chacun.',
      teach: 'Le récitateur lit le verset, puis vous laisse le temps de le répéter après lui.',
      nawawi: 'Mémorisez les Quarante de an-Nawawi hadith par hadith ; ses étoiles comptent ce que vous savez.',
      misbaha: 'Comptez d’un toucher, et choisissez le dhikr et le nombre. Appuyez à nouveau dessus pour vos adhkar rapides.',
      hisn: 'Des invocations pour chaque moment : voyage, repas, détresse et d’autres.',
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
      clips: 'Des récitations et des chants d’invocation, à écouter téléphone verrouillé, ou comme alarme.',
      riyadh: 'Riyad as-Salihin en entier, par chapitres, avec un repère là où vous vous êtes arrêté.',
      kunuz: 'Des sites islamiques fiables, classés par sujet.',
      stats: 'Ce que vous avez accompli des adhkar, jour après jour.',
    },
    tiles: {
      wird: 'Une khatma à votre rythme : vous choisissez la durée, et la part de chaque jour est fixée pour vous.',
      hadith: 'Des hadiths classés par sujet, avec leur explication et leur degré.',
      ask: 'Vous avez un livre à faire lire ? Envoyez-le d’ici pour examen.',
      calendar: 'Le calendrier hégirien et grégorien, avec les heures de prière de chaque jour.',
      qibla: 'Une boussole qui indique la direction de la Kaaba depuis votre lieu.',
      settings: 'Langue, apparence, muezzin et notifications. La visite, juste à côté, peut être reprise à tout moment.',
    },
  },
  de: {
    next: 'Weiter', skip: 'Überspringen', done: 'Fertig', of: (n, m) => `${n} von ${m}`, replay: 'Rundgang durch die App', cards: 'Karten der Startseite', tasmee: 'Auswendig-Vortrag',
    stops: {
      mail: 'Hier erreicht dich jeden Tag ein Artikel. Die goldene Zahl zeigt, wie viele du noch nicht gelesen hast.',
      cards: 'Wische sie nach links und rechts: Student des Wissens, die Akademien, die Bibliothek und mehr.',
      azkar: 'Die Adhkar des Morgens und des Abends mit ihrem Zähler, und die Lampe des Fokus-Modus.',
      quran: 'Der Mushaf und sein Tafsir, dazu der Auswendig-Vortrag: Du trägst vor, und die App folgt dir.',
      more: 'Hier ist der Rest der App. Tippe auf „Weiter“, um ihn zu öffnen und durchzugehen.',
      discover: 'Eine Liste des Wichtigsten der App, mit der Zahl dessen, was du noch nicht geöffnet hast.',
      times: 'Tippe auf ein Gebet, um seinen Adhan, einen Wecker davor und den Ton von beiden einzustellen.',
      teach: 'Der Rezitator liest die Aya und lässt dir dann Zeit, sie nachzusprechen.',
      nawawi: 'Lerne die Vierzig von an-Nawawi Hadith für Hadith; ihre Sterne zählen, was du kannst.',
      misbaha: 'Zähle mit einer Berührung und wähle Dhikr und Anzahl. Tippe dort noch einmal darauf für deine schnellen Adhkar.',
      hisn: 'Bittgebete und Adhkar für jede Lage: Reise, Essen, Kummer und mehr.',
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
      clips: 'Rezitationen und Bittgesänge, auch bei gesperrtem Telefon zu hören oder als Wecker.',
      riyadh: 'Riyad as-Salihin vollständig, nach Kapiteln, mit einer Marke, wo du aufgehört hast.',
      kunuz: 'Verlässliche islamische Webseiten, nach Themen geordnet.',
      stats: 'Was du von den Adhkar vollendet hast, Tag für Tag.',
    },
    tiles: {
      wird: 'Eine Khatma in deinem Tempo: Du wählst die Dauer, und der Teil für jeden Tag wird für dich festgelegt.',
      hadith: 'Hadithe nach Themen geordnet, mit Erklärung und Einstufung.',
      ask: 'Hast du ein Buch, das andere lesen sollen? Sende es von hier zur Prüfung.',
      calendar: 'Der Hidschri- und der gregorianische Kalender, mit den Gebetszeiten jedes Tages.',
      qibla: 'Ein Kompass, der dir von deinem Ort aus die Richtung der Kaaba zeigt.',
      settings: 'Sprache, Aussehen, Muezzin und Mitteilungen. Den Rundgang daneben kannst du jederzeit wiederholen.',
    },
  },
  pt: {
    next: 'Seguinte', skip: 'Saltar', done: 'Concluído', of: (n, m) => `${n} de ${m}`, replay: 'Visita à aplicação', cards: 'Cartões do início', tasmee: 'Recitação de memória',
    stops: {
      mail: 'Aqui chega-lhe um artigo todos os dias. O número dourado indica os que ainda não leu.',
      cards: 'Deslize-os para a esquerda e para a direita: Estudante do conhecimento, as academias, a biblioteca e mais.',
      azkar: 'Os adhkar da manhã e da tarde com o seu contador, e a lâmpada do modo de foco.',
      quran: 'O mushaf e o seu tafsir, com a recitação de memória: recita e a aplicação acompanha-o.',
      more: 'O resto da aplicação está aqui. Toque em «Seguinte» para o abrir e percorrer.',
      discover: 'Uma lista do melhor da aplicação, com o número do que ainda não abriu.',
      times: 'Toque numa oração para definir o seu adhan, um alarme antes dela e o som de cada um.',
      teach: 'O recitador lê o versículo e depois deixa-lhe tempo para o repetir.',
      nawawi: 'Memorize os Quarenta de an-Nawawi hadith a hadith; as estrelas contam o que já sabe.',
      misbaha: 'Conte com um toque, e escolha o dhikr e o número. Toque nela outra vez para os seus adhkar rápidos.',
      hisn: 'Súplicas e adhkar para cada momento: viagem, refeição, aflição e mais.',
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
      clips: 'Recitações e cânticos de súplica, para ouvir com o telemóvel bloqueado ou usar como alarme.',
      riyadh: 'Riyad as-Salihin completo, por capítulos, com uma marca onde parou.',
      kunuz: 'Sítios islâmicos fiáveis, organizados por tema.',
      stats: 'O que concluiu dos adhkar, dia após dia.',
    },
    tiles: {
      wird: 'Uma khatma ao seu ritmo: escolhe a duração, e a parte de cada dia fica definida para si.',
      hadith: 'Hadiths organizados por tema, com a sua explicação e grau.',
      ask: 'Tem um livro que quer que as pessoas leiam? Envie-o daqui para ser revisto.',
      calendar: 'O calendário hijri e gregoriano, com os horários de oração de qualquer dia.',
      qibla: 'Uma bússola que mostra a direção da Caaba a partir de onde está.',
      settings: 'Idioma, aspeto, muezim e notificações. A visita, ao lado, pode ser repetida quando quiser.',
    },
  },
  ur: {
    next: 'اگلا', skip: 'چھوڑیں', done: 'مکمل', of: (n, m) => `${m} میں سے ${n}`, replay: 'ایپ کی سیر', cards: 'ہوم کے کارڈ', tasmee: 'حفظ سنانا',
    stops: {
      mail: 'یہاں ہر روز ایک مضمون آپ تک پہنچتا ہے۔ سنہری عدد ان مضامین کی تعداد ہے جو آپ نے نہیں پڑھے۔',
      cards: 'انہیں دائیں بائیں سرکائیں: طالبِ علم، اکیڈمیاں، لائبریری اور دیگر۔',
      azkar: 'صبح و شام کے اذکار اپنی گنتی کے ساتھ، اور یکسوئی کے انداز کا لیمپ۔',
      quran: 'مصحف اور اس کی تفسیر، ساتھ حفظ سنانا: آپ حفظ سے پڑھیں اور ایپ آپ کے ساتھ چلتی ہے۔',
      more: 'ایپ کے باقی حصے یہاں ہیں۔ «اگلا» دبائیں تاکہ ہم انہیں کھول کر دیکھیں۔',
      discover: 'ایپ کی اہم چیزوں کی فہرست، اور ان کی تعداد جو آپ نے ابھی نہیں کھولیں۔',
      times: 'کسی بھی نماز کو دبائیں اور اس کی اذان، اس سے پہلے کا الارم اور دونوں کی آواز مقرر کریں۔',
      teach: 'قاری آیت پڑھتا ہے، پھر آپ کو دہرانے کا وقت دیتا ہے۔',
      nawawi: 'اربعینِ نووی ایک ایک حدیث کر کے حفظ کریں، اس کے ستارے آپ کا حفظ گنتے ہیں۔',
      misbaha: 'چھو کر تسبیح کریں، ذکر اور تعداد چنیں۔ اسی میں رہتے ہوئے دوبارہ دبائیں تو آپ کے فوری اذکار آتے ہیں۔',
      hisn: 'ہر حال کی دعائیں اور اذکار: سفر، کھانا، پریشانی اور دیگر۔',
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
      clips: 'تلاوتیں اور ابتہالات، فون لاک ہونے پر بھی سنیں، یا اپنا الارم بنائیں۔',
      riyadh: 'ریاض الصالحین مکمل، ابواب کے ساتھ، اور جہاں آپ رکے وہاں نشان۔',
      kunuz: 'معتبر اسلامی ویب سائٹیں، موضوع کے لحاظ سے مرتب۔',
      stats: 'اذکار میں آپ کی تکمیل، دن بہ دن۔',
    },
    tiles: {
      wird: 'اپنی طاقت کے مطابق ختمِ قرآن: مدت آپ چنیں، ہر دن کا حصہ ہم مقرر کرتے ہیں۔',
      hadith: 'موضوع کے لحاظ سے مرتب احادیث، شرح اور درجے کے ساتھ۔',
      ask: 'آپ کے پاس کوئی کتاب ہے جو لوگ پڑھیں؟ اسے یہاں سے جائزے کے لیے بھیجیں۔',
      calendar: 'ہجری اور عیسوی کیلنڈر، اور کسی بھی دن کے نماز کے اوقات۔',
      qibla: 'قطب نما جو آپ کی جگہ سے کعبے کا رخ بتاتا ہے۔',
      settings: 'زبان، انداز، مؤذن اور اطلاعات۔ ساتھ ہی سے یہ سیر جب چاہیں دوبارہ کریں۔',
    },
  },
};
