/**
 * «الشروط والإبلاغ والحظر» in the app's six languages (27 Dec 2026, for the public version). What is reported reaches the
 * site's owner alone, never the academy it is about.
 */
export const safetyAr = {
  /** Beside the box: «أوافق على الشروط وسياسة الخصوصية». */
  agree: 'قرأت الشروط وسياسة الخصوصية، وأوافق عليهما',
  mustAgree: 'وافق على الشروط والخصوصية أولًا.',
  terms: 'شروط الأكاديميات',
  privacy: 'سياسة الخصوصية',
  gateTitle: 'قبل أن تدخل',
  gate: ['لا سبّ ولا تنمّر ولا تهديد، ولا محتوى خادش للحياء.', 'لا يُطلب من طفل سرّ ولا صورة ولا لقاء.', 'كل إعلان ورسالة واسم يمكنك الإبلاغ عنه، ويمكنك حظر صاحبه.'],
  enter: 'أوافق وأدخل',
  report: 'إبلاغ',
  reportTitle: 'ما المشكلة؟',
  reportWhat: { news: 'إعلان', reply: 'رد المحفّظ', question: 'سؤال', recording: 'تسجيل', student: 'طالب', staff: 'المحفّظ', academy: 'الأكاديمية' },
  who: 'عمّن تبلغ؟',
  whys: { abuse: 'إساءة أو تنمّر', child: 'يضايق طفلًا أو يخيفه', indecent: 'محتوى غير لائق', false: 'معلومة غير صحيحة', other: 'سبب آخر' },
  note: 'اكتب ما حدث (اختياري)',
  goes: 'يصل البلاغ إلى إدارة سبيل المؤمنين وحدها، ولا يعرف به من أبلغت عنه.',
  block: 'احظره أيضًا، فلا يراسلني ولا أراسله',
  send: 'أرسل البلاغ',
  sent: 'وصلنا بلاغك',
  sentBody: 'نراجعه في أقرب وقت. إن كان أحد في خطر الآن فاتصل بالشرطة أو النجدة في بلدك.',
  settings: 'الإبلاغ عن مشكلة',
  settingsHint: 'المحفّظ أو الأكاديمية',
  blocked: 'المحظورون',
  unblock: 'ألغِ الحظر',
  /** Who the account belongs to under 13 (his choice, 27 Dec: «الحساب لوليّ الأمر»), and the box ticked then. */
  young: 'من دون ١٣ سنة حسابه لوليّ أمره: يدخل وليّ الأمر برقمه، ويسجّل ابنه بنفسه.',
  youngOk: 'أنا وليّ أمره، وهذا رقمي، وأوافق على اشتراكه',
  youngManaged: 'وليّ أمره موافق على اشتراكه، والرقم رقم وليّ الأمر',
  errors: { blocked: 'بينكما حظر، فلا يصل شيء من أحدكما إلى الآخر. ألغه من «إعدادات الحساب» إن كنت أنت من حظره.' } as Readonly<Record<string, string>>,
};
export type SafetyText = typeof safetyAr;

export const safetyEn: SafetyText = {
  agree: 'I have read the terms and the privacy policy, and I agree', mustAgree: 'Agree to the terms and the privacy policy first.', terms: 'Academies’ terms', privacy: 'Privacy policy',
  gateTitle: 'Before you enter', gate: ['No insults, bullying or threats, and nothing indecent.', 'No child is asked for a secret, a picture or a meeting.', 'You can report any announcement, message or name, and block whoever it is from.'], enter: 'Agree and enter',
  report: 'Report', reportTitle: 'What is wrong?', reportWhat: { news: 'Announcement', reply: 'Teacher’s reply', question: 'Question', recording: 'Recording', student: 'Student', staff: 'The teacher', academy: 'The academy' }, who: 'Who is it about?',
  whys: { abuse: 'Abuse or bullying', child: 'Troubles or frightens a child', indecent: 'Indecent content', false: 'False information', other: 'Another reason' }, note: 'Write what happened (optional)',
  goes: 'The report reaches Sabil al-Mu’minin’s management alone; whoever it is about is not told.', block: 'Block them too: no messages between us', send: 'Send the report',
  sent: 'We have your report', sentBody: 'We will review it as soon as we can. If someone is in danger now, call the police or emergency services in your country.',
  settings: 'Report a problem', settingsHint: 'The teacher or the academy', blocked: 'Blocked', unblock: 'Unblock',
  young: 'Under 13, the account is the guardian’s: they sign in with their own number and register the child themselves.',
  youngOk: 'I am the guardian, this is my number, and I agree to the child joining',
  youngManaged: 'The guardian agrees to the child joining, and the number is the guardian’s',
  errors: { blocked: 'One of you blocked the other, so nothing passes between you. If it was you, unblock them from “Account settings”.' },
};

export const safetyFr: SafetyText = {
  agree: 'J’ai lu les conditions et la politique de confidentialité, et je les accepte', mustAgree: 'Acceptez d’abord les conditions et la confidentialité.', terms: 'Conditions des académies', privacy: 'Politique de confidentialité',
  gateTitle: 'Avant d’entrer', gate: ['Ni insulte, ni harcèlement, ni menace, et rien d’indécent.', 'On ne demande à un enfant ni secret, ni photo, ni rendez-vous.', 'Vous pouvez signaler toute annonce, tout message ou tout nom, et bloquer son auteur.'], enter: 'Accepter et entrer',
  report: 'Signaler', reportTitle: 'Quel est le problème ?', reportWhat: { news: 'Annonce', reply: 'Réponse de l’enseignant', question: 'Question', recording: 'Enregistrement', student: 'Élève', staff: 'L’enseignant', academy: 'L’académie' }, who: 'De qui s’agit-il ?',
  whys: { abuse: 'Injure ou harcèlement', child: 'Gêne ou effraie un enfant', indecent: 'Contenu indécent', false: 'Information fausse', other: 'Autre raison' }, note: 'Écrivez ce qui s’est passé (facultatif)',
  goes: 'Le signalement parvient à la seule direction de Sabil al-Mu’minin ; la personne concernée n’en est pas informée.', block: 'La bloquer aussi : plus de messages entre nous', send: 'Envoyer le signalement',
  sent: 'Nous avons reçu votre signalement', sentBody: 'Nous l’examinerons au plus vite. Si quelqu’un est en danger maintenant, appelez la police ou les secours de votre pays.',
  settings: 'Signaler un problème', settingsHint: 'L’enseignant ou l’académie', blocked: 'Personnes bloquées', unblock: 'Débloquer',
  young: 'Avant 13 ans, le compte est celui du tuteur : il se connecte avec son numéro et inscrit l’enfant lui-même.',
  youngOk: 'Je suis le tuteur, ce numéro est le mien et j’accepte son inscription',
  youngManaged: 'Le tuteur accepte l’inscription, et ce numéro est le sien',
  errors: { blocked: 'L’un de vous a bloqué l’autre : rien ne passe entre vous. Si c’est vous, débloquez-le dans « Réglages du compte ».' },
};

export const safetyDe: SafetyText = {
  agree: 'Ich habe die Bedingungen und die Datenschutzerklärung gelesen und stimme zu', mustAgree: 'Stimme zuerst den Bedingungen und dem Datenschutz zu.', terms: 'Bedingungen der Akademien', privacy: 'Datenschutzerklärung',
  gateTitle: 'Bevor du eintrittst', gate: ['Keine Beleidigung, kein Mobbing, keine Drohung und nichts Unanständiges.', 'Von keinem Kind wird ein Geheimnis, ein Bild oder ein Treffen verlangt.', 'Du kannst jede Mitteilung, Nachricht und jeden Namen melden und die Person blockieren.'], enter: 'Zustimmen und eintreten',
  report: 'Melden', reportTitle: 'Was ist das Problem?', reportWhat: { news: 'Mitteilung', reply: 'Antwort des Lehrers', question: 'Frage', recording: 'Aufnahme', student: 'Schüler', staff: 'Der Lehrer', academy: 'Die Akademie' }, who: 'Um wen geht es?',
  whys: { abuse: 'Beleidigung oder Mobbing', child: 'Belästigt oder ängstigt ein Kind', indecent: 'Unanständiger Inhalt', false: 'Falsche Angabe', other: 'Anderer Grund' }, note: 'Schreib, was geschehen ist (freiwillig)',
  goes: 'Die Meldung erreicht nur die Leitung von Sabil al-Mu’minin; die gemeldete Person erfährt nichts davon.', block: 'Auch blockieren: keine Nachrichten mehr zwischen uns', send: 'Meldung senden',
  sent: 'Deine Meldung ist angekommen', sentBody: 'Wir prüfen sie so bald wie möglich. Ist jemand jetzt in Gefahr, ruf die Polizei oder den Notruf deines Landes an.',
  settings: 'Ein Problem melden', settingsHint: 'Der Lehrer oder die Akademie', blocked: 'Blockierte', unblock: 'Freigeben',
  young: 'Unter 13 gehört das Konto dem Vormund: Er meldet sich mit seiner eigenen Nummer an und trägt das Kind selbst ein.',
  youngOk: 'Ich bin der Vormund, das ist meine Nummer, und ich stimme der Teilnahme zu',
  youngManaged: 'Der Vormund stimmt der Teilnahme zu, und es ist seine Nummer',
  errors: { blocked: 'Einer von euch hat den anderen blockiert, deshalb kommt nichts an. Warst du es, gib ihn unter „Kontoeinstellungen“ frei.' },
};

export const safetyPt: SafetyText = {
  agree: 'Li os termos e a política de privacidade, e concordo', mustAgree: 'Aceite primeiro os termos e a política de privacidade.', terms: 'Termos das academias', privacy: 'Política de privacidade',
  gateTitle: 'Antes de entrar', gate: ['Sem insultos, assédio ou ameaças, e nada indecente.', 'Não se pede a uma criança segredo, foto nem encontro.', 'Pode denunciar qualquer aviso, mensagem ou nome, e bloquear quem o enviou.'], enter: 'Aceitar e entrar',
  report: 'Denunciar', reportTitle: 'Qual é o problema?', reportWhat: { news: 'Aviso', reply: 'Resposta do professor', question: 'Pergunta', recording: 'Gravação', student: 'Aluno', staff: 'O professor', academy: 'A academia' }, who: 'Sobre quem é?',
  whys: { abuse: 'Ofensa ou assédio', child: 'Incomoda ou assusta uma criança', indecent: 'Conteúdo indecente', false: 'Informação falsa', other: 'Outro motivo' }, note: 'Escreva o que aconteceu (opcional)',
  goes: 'A denúncia chega apenas à direção de Sabil al-Mu’minin; a pessoa em causa não é avisada.', block: 'Bloquear também: sem mensagens entre nós', send: 'Enviar a denúncia',
  sent: 'Recebemos a sua denúncia', sentBody: 'Vamos analisá-la o mais depressa possível. Se alguém está em perigo agora, ligue para a polícia ou para a emergência do seu país.',
  settings: 'Denunciar um problema', settingsHint: 'O professor ou a academia', blocked: 'Bloqueados', unblock: 'Desbloquear',
  young: 'Antes dos 13 anos, a conta é do encarregado: entra com o seu próprio número e inscreve a criança.',
  youngOk: 'Sou o encarregado, este número é meu e aceito a inscrição',
  youngManaged: 'O encarregado aceita a inscrição, e o número é dele',
  errors: { blocked: 'Um dos dois bloqueou o outro, por isso nada passa entre ambos. Se foi o seu caso, desbloqueie em «Definições da conta».' },
};

export const safetyUr: SafetyText = {
  agree: 'میں نے شرائط اور رازداری کی پالیسی پڑھ لی، اور ان سے متفق ہوں', mustAgree: 'پہلے شرائط اور رازداری سے اتفاق کریں۔', terms: 'اکیڈمیوں کی شرائط', privacy: 'رازداری کی پالیسی',
  gateTitle: 'داخل ہونے سے پہلے', gate: ['نہ گالی، نہ ہراسانی، نہ دھمکی، اور نہ کوئی فحش مواد۔', 'کسی بچے سے نہ راز مانگا جائے، نہ تصویر، نہ ملاقات۔', 'آپ ہر اعلان، پیغام اور نام کی شکایت کر سکتے ہیں، اور اس شخص کو بلاک کر سکتے ہیں۔'], enter: 'متفق ہوں، داخل کریں',
  report: 'شکایت کریں', reportTitle: 'مسئلہ کیا ہے؟', reportWhat: { news: 'اعلان', reply: 'استاد کا جواب', question: 'سوال', recording: 'ریکارڈنگ', student: 'طالب علم', staff: 'استاد', academy: 'اکیڈمی' }, who: 'شکایت کس کے بارے میں ہے؟',
  whys: { abuse: 'بدکلامی یا ہراسانی', child: 'بچے کو تنگ کرنا یا ڈرانا', indecent: 'نامناسب مواد', false: 'غلط معلومات', other: 'کوئی اور وجہ' }, note: 'لکھیں کیا ہوا (اختیاری)',
  goes: 'شکایت صرف سبیل المؤمنین کی انتظامیہ تک پہنچتی ہے، اور جس کی شکایت ہو اسے نہیں بتایا جاتا۔', block: 'اسے بلاک بھی کریں، تاکہ ہمارے درمیان کوئی پیغام نہ آئے جائے', send: 'شکایت بھیجیں',
  sent: 'آپ کی شکایت ہمیں مل گئی', sentBody: 'ہم جلد از جلد اسے دیکھیں گے۔ اگر کوئی ابھی خطرے میں ہو تو اپنے ملک کی پولیس یا ہنگامی مدد کو فون کریں۔',
  settings: 'کسی مسئلے کی شکایت', settingsHint: 'استاد یا اکیڈمی', blocked: 'بلاک کیے گئے', unblock: 'بلاک ختم کریں',
  young: '13 سال سے کم عمر بچے کا اکاؤنٹ سرپرست کا ہوتا ہے: وہ اپنے نمبر سے داخل ہوں اور بچے کو خود درج کریں۔',
  youngOk: 'میں اس کا سرپرست ہوں، یہ میرا نمبر ہے، اور اس کی شمولیت پر راضی ہوں',
  youngManaged: 'سرپرست شمولیت پر راضی ہیں، اور نمبر انھی کا ہے',
  errors: { blocked: 'آپ میں سے ایک نے دوسرے کو بلاک کیا ہے، اس لیے کوئی پیغام نہیں پہنچتا۔ اگر آپ نے کیا ہے تو «اکاؤنٹ کی ترتیبات» سے ختم کریں۔' },
};
