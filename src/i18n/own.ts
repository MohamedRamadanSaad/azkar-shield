/** «أضف ذكرًا جديدًا»: the words of the page where the user writes a dhikr of his own (Mohamed, 31 Dec). */
import type { Lang } from '../domain/types';

export interface OwnText {
  readonly add: string;
  readonly newTitle: string;
  readonly editTitle: string;
  readonly write: string;
  readonly hint: string;
  readonly vowel: string;
  readonly working: string;
  readonly privacy: string;
  readonly found: string;
  readonly foundIn: (place: string) => string;
  readonly hisn: string;
  readonly mine: string;
  readonly ayah: (sura: string, n: string) => string;
  readonly yes: string;
  readonly no: string;
  readonly after: string;
  readonly checked: string;
  readonly check: string;
  readonly offline: string;
  readonly plain: string;
  readonly name: string;
  readonly when: string;
  readonly both: string;
  readonly morning: string;
  readonly evening: string;
  readonly count: string;
  readonly core: string;
  readonly coreHint: string;
  readonly put: string;
  readonly keep: string;
  readonly added: string;
  readonly byYou: string;
  readonly edit: string;
  readonly remove: string;
  readonly full: string;
}

export const OWN_TEXT: Readonly<Record<Lang, OwnText>> = {
  ar: {
    add: 'أضف ذكرًا جديدًا', newTitle: 'ذكر جديد', editTitle: 'تعديل الذكر', write: 'اكتب الذكر، ولو بلا تشكيل', hint: 'اللهم…',
    vowel: 'شكّل النص', working: 'يُشكَّل الآن…', privacy: 'يُرسل النص إلى موقع سبيل المؤمنين ليُشكَّل، ولا يُحفظ هناك.',
    found: 'هل تقصد هذا الذكر؟', foundIn: (p) => `حصن المسلم، ${p}`, hisn: 'نصه المضبوط كما في حصن المسلم.', mine: 'موجود في أذكار الصباح والمساء', ayah: (s, n) => `${s}، الآية ${n}`,
    yes: 'نعم، هذا هو', no: 'لا، نصي مختلف', after: 'النص الذي سيظهر', checked: 'نص مضبوط من مصدره.', check: 'تشكيل آلي، فراجعه قبل الإضافة. اضغط النص لتصحيح أي حركة.',
    offline: 'تعذّر التشكيل الآن. تحقق من الإنترنت وحاول مرة أخرى، أو أضف النص كما كتبته.', plain: 'أضفه كما كتبته',
    name: 'اسمه في القائمة', when: 'متى يظهر؟', both: 'الصباح والمساء', morning: 'الصباح', evening: 'المساء', count: 'كم مرة تقوله؟', core: 'من الأساسيات', coreHint: 'يظهر في «مستعجل؟»',
    put: 'إضافة', keep: 'تم', added: 'أُضيف في آخر القائمة. اسحبه إلى مكانه ثم احفظ.', byYou: 'أضفته أنت', edit: 'تعديل', remove: 'حذف', full: 'بلغت أقصى عدد للأذكار المضافة',
  },
  en: {
    add: 'Add a dhikr', newTitle: 'New dhikr', editTitle: 'Edit dhikr', write: 'Write the dhikr in Arabic, vowels not needed', hint: 'اللهم…',
    vowel: 'Add the vowels', working: 'Adding the vowels…', privacy: 'The text is sent to the Sabil al-Mumineen site for its vowels and is not kept there.',
    found: 'Is this the dhikr you mean?', foundIn: (p) => `Hisn al-Muslim, ${p}`, hisn: 'Its text as in Hisn al-Muslim.', mine: 'Already in the morning and evening azkar', ayah: (s, n) => `${s}, verse ${n}`,
    yes: 'Yes, this one', no: 'No, mine is different', after: 'The text that will show', checked: 'Checked text, from its source.', check: 'Vowels added by a machine: read them before adding. Tap the text to correct any of them.',
    offline: 'The vowels could not be added now. Check the internet and try again, or add the text as you wrote it.', plain: 'Add it as written',
    name: 'Its name in the list', when: 'When does it show?', both: 'Both', morning: 'Morning', evening: 'Evening', count: 'How many times?', core: 'Essential', coreHint: 'Shows in «In a hurry?»',
    put: 'Add', keep: 'Done', added: 'Added at the end of the list. Drag it to its place, then save.', byYou: 'added by you', edit: 'Edit', remove: 'Delete', full: 'You have added as many as the list takes',
  },
  fr: {
    add: 'Ajouter un dhikr', newTitle: 'Nouveau dhikr', editTitle: 'Modifier le dhikr', write: 'Écrivez le dhikr en arabe, même sans voyelles', hint: 'اللهم…',
    vowel: 'Ajouter les voyelles', working: 'Ajout des voyelles…', privacy: 'Le texte est envoyé au site Sabil al-Mu’minin pour ses voyelles et n’y est pas conservé.',
    found: 'Est-ce bien ce dhikr\u00a0?', foundIn: (p) => `Hisn al-Muslim, ${p}`, hisn: 'Son texte tel que dans Hisn al-Muslim.', mine: 'Déjà dans les adhkar du matin et du soir', ayah: (s, n) => `${s}, verset ${n}`,
    yes: 'Oui, c’est lui', no: 'Non, le mien est différent', after: 'Le texte affiché', checked: 'Texte vérifié, tiré de sa source.', check: 'Voyelles ajoutées automatiquement\u00a0: relisez-les avant d’ajouter. Touchez le texte pour corriger.',
    offline: 'Impossible d’ajouter les voyelles pour l’instant. Vérifiez la connexion et réessayez, ou ajoutez le texte tel quel.', plain: 'Ajouter tel quel',
    name: 'Son nom dans la liste', when: 'Quand s’affiche-t-il\u00a0?', both: 'Les deux', morning: 'Matin', evening: 'Soir', count: 'Combien de fois\u00a0?', core: 'Essentiel', coreHint: 'Dans «\u00a0Peu de temps\u00a0?\u00a0»',
    put: 'Ajouter', keep: 'Terminé', added: 'Ajouté à la fin de la liste. Faites-le glisser à sa place, puis enregistrez.', byYou: 'Ajouté par vous', edit: 'Modifier', remove: 'Supprimer', full: 'La liste n’en accepte pas davantage',
  },
  de: {
    add: 'Dhikr hinzufügen', newTitle: 'Neuer Dhikr', editTitle: 'Dhikr bearbeiten', write: 'Schreibe den Dhikr auf Arabisch, auch ohne Vokalzeichen', hint: 'اللهم…',
    vowel: 'Vokalzeichen setzen', working: 'Vokalzeichen werden gesetzt…', privacy: 'Der Text wird dafür an die Seite Sabil al-Mu’minin gesendet und dort nicht gespeichert.',
    found: 'Meinst du diesen Dhikr?', foundIn: (p) => `Hisn al-Muslim, ${p}`, hisn: 'Sein Text wie in Hisn al-Muslim.', mine: 'Schon in den Adhkar am Morgen und Abend', ayah: (s, n) => `${s}, Vers ${n}`,
    yes: 'Ja, dieser', no: 'Nein, meiner ist anders', after: 'Der Text, der erscheint', checked: 'Geprüfter Text aus seiner Quelle.', check: 'Automatisch gesetzte Vokalzeichen: lies sie vor dem Hinzufügen. Tippe auf den Text, um etwas zu berichtigen.',
    offline: 'Die Vokalzeichen konnten gerade nicht gesetzt werden. Prüfe das Internet und versuche es erneut, oder füge den Text so hinzu.', plain: 'So hinzufügen',
    name: 'Sein Name in der Liste', when: 'Wann erscheint er?', both: 'Beide', morning: 'Morgen', evening: 'Abend', count: 'Wie oft?', core: 'Wichtig', coreHint: 'Erscheint in „Wenig Zeit?“',
    put: 'Hinzufügen', keep: 'Fertig', added: 'Am Ende der Liste hinzugefügt. Ziehe ihn an seinen Platz und speichere.', byYou: 'Von dir hinzugefügt', edit: 'Bearbeiten', remove: 'Löschen', full: 'Mehr nimmt die Liste nicht auf',
  },
  pt: {
    add: 'Adicionar um dhikr', newTitle: 'Novo dhikr', editTitle: 'Editar o dhikr', write: 'Escreva o dhikr em árabe, mesmo sem vogais', hint: 'اللهم…',
    vowel: 'Pôr as vogais', working: 'A pôr as vogais…', privacy: 'O texto é enviado ao site Sabil al-Mu’minin para as vogais e não fica lá guardado.',
    found: 'É este o dhikr?', foundIn: (p) => `Hisn al-Muslim, ${p}`, hisn: 'O seu texto como em Hisn al-Muslim.', mine: 'Já está nos adhkar da manhã e da tarde', ayah: (s, n) => `${s}, versículo ${n}`,
    yes: 'Sim, é este', no: 'Não, o meu é diferente', after: 'O texto que aparece', checked: 'Texto verificado, da sua fonte.', check: 'Vogais postas automaticamente: leia-as antes de adicionar. Toque no texto para corrigir.',
    offline: 'Não foi possível pôr as vogais agora. Verifique a internet e tente de novo, ou adicione o texto como o escreveu.', plain: 'Adicionar como está',
    name: 'O seu nome na lista', when: 'Quando aparece?', both: 'Ambos', morning: 'Manhã', evening: 'Tarde', count: 'Quantas vezes?', core: 'Essencial', coreHint: 'Aparece em «Pouco tempo?»',
    put: 'Adicionar', keep: 'Concluído', added: 'Adicionado no fim da lista. Arraste-o para o seu lugar e guarde.', byYou: 'Adicionado por si', edit: 'Editar', remove: 'Eliminar', full: 'A lista não aceita mais',
  },
  ur: {
    add: 'نیا ذکر شامل کریں', newTitle: 'نیا ذکر', editTitle: 'ذکر میں ترمیم', write: 'ذکر عربی میں لکھیں، اعراب ضروری نہیں', hint: 'اللهم…',
    vowel: 'اعراب لگائیں', working: 'اعراب لگ رہے ہیں…', privacy: 'اعراب کے لیے متن سبیل المؤمنین کی سائٹ پر بھیجا جاتا ہے اور وہاں محفوظ نہیں رکھا جاتا۔',
    found: 'کیا آپ کی مراد یہ ذکر ہے؟', foundIn: (p) => `حصن المسلم، ${p}`, hisn: 'اس کا متن حصن المسلم کے مطابق۔', mine: 'صبح و شام کے اذکار میں موجود ہے', ayah: (s, n) => `${s}، آیت ${n}`,
    yes: 'جی ہاں، یہی ہے', no: 'نہیں، میرا متن مختلف ہے', after: 'جو متن نظر آئے گا', checked: 'اپنے ماخذ سے جانچا ہوا متن۔', check: 'اعراب خودکار ہیں، شامل کرنے سے پہلے دیکھ لیں۔ درستی کے لیے متن کو چھوئیں۔',
    offline: 'اس وقت اعراب نہیں لگ سکے۔ انٹرنیٹ دیکھ کر دوبارہ کوشش کریں، یا متن جیسا لکھا ہے ویسا شامل کریں۔', plain: 'جیسا لکھا ہے شامل کریں',
    name: 'فہرست میں اس کا نام', when: 'کب نظر آئے؟', both: 'دونوں', morning: 'صبح', evening: 'شام', count: 'کتنی بار؟', core: 'بنیادی', coreHint: '«جلدی میں ہیں؟» میں نظر آئے گا',
    put: 'شامل کریں', keep: 'ہو گیا', added: 'فہرست کے آخر میں شامل ہو گیا۔ اسے اس کی جگہ لے جائیں، پھر محفوظ کریں۔', byYou: 'آپ کا شامل کردہ', edit: 'ترمیم', remove: 'حذف', full: 'فہرست میں مزید گنجائش نہیں',
  },
};
