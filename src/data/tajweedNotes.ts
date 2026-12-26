/**
 * «تجويد الكلمة»: what the coloured layer cannot show, written by hand for the word sheet (hafs-reviewer and
 * Islamic review, 19 Dec): Hafs's particular readings (the saktas, tashil, ishmam and rawm, imala, the sad
 * read as sin, the words with two correct ways) and the openings of the suras («الحروف المقطعة»), whose
 * letters are read by their names. Each note sits on a word, found by its letters without marks in one
 * ayah (sura, ayah, word); an opening's note sits on every word of the ayah it opens.
 *
 * The rulings are those of Hafs from ʿAsim by way of al-Shatibiyyah. A place is added only with a source a
 * licensed reciter can check (TWO_WAYS in src/domain/tasmee.ts follows the same list for tasmee).
 */
import type { Lang } from '../domain/types';

export type NoteKey =
  | 'sakt'
  | 'maliyah'
  | 'tashil'
  | 'ishmam'
  | 'imala'
  | 'sadSin'
  | 'daf'
  | 'musaytirun'
  | 'ibdal'
  | 'alifZero'
  | 'atani'
  | 'salasila'
  | 'qawarira'
  | 'firq'
  | 'misr'
  | 'qitr'
  | 'ism'
  | 'nudhur';

export interface WordNote {
  readonly s: number;
  readonly a: number;
  /** The word's letters without marks (ٱ as ا, no tatweel). */
  readonly w: string;
  readonly key: NoteKey;
}

export const WORD_NOTES: readonly WordNote[] = [
  { s: 18, a: 1, w: 'عوجا', key: 'sakt' },
  { s: 36, a: 52, w: 'مرقدنا', key: 'sakt' },
  { s: 75, a: 27, w: 'من', key: 'sakt' },
  { s: 83, a: 14, w: 'بل', key: 'sakt' },
  { s: 69, a: 28, w: 'ماليه', key: 'maliyah' },
  { s: 41, a: 44, w: 'ءاعجمي', key: 'tashil' },
  { s: 12, a: 11, w: 'تأمنا', key: 'ishmam' },
  { s: 11, a: 41, w: 'مجرىها', key: 'imala' },
  { s: 2, a: 245, w: 'ويبصط', key: 'sadSin' },
  { s: 7, a: 69, w: 'بصطة', key: 'sadSin' },
  { s: 30, a: 54, w: 'ضعف', key: 'daf' },
  { s: 30, a: 54, w: 'ضعفا', key: 'daf' },
  { s: 52, a: 37, w: 'المصيطرون', key: 'musaytirun' },
  { s: 6, a: 143, w: 'ءالذكرين', key: 'ibdal' },
  { s: 6, a: 144, w: 'ءالذكرين', key: 'ibdal' },
  { s: 10, a: 59, w: 'ءالله', key: 'ibdal' },
  { s: 27, a: 59, w: 'ءالله', key: 'ibdal' },
  { s: 10, a: 51, w: 'ءالن', key: 'ibdal' },
  { s: 10, a: 91, w: 'ءالن', key: 'ibdal' },
  // The neutral answers' list of words with two ways for Hafs by way of al-Shatibiyyah (19 Dec, table أ and ب).
  { s: 27, a: 36, w: 'ءاتىن', key: 'atani' },
  { s: 76, a: 4, w: 'سلسلا', key: 'salasila' },
  { s: 76, a: 16, w: 'قواريرا', key: 'qawarira' },
  { s: 26, a: 63, w: 'فرق', key: 'firq' },
  { s: 10, a: 87, w: 'بمصر', key: 'misr' },
  { s: 12, a: 21, w: 'مصر', key: 'misr' },
  { s: 12, a: 99, w: 'مصر', key: 'misr' },
  { s: 43, a: 51, w: 'مصر', key: 'misr' },
  { s: 34, a: 12, w: 'القطر', key: 'qitr' },
  { s: 49, a: 11, w: 'الاسم', key: 'ism' },
  ...[16, 18, 21, 30, 37, 39].map((a) => ({ s: 54, a, w: 'ونذر', key: 'nudhur' as const })),
];

const AR: Record<NoteKey, string> = {
  sakt: 'لحفص من طريق الشاطبية هنا سكتة لطيفة واجبة بلا تنفس إذا وصل هذه الكلمة بما بعدها، وعليها في المصحف سين صغيرة.',
  maliyah: 'لحفص في ﴿مَالِيَهۡۜ هَلَكَ﴾ عند الوصل وجهان: السكت على الهاء بلا تنفس مع إظهارها، وهو المقدَّم وعليه ضُبط المصحف، وإدغامها في الهاء بعدها.',
  tashil: 'لحفص فيها تسهيل الهمزة الثانية بين الهمزة والألف، بلا مد، وعليها في المصحف نقطة مطموسة.',
  ishmam: 'لحفص فيها وجهان: الإشمام، وهو ضم الشفتين مع الإدغام، والرَّوم، وهو الإتيان ببعض الضمة مع الإظهار. والإشمام مقدَّم.',
  imala: 'لحفص فيها إمالة الراء والألف بعدها إمالة كبرى، وهو الموضع الوحيد عنده.',
  sadSin: 'تُقرأ الصاد هنا سينًا لحفص، كما تدل السين الصغيرة فوقها.',
  daf: 'لحفص في ضاد هذه الكلمة في مواضعها الثلاثة من هذه الآية وجهان صحيحان: الفتح والضم، والفتح هو المضبوط في المصحف.',
  musaytirun: 'لحفص في الصاد وجهان: الصاد والسين، والصاد أشهر، والسين الصغيرة تحتها تشير إلى الوجه الآخر.',
  ibdal: 'لحفص فيها وجهان: إبدال همزة الوصل ألفًا تُمدّ ست حركات، وهو المقدَّم وعليه ضُبط المصحف، وتسهيلها بين الهمزة والألف بلا مد.',
  alifZero: 'الحرف الذي عليه صفر مستطيل لا يُنطق في الوصل، ويُنطق عند الوقف عليه.',
  atani: 'عند الوقف عليها لحفص وجهان: إثبات الياء ساكنة، وحذفها مع إسكان النون.',
  salasila: 'لا تُنطق الألف الأخيرة في الوصل. وعند الوقف لحفص وجهان: إثباتها، وحذفها مع إسكان اللام.',
  qawarira: 'الألف الأخيرة في ﴿قَوَارِيرَاْ﴾ الثانية لا تُنطق وصلًا ولا وقفًا.',
  firq: 'لحفص في راء ﴿فِرۡقࣲ﴾ وجهان: التفخيم والترقيق.',
  misr: 'عند الوقف على ﴿مِصۡرَ﴾ لحفص وجهان في الراء: التفخيم، وهو المقدَّم، والترقيق.',
  qitr: 'عند الوقف على ﴿ٱلۡقِطۡرِ﴾ لحفص وجهان في الراء: التفخيم والترقيق.',
  ism: 'إذا بُدئ بـ﴿ٱلِٱسۡمُ﴾ فلحفص وجهان: «أَلِسۡمُ» بهمزة الوصل، و«لِسۡمُ» بدونها.',
  nudhur: 'عند الوقف على ﴿وَنُذُرِ﴾ يرقّق كثير من المعلمين الراء، وفي ذلك خلاف، فيُؤخذ بالتلقي من مقرئ متقن.',
};

const EN: Record<NoteKey, string> = {
  sakt: 'Hafs by way of al-Shatibiyyah makes a brief, required pause here, without taking breath, when joining this word to the next; the mushaf marks it with a small sin.',
  maliyah: 'In «مَالِيَهۡۜ هَلَكَ», when joining, Hafs has two ways: a brief pause on the ha, said clearly, without taking breath, which is preferred and how the mushaf is marked, or merging it into the ha after it.',
  tashil: 'Hafs eases the second hamza here, between hamza and alif, without madd; the mushaf marks it with a filled dot.',
  ishmam: 'Hafs has two ways here: ishmam, rounding the lips while merging, and rawm, saying part of the damma without merging. Ishmam is preferred.',
  imala: 'Hafs tilts the ra and the alif after it fully towards ya here; it is the only place he does so.',
  sadSin: 'Hafs reads the sad here as sin, as the small sin above it shows.',
  daf: 'Hafs has two correct ways for the ḍad of this word in its three places in this verse: with fatha and with damma; the fatha is how the mushaf marks it.',
  musaytirun: 'Hafs has two ways for the sad: sad and sin. Sad is the better known; the small sin under it points to the other way.',
  ibdal: 'Hafs has two ways here: changing the hamza of joining into an alif held six counts, which is preferred and how the mushaf is marked, or easing it between hamza and alif without madd.',
  alifZero: 'A letter under a rectangular zero is not said when joining, and is said when stopping on it.',
  atani: 'When stopping on it, Hafs has two ways: keeping the ya silent, or dropping it with the nun made silent.',
  salasila: 'The last alif is not said when joining. When stopping, Hafs has two ways: saying it, or dropping it with the lam made silent.',
  qawarira: 'The last alif of the second «قَوَارِيرَاْ» is said neither when joining nor when stopping.',
  firq: 'Hafs has two ways for the ra of «فِرۡقࣲ»: heavy and light.',
  misr: 'When stopping on «مِصۡرَ», Hafs has two ways for the ra: heavy, which is preferred, and light.',
  qitr: 'When stopping on «ٱلۡقِطۡرِ», Hafs has two ways for the ra: heavy and light.',
  ism: 'When starting with «ٱلِٱسۡمُ», Hafs has two ways: «أَلِسۡمُ» with the hamza of joining, and «لِسۡمُ» without it.',
  nudhur: 'When stopping on «وَنُذُرِ», many teachers make the ra light; this is disputed, so take it from a qualified reciter.',
};

const FR: Record<NoteKey, string> = {
  sakt: 'Hafs, par la voie d’ach-Chatibiyya, marque ici une courte pause obligatoire sans reprendre son souffle quand il lie ce mot au suivant\u00a0; le mushaf la signale par un petit sin.',
  maliyah: 'Dans «\u00a0مَالِيَهۡۜ هَلَكَ\u00a0», en liaison, Hafs a deux façons\u00a0: une courte pause sur le ha, prononcé clairement, sans reprendre son souffle, ce qui est préféré et marqué dans le mushaf, ou son assimilation au ha suivant.',
  tashil: 'Hafs adoucit ici la seconde hamza, entre la hamza et l’alif, sans madd\u00a0; le mushaf la signale par un point plein.',
  ishmam: 'Hafs a ici deux façons\u00a0: l’ichmâm, arrondir les lèvres en assimilant, et le rawm, prononcer une partie de la damma sans assimiler. L’ichmâm est préféré.',
  imala: 'Hafs incline ici entièrement le ra et l’alif qui le suit vers le ya\u00a0; c’est le seul endroit où il le fait.',
  sadSin: 'Hafs lit ici le sad comme un sin, comme l’indique le petit sin au-dessus.',
  daf: 'Hafs a deux façons correctes pour le ḍad de ce mot à ses trois endroits dans ce verset\u00a0: avec fatha et avec damma\u00a0; la fatha est ce que porte le mushaf.',
  musaytirun: 'Hafs a deux façons pour le sad\u00a0: sad et sin. Le sad est le plus connu\u00a0; le petit sin dessous indique l’autre façon.',
  ibdal: 'Hafs a ici deux façons\u00a0: changer la hamza de liaison en un alif tenu six temps, ce qui est préféré et marqué dans le mushaf, ou l’adoucir entre la hamza et l’alif sans madd.',
  alifZero: 'Une lettre surmontée d’un zéro rectangulaire ne se prononce pas en liaison, et se prononce quand on s’arrête sur elle.',
  atani: 'À l’arrêt, Hafs a deux façons\u00a0: garder le ya avec soukoun, ou le supprimer en mettant un soukoun sur le noun.',
  salasila: 'Le dernier alif ne se prononce pas en liaison. À l’arrêt, Hafs a deux façons\u00a0: le prononcer, ou le supprimer en mettant un soukoun sur le lam.',
  qawarira: 'Le dernier alif du second «\u00a0قَوَارِيرَاْ\u00a0» ne se prononce ni en liaison ni à l’arrêt.',
  firq: 'Hafs a deux façons pour le ra de «\u00a0فِرۡقࣲ\u00a0»\u00a0: emphatique et léger.',
  misr: 'À l’arrêt sur «\u00a0مِصۡرَ\u00a0», Hafs a deux façons pour le ra\u00a0: emphatique, ce qui est préféré, et léger.',
  qitr: 'À l’arrêt sur «\u00a0ٱلۡقِطۡرِ\u00a0», Hafs a deux façons pour le ra\u00a0: emphatique et léger.',
  ism: 'Quand on commence par «\u00a0ٱلِٱسۡمُ\u00a0», Hafs a deux façons\u00a0: «\u00a0أَلِسۡمُ\u00a0» avec la hamza de liaison, et «\u00a0لِسۡمُ\u00a0» sans elle.',
  nudhur: 'À l’arrêt sur «\u00a0وَنُذُرِ\u00a0», beaucoup de maîtres rendent le ra léger\u00a0; c’est discuté, on l’apprend donc auprès d’un récitateur qualifié.',
};

const DE: Record<NoteKey, string> = {
  sakt: 'Hafs macht über asch-Schāṭibiyya hier eine kurze, verpflichtende Pause ohne Atemholen, wenn er dieses Wort mit dem nächsten verbindet; der Mushaf zeigt sie mit einem kleinen Sīn.',
  maliyah: 'In „مَالِيَهۡۜ هَلَكَ“ hat Hafs beim Verbinden zwei Weisen: eine kurze Pause auf dem deutlich gesprochenen Hā ohne Atemholen, die bevorzugt und im Mushaf bezeichnet ist, oder dessen Angleichung an das folgende Hā.',
  tashil: 'Hafs erleichtert hier die zweite Hamza, zwischen Hamza und Alif, ohne Madd; der Mushaf zeigt dies mit einem gefüllten Punkt.',
  ishmam: 'Hafs hat hier zwei Weisen: Ischmām, die Lippen beim Angleichen runden, und Rawm, einen Teil der Ḍamma ohne Angleichen sprechen. Ischmām ist bevorzugt.',
  imala: 'Hafs neigt hier das Rā und das Alif danach ganz zum Yā; es ist die einzige Stelle, an der er dies tut.',
  sadSin: 'Hafs liest das Ṣād hier als Sīn, wie das kleine Sīn darüber zeigt.',
  daf: 'Für das Ḍād dieses Wortes hat Hafs an seinen drei Stellen in diesem Vers zwei richtige Weisen: mit Fatḥa und mit Ḍamma; die Fatḥa steht im Mushaf.',
  musaytirun: 'Hafs hat für das Ṣād zwei Weisen: Ṣād und Sīn. Ṣād ist die bekanntere; das kleine Sīn darunter weist auf die andere hin.',
  ibdal: 'Hafs hat hier zwei Weisen: die Hamza des Verbindens wird zu einem Alif, sechs Zählzeiten gedehnt, was bevorzugt und im Mushaf bezeichnet ist, oder sie wird zwischen Hamza und Alif erleichtert, ohne Madd.',
  alifZero: 'Ein Buchstabe unter einer rechteckigen Null wird beim Verbinden nicht gesprochen, beim Anhalten auf ihm aber gesprochen.',
  atani: 'Beim Anhalten hat Hafs zwei Weisen: das Yā mit Sukūn behalten oder es weglassen und das Nūn mit Sukūn sprechen.',
  salasila: 'Das letzte Alif wird beim Verbinden nicht gesprochen. Beim Anhalten hat Hafs zwei Weisen: es sprechen oder es weglassen und das Lām mit Sukūn sprechen.',
  qawarira: 'Das letzte Alif des zweiten „قَوَارِيرَاْ“ wird weder beim Verbinden noch beim Anhalten gesprochen.',
  firq: 'Für das Rā von „فِرۡقࣲ“ hat Hafs zwei Weisen: schwer und leicht.',
  misr: 'Beim Anhalten auf „مِصۡرَ“ hat Hafs für das Rā zwei Weisen: schwer, was bevorzugt ist, und leicht.',
  qitr: 'Beim Anhalten auf „ٱلۡقِطۡرِ“ hat Hafs für das Rā zwei Weisen: schwer und leicht.',
  ism: 'Beginnt man mit „ٱلِٱسۡمُ“, hat Hafs zwei Weisen: „أَلِسۡمُ“ mit der Hamza des Verbindens und „لِسۡمُ“ ohne sie.',
  nudhur: 'Beim Anhalten auf „وَنُذُرِ“ sprechen viele Lehrer das Rā leicht; das ist umstritten, darum lernt man es bei einem qualifizierten Rezitator.',
};

const PT: Record<NoteKey, string> = {
  sakt: 'Hafs, pela via da Shatibiyya, faz aqui uma breve pausa obrigatória sem respirar ao ligar esta palavra à seguinte; o mushaf assinala-a com um pequeno sin.',
  maliyah: 'Em «مَالِيَهۡۜ هَلَكَ», ao ligar, Hafs tem duas formas: uma breve pausa no ha, pronunciado com clareza, sem respirar, a preferida e a marcada no mushaf, ou a sua assimilação ao ha seguinte.',
  tashil: 'Hafs suaviza aqui a segunda hamza, entre a hamza e o alif, sem madd; o mushaf assinala-a com um ponto cheio.',
  ishmam: 'Hafs tem aqui duas formas: o ishmam, arredondar os lábios ao assimilar, e o rawm, dizer parte da damma sem assimilar. O ishmam é o preferido.',
  imala: 'Hafs inclina aqui totalmente o ra e o alif seguinte para o ya; é o único lugar onde o faz.',
  sadSin: 'Hafs lê aqui o sad como sin, como indica o pequeno sin por cima.',
  daf: 'Hafs tem duas formas corretas para o ḍad desta palavra nos seus três lugares neste versículo: com fatha e com damma; a fatha é o que o mushaf traz.',
  musaytirun: 'Hafs tem duas formas para o sad: sad e sin. O sad é o mais conhecido; o pequeno sin por baixo indica a outra forma.',
  ibdal: 'Hafs tem aqui duas formas: transformar a hamza de ligação num alif prolongado seis tempos, a preferida e a marcada no mushaf, ou suavizá-la entre a hamza e o alif sem madd.',
  alifZero: 'Uma letra com um zero retangular não se pronuncia ao ligar, e pronuncia-se quando se para nela.',
  atani: 'Ao parar, Hafs tem duas formas: manter o ya com sukun, ou suprimi-lo pondo sukun no nun.',
  salasila: 'O último alif não se pronuncia ao ligar. Ao parar, Hafs tem duas formas: pronunciá-lo, ou suprimi-lo pondo sukun no lam.',
  qawarira: 'O último alif do segundo «قَوَارِيرَاْ» não se pronuncia nem ao ligar nem ao parar.',
  firq: 'Hafs tem duas formas para o ra de «فِرۡقࣲ»: pesado e leve.',
  misr: 'Ao parar em «مِصۡرَ», Hafs tem duas formas para o ra: pesado, o preferido, e leve.',
  qitr: 'Ao parar em «ٱلۡقِطۡرِ», Hafs tem duas formas para o ra: pesado e leve.',
  ism: 'Ao começar por «ٱلِٱسۡمُ», Hafs tem duas formas: «أَلِسۡمُ» com a hamza de ligação, e «لِسۡمُ» sem ela.',
  nudhur: 'Ao parar em «وَنُذُرِ», muitos professores tornam o ra leve; é discutido, por isso aprende-se com um recitador qualificado.',
};

const UR: Record<NoteKey, string> = {
  sakt: 'حفص کے ہاں شاطبیہ کے طریق سے یہاں ایک لطیف سکتہ واجب ہے، سانس توڑے بغیر، جب اس کلمے کو بعد والے سے ملایا جائے، اور مصحف میں اس پر چھوٹا سین ہے۔',
  maliyah: '﴿مَالِيَهۡۜ هَلَكَ﴾ میں حفص کے ہاں وصل کے وقت دو وجوہ ہیں: ہاء پر سانس توڑے بغیر سکتہ، ہاء کے اظہار کے ساتھ، یہی مقدم ہے اور مصحف کا ضبط اسی پر ہے، اور ہاء کا بعد والی ہاء میں ادغام۔',
  tashil: 'حفص کے ہاں اس میں دوسرے ہمزہ کی تسہیل ہے، ہمزہ اور الف کے درمیان، بغیر مد کے، اور مصحف میں اس پر بھرا ہوا نقطہ ہے۔',
  ishmam: 'حفص کے ہاں اس میں دو وجوہ ہیں: اشمام، یعنی ادغام کے ساتھ ہونٹوں کو گول کرنا، اور روم، یعنی اظہار کے ساتھ پیش کا کچھ حصہ ادا کرنا۔ اشمام مقدم ہے۔',
  imala: 'حفص کے ہاں اس میں راء اور اس کے بعد کے الف کا امالۂ کبریٰ ہے، اور ان کے ہاں یہی ایک مقام ہے۔',
  sadSin: 'یہاں حفص کے ہاں صاد کو سین پڑھا جاتا ہے، جیسا کہ اس کے اوپر کا چھوٹا سین بتاتا ہے۔',
  daf: 'اس آیت میں تینوں مقامات پر اس کلمے کے ضاد میں حفص کے ہاں دو صحیح وجوہ ہیں: زبر اور پیش، اور مصحف کا ضبط زبر پر ہے۔',
  musaytirun: 'حفص کے ہاں صاد میں دو وجوہ ہیں: صاد اور سین، صاد زیادہ مشہور ہے، اور اس کے نیچے کا چھوٹا سین دوسری وجہ کی طرف اشارہ ہے۔',
  ibdal: 'حفص کے ہاں اس میں دو وجوہ ہیں: ہمزۂ وصل کو الف سے بدل کر چھ حرکات کھینچنا، یہی مقدم ہے اور مصحف کا ضبط اسی پر ہے، اور ہمزہ اور الف کے درمیان بغیر مد کے تسہیل۔',
  alifZero: 'جس حرف پر لمبوترا صفر ہو وہ وصل میں نہیں پڑھا جاتا اور اس پر وقف کرتے ہوئے پڑھا جاتا ہے۔',
  atani: 'اس پر وقف کرتے ہوئے حفص کے ہاں دو وجوہ ہیں: یاء کو ساکن باقی رکھنا، اور یاء کو حذف کر کے نون کو ساکن کرنا۔',
  salasila: 'آخری الف وصل میں نہیں پڑھا جاتا۔ وقف میں حفص کے ہاں دو وجوہ ہیں: اسے باقی رکھنا، اور اسے حذف کر کے لام کو ساکن کرنا۔',
  qawarira: 'دوسرے ﴿قَوَارِيرَاْ﴾ کا آخری الف نہ وصل میں پڑھا جاتا ہے نہ وقف میں۔',
  firq: '﴿فِرۡقࣲ﴾ کی راء میں حفص کے ہاں دو وجوہ ہیں: تفخیم اور ترقیق۔',
  misr: '﴿مِصۡرَ﴾ پر وقف کرتے ہوئے راء میں حفص کے ہاں دو وجوہ ہیں: تفخیم، جو مقدم ہے، اور ترقیق۔',
  qitr: '﴿ٱلۡقِطۡرِ﴾ پر وقف کرتے ہوئے راء میں حفص کے ہاں دو وجوہ ہیں: تفخیم اور ترقیق۔',
  ism: 'اگر ﴿ٱلِٱسۡمُ﴾ سے ابتدا کی جائے تو حفص کے ہاں دو وجوہ ہیں: ہمزۂ وصل کے ساتھ «أَلِسۡمُ»، اور اس کے بغیر «لِسۡمُ»۔',
  nudhur: '﴿وَنُذُرِ﴾ پر وقف کرتے ہوئے بہت سے اساتذہ راء کو باریک پڑھتے ہیں، اس میں اختلاف ہے، اس لیے ماہر قاری سے سن کر سیکھا جائے۔',
};

export const WORD_NOTE_TEXT: Record<Lang, Record<NoteKey, string>> = { ar: AR, en: EN, fr: FR, de: DE, pt: PT, ur: UR };

/**
 * The openings of the suras («الحروف المقطعة»): the letters are read by their names. By the opening's letters
 * (as the Complex writes them, marks taken off), the rules inside them for Hafs by way of al-Shatibiyyah
 * (hafs-reviewer, 19 Dec). The general line comes first, then what is particular to that opening.
 */
export type FatihaKey = 'alm' | 'almAal' | 'almS' | 'alr' | 'almr' | 'kaf' | 'th' | 'tsm' | 'ts' | 'ys' | 'sad' | 'hm' | 'qaf' | 'nun';

/** Sura → its opening's key (the opening is ayah 1, and in ash-Shura ayah 2 too). */
export const FAWATIH: Readonly<Record<number, FatihaKey>> = {
  2: 'alm', 3: 'almAal', 7: 'almS', 10: 'alr', 11: 'alr', 12: 'alr', 13: 'almr', 14: 'alr', 15: 'alr', 19: 'kaf', 20: 'th', 26: 'tsm', 27: 'ts', 28: 'tsm',
  29: 'alm', 30: 'alm', 31: 'alm', 32: 'alm', 36: 'ys', 38: 'sad', 40: 'hm', 41: 'hm', 42: 'hm', 43: 'hm', 44: 'hm', 45: 'hm', 46: 'hm', 50: 'qaf', 68: 'nun',
};

const F_AR: Record<'general' | FatihaKey, string> = {
  general: 'تُقرأ هذه الحروف بأسمائها. فما كان اسمه ثلاثة أحرف أوسطها حرف مد، وهي حروف «نقص عسلكم»، يُمدّ ست حركات مدًّا لازمًا، إلا العين ففيها أربع أو ست. وما كان اسمه حرفين، وهي حروف «حي طهر»، يُمدّ حركتين. والألف لا مد فيها.',
  alm: 'في ﴿الٓمٓ﴾ تُدغم ميم «لام» في ميم «ميم» بغنة.',
  almAal: 'في ﴿الٓمٓ﴾ تُدغم ميم «لام» في ميم «ميم» بغنة. وفي ميم «ميم» عند الوصل بـ﴿ٱللَّهُ﴾ ست حركات أو حركتان.',
  almS: 'في ﴿الٓمٓصٓ﴾ تُدغم ميم «لام» في ميم «ميم» بغنة، وتظهر ميم «ميم» قبل الصاد، وتُقلقل دال «صاد».',
  alr: 'في ﴿الٓر﴾ تُمدّ «لام» ست حركات، و«را» حركتين.',
  almr: 'في ﴿الٓمٓر﴾ تُدغم ميم «لام» في ميم «ميم» بغنة، وتظهر ميم «ميم» قبل الراء، و«را» حركتان.',
  kaf: 'في ﴿كٓهيعٓصٓ﴾ تُخفى نون «عين» عند الصاد بغنة، وفي العين أربع أو ست، وتُقلقل دال «صاد»، و«ها» و«يا» حركتان.',
  th: 'في ﴿طه﴾ تُمدّ «طا» و«ها» حركتين.',
  tsm: 'في ﴿طسٓمٓ﴾ تُدغم نون «سين» في ميم «ميم» بغنة، و«طا» حركتان.',
  ts: 'في ﴿طسٓ﴾ تُخفى نون «سين» عند التاء بعدها بغنة، و«طا» حركتان.',
  ys: 'في ﴿يسٓ﴾ تظهر نون «سين» عند الواو بعدها لحفص من طريق الشاطبية، و«يا» حركتان.',
  sad: 'في ﴿صٓ﴾ تُقلقل دال «صاد» وصلًا ووقفًا، وتزيد وضوحًا عند الوقف.',
  hm: 'في ﴿حمٓ﴾ تُمدّ «حا» حركتين و«ميم» ست حركات. وفي الشورى ﴿عٓسٓقٓ﴾: في العين أربع أو ست، وتُخفى نون «عين» عند السين ونون «سين» عند القاف بغنة.',
  qaf: 'في ﴿قٓ﴾ تُمدّ ست حركات، ولا قلقلة في القاف لأنها متحركة في اسمها.',
  nun: 'في ﴿نٓ﴾ تظهر النون عند الواو بعدها لحفص من طريق الشاطبية.',
};

const F_EN: Record<'general' | FatihaKey, string> = {
  general: 'These letters are read by their names. A name of three letters with a madd in the middle (the letters of «نقص عسلكم») is held six counts, a necessary madd, except ʿayn: four or six. A name of two letters (the letters of «حي طهر») is held two counts. Alif has no madd.',
  alm: 'In «الٓمٓ» the mim of «lam» merges into the mim of «mim» with ghunna.',
  almAal: 'In «الٓمٓ» the mim of «lam» merges into the mim of «mim» with ghunna. Joined to «ٱللَّهُ», the mim of «mim» takes six counts or two.',
  almS: 'In «الٓمٓصٓ» the mim of «lam» merges into the mim of «mim» with ghunna, the mim of «mim» stays clear before sad, and the dal of «sad» has qalqala.',
  alr: 'In «الٓر», «lam» is held six counts and «ra» two.',
  almr: 'In «الٓمٓر» the mim of «lam» merges into the mim of «mim» with ghunna, the mim of «mim» stays clear before ra, and «ra» is two counts.',
  kaf: 'In «كٓهيعٓصٓ» the nun of «ʿayn» is hidden before sad with ghunna, ʿayn takes four or six counts, the dal of «sad» has qalqala, and «ha» and «ya» are two counts.',
  th: 'In «طه», «ṭa» and «ha» are held two counts.',
  tsm: 'In «طسٓمٓ» the nun of «sin» merges into the mim of «mim» with ghunna, and «ṭa» is two counts.',
  ts: 'In «طسٓ» the nun of «sin» is hidden before the ta after it, with ghunna, and «ṭa» is two counts.',
  ys: 'In «يسٓ» the nun of «sin» stays clear before the waw after it, for Hafs by way of al-Shatibiyyah, and «ya» is two counts.',
  sad: 'In «صٓ» the dal of «sad» has qalqala when joining and stopping, clearer when stopping.',
  hm: 'In «حمٓ», «ḥa» is held two counts and «mim» six. In ash-Shura, «عٓسٓقٓ»: ʿayn takes four or six counts, and the nun of «ʿayn» before sin and the nun of «sin» before qaf are hidden with ghunna.',
  qaf: 'In «قٓ» the letter is held six counts; the qaf has no qalqala, as it is voweled in its name.',
  nun: 'In «نٓ» the nun stays clear before the waw after it, for Hafs by way of al-Shatibiyyah.',
};

const F_FR: Record<'general' | FatihaKey, string> = {
  general: 'Ces lettres se lisent par leur nom. Un nom de trois lettres avec un madd au milieu (les lettres de «\u00a0نقص عسلكم\u00a0») se prolonge six temps, un madd nécessaire, sauf le ʿayn\u00a0: quatre ou six. Un nom de deux lettres (les lettres de «\u00a0حي طهر\u00a0») se prolonge deux temps. L’alif n’a pas de madd.',
  alm: 'Dans «\u00a0الٓمٓ\u00a0», le mim de «\u00a0lam\u00a0» s’assimile au mim de «\u00a0mim\u00a0» avec ghunna.',
  almAal: 'Dans «\u00a0الٓمٓ\u00a0», le mim de «\u00a0lam\u00a0» s’assimile au mim de «\u00a0mim\u00a0» avec ghunna. Lié à «\u00a0ٱللَّهُ\u00a0», le mim de «\u00a0mim\u00a0» prend six temps ou deux.',
  almS: 'Dans «\u00a0الٓمٓصٓ\u00a0», le mim de «\u00a0lam\u00a0» s’assimile au mim de «\u00a0mim\u00a0» avec ghunna, le mim de «\u00a0mim\u00a0» reste clair devant le sad, et le dal de «\u00a0sad\u00a0» a la qalqala.',
  alr: 'Dans «\u00a0الٓر\u00a0», «\u00a0lam\u00a0» se prolonge six temps et «\u00a0ra\u00a0» deux.',
  almr: 'Dans «\u00a0الٓمٓر\u00a0», le mim de «\u00a0lam\u00a0» s’assimile au mim de «\u00a0mim\u00a0» avec ghunna, le mim de «\u00a0mim\u00a0» reste clair devant le ra, et «\u00a0ra\u00a0» a deux temps.',
  kaf: 'Dans «\u00a0كٓهيعٓصٓ\u00a0», le noun de «\u00a0ʿayn\u00a0» est dissimulé devant le sad avec ghunna, le ʿayn prend quatre ou six temps, le dal de «\u00a0sad\u00a0» a la qalqala, et «\u00a0ha\u00a0» et «\u00a0ya\u00a0» ont deux temps.',
  th: 'Dans «\u00a0طه\u00a0», «\u00a0ṭa\u00a0» et «\u00a0ha\u00a0» se prolongent deux temps.',
  tsm: 'Dans «\u00a0طسٓمٓ\u00a0», le noun de «\u00a0sin\u00a0» s’assimile au mim de «\u00a0mim\u00a0» avec ghunna, et «\u00a0ṭa\u00a0» a deux temps.',
  ts: 'Dans «\u00a0طسٓ\u00a0», le noun de «\u00a0sin\u00a0» est dissimulé devant le ta qui suit, avec ghunna, et «\u00a0ṭa\u00a0» a deux temps.',
  ys: 'Dans «\u00a0يسٓ\u00a0», le noun de «\u00a0sin\u00a0» reste clair devant le waw qui suit, pour Hafs par la voie d’ach-Chatibiyya, et «\u00a0ya\u00a0» a deux temps.',
  sad: 'Dans «\u00a0صٓ\u00a0», le dal de «\u00a0sad\u00a0» a la qalqala en liaison et à l’arrêt, plus nette à l’arrêt.',
  hm: 'Dans «\u00a0حمٓ\u00a0», «\u00a0ḥa\u00a0» se prolonge deux temps et «\u00a0mim\u00a0» six. Dans Ach-Choura, «\u00a0عٓسٓقٓ\u00a0»\u00a0: le ʿayn prend quatre ou six temps, et le noun de «\u00a0ʿayn\u00a0» devant le sin et le noun de «\u00a0sin\u00a0» devant le qaf sont dissimulés avec ghunna.',
  qaf: 'Dans «\u00a0قٓ\u00a0», la lettre se prolonge six temps\u00a0; le qaf n’a pas de qalqala, car il est vocalisé dans son nom.',
  nun: 'Dans «\u00a0نٓ\u00a0», le noun reste clair devant le waw qui suit, pour Hafs par la voie d’ach-Chatibiyya.',
};

const F_DE: Record<'general' | FatihaKey, string> = {
  general: 'Diese Buchstaben werden mit ihren Namen gelesen. Ein Name aus drei Buchstaben mit einem Madd in der Mitte (die Buchstaben von „نقص عسلكم“) wird sechs Zählzeiten gedehnt, ein notwendiger Madd, außer ʿAin: vier oder sechs. Ein Name aus zwei Buchstaben (die Buchstaben von „حي طهر“) wird zwei Zählzeiten gedehnt. Alif hat keinen Madd.',
  alm: 'In „الٓمٓ“ geht das Mīm von „Lām“ mit Ghunna in das Mīm von „Mīm“ über.',
  almAal: 'In „الٓمٓ“ geht das Mīm von „Lām“ mit Ghunna in das Mīm von „Mīm“ über. Mit „ٱللَّهُ“ verbunden hat das Mīm von „Mīm“ sechs Zählzeiten oder zwei.',
  almS: 'In „الٓمٓصٓ“ geht das Mīm von „Lām“ mit Ghunna in das Mīm von „Mīm“ über, das Mīm von „Mīm“ bleibt vor Ṣād deutlich, und das Dāl von „Ṣād“ hat Qalqala.',
  alr: 'In „الٓر“ wird „Lām“ sechs Zählzeiten gedehnt und „Rā“ zwei.',
  almr: 'In „الٓمٓر“ geht das Mīm von „Lām“ mit Ghunna in das Mīm von „Mīm“ über, das Mīm von „Mīm“ bleibt vor Rā deutlich, und „Rā“ hat zwei Zählzeiten.',
  kaf: 'In „كٓهيعٓصٓ“ wird das Nūn von „ʿAin“ vor Ṣād mit Ghunna verborgen, ʿAin hat vier oder sechs Zählzeiten, das Dāl von „Ṣād“ hat Qalqala, und „Hā“ und „Yā“ haben zwei Zählzeiten.',
  th: 'In „طه“ werden „Ṭā“ und „Hā“ zwei Zählzeiten gedehnt.',
  tsm: 'In „طسٓمٓ“ geht das Nūn von „Sīn“ mit Ghunna in das Mīm von „Mīm“ über, und „Ṭā“ hat zwei Zählzeiten.',
  ts: 'In „طسٓ“ wird das Nūn von „Sīn“ vor dem folgenden Tā mit Ghunna verborgen, und „Ṭā“ hat zwei Zählzeiten.',
  ys: 'In „يسٓ“ bleibt das Nūn von „Sīn“ vor dem folgenden Wāw deutlich, bei Hafs über asch-Schāṭibiyya, und „Yā“ hat zwei Zählzeiten.',
  sad: 'In „صٓ“ hat das Dāl von „Ṣād“ Qalqala beim Verbinden und Anhalten, deutlicher beim Anhalten.',
  hm: 'In „حمٓ“ wird „Ḥā“ zwei Zählzeiten gedehnt und „Mīm“ sechs. In asch-Schūrā, „عٓسٓقٓ“: ʿAin hat vier oder sechs Zählzeiten, und das Nūn von „ʿAin“ vor Sīn und das Nūn von „Sīn“ vor Qāf werden mit Ghunna verborgen.',
  qaf: 'In „قٓ“ wird der Buchstabe sechs Zählzeiten gedehnt; das Qāf hat keine Qalqala, weil es in seinem Namen vokalisiert ist.',
  nun: 'In „نٓ“ bleibt das Nūn vor dem folgenden Wāw deutlich, bei Hafs über asch-Schāṭibiyya.',
};

const F_PT: Record<'general' | FatihaKey, string> = {
  general: 'Estas letras leem-se pelo seu nome. Um nome de três letras com um madd no meio (as letras de «نقص عسلكم») prolonga-se seis tempos, um madd necessário, exceto o ʿayn: quatro ou seis. Um nome de duas letras (as letras de «حي طهر») prolonga-se dois tempos. O alif não tem madd.',
  alm: 'Em «الٓمٓ», o mim de «lam» assimila-se ao mim de «mim» com ghunna.',
  almAal: 'Em «الٓمٓ», o mim de «lam» assimila-se ao mim de «mim» com ghunna. Ligado a «ٱللَّهُ», o mim de «mim» tem seis tempos ou dois.',
  almS: 'Em «الٓمٓصٓ», o mim de «lam» assimila-se ao mim de «mim» com ghunna, o mim de «mim» fica claro antes do sad, e o dal de «sad» tem qalqala.',
  alr: 'Em «الٓر», «lam» prolonga-se seis tempos e «ra» dois.',
  almr: 'Em «الٓمٓر», o mim de «lam» assimila-se ao mim de «mim» com ghunna, o mim de «mim» fica claro antes do ra, e «ra» tem dois tempos.',
  kaf: 'Em «كٓهيعٓصٓ», o nun de «ʿayn» oculta-se antes do sad com ghunna, o ʿayn tem quatro ou seis tempos, o dal de «sad» tem qalqala, e «ha» e «ya» têm dois tempos.',
  th: 'Em «طه», «ṭa» e «ha» prolongam-se dois tempos.',
  tsm: 'Em «طسٓمٓ», o nun de «sin» assimila-se ao mim de «mim» com ghunna, e «ṭa» tem dois tempos.',
  ts: 'Em «طسٓ», o nun de «sin» oculta-se antes do ta seguinte, com ghunna, e «ṭa» tem dois tempos.',
  ys: 'Em «يسٓ», o nun de «sin» fica claro antes do waw seguinte, para Hafs pela via da Shatibiyya, e «ya» tem dois tempos.',
  sad: 'Em «صٓ», o dal de «sad» tem qalqala ao ligar e ao parar, mais clara ao parar.',
  hm: 'Em «حمٓ», «ḥa» prolonga-se dois tempos e «mim» seis. Em Ash-Shura, «عٓسٓقٓ»: o ʿayn tem quatro ou seis tempos, e o nun de «ʿayn» antes do sin e o nun de «sin» antes do qaf ocultam-se com ghunna.',
  qaf: 'Em «قٓ», a letra prolonga-se seis tempos; o qaf não tem qalqala, porque é vocalizado no seu nome.',
  nun: 'Em «نٓ», o nun fica claro antes do waw seguinte, para Hafs pela via da Shatibiyya.',
};

const F_UR: Record<'general' | FatihaKey, string> = {
  general: 'یہ حروف اپنے ناموں سے پڑھے جاتے ہیں۔ جن کا نام تین حروف کا ہو اور درمیانی حرف، حرفِ مد ہو، یعنی «نقص عسلكم» کے حروف، ان میں چھ حرکات کا مدِ لازم ہے، سوائے عین کے، کہ اس میں چار یا چھ ہیں۔ جن کا نام دو حروف کا ہو، یعنی «حي طهر» کے حروف، ان میں دو حرکات ہیں۔ الف میں کوئی مد نہیں۔',
  alm: '﴿الٓمٓ﴾ میں «لام» کی میم کا «میم» کی میم میں غنہ کے ساتھ ادغام ہے۔',
  almAal: '﴿الٓمٓ﴾ میں «لام» کی میم کا «میم» کی میم میں غنہ کے ساتھ ادغام ہے۔ ﴿ٱللَّهُ﴾ سے ملاتے وقت «میم» کی میم میں چھ حرکات یا دو حرکات ہیں۔',
  almS: '﴿الٓمٓصٓ﴾ میں «لام» کی میم کا «میم» کی میم میں غنہ کے ساتھ ادغام ہے، صاد سے پہلے «میم» کی میم کا اظہار ہے، اور «صاد» کی دال میں قلقلہ ہے۔',
  alr: '﴿الٓر﴾ میں «لام» چھ حرکات کھینچا جاتا ہے اور «را» دو حرکات۔',
  almr: '﴿الٓمٓر﴾ میں «لام» کی میم کا «میم» کی میم میں غنہ کے ساتھ ادغام ہے، راء سے پہلے «میم» کی میم کا اظہار ہے، اور «را» دو حرکات ہے۔',
  kaf: '﴿كٓهيعٓصٓ﴾ میں صاد کے پاس «عین» کے نون کا غنہ کے ساتھ اخفا ہے، عین میں چار یا چھ حرکات ہیں، «صاد» کی دال میں قلقلہ ہے، اور «ہا» اور «یا» دو دو حرکات ہیں۔',
  th: '﴿طه﴾ میں «طا» اور «ہا» دو دو حرکات کھینچے جاتے ہیں۔',
  tsm: '﴿طسٓمٓ﴾ میں «سین» کے نون کا «میم» کی میم میں غنہ کے ساتھ ادغام ہے، اور «طا» دو حرکات ہے۔',
  ts: '﴿طسٓ﴾ میں «سین» کے نون کا اس کے بعد کی تاء کے پاس غنہ کے ساتھ اخفا ہے، اور «طا» دو حرکات ہے۔',
  ys: '﴿يسٓ﴾ میں حفص کے ہاں شاطبیہ کے طریق سے بعد کے واو کے پاس «سین» کے نون کا اظہار ہے، اور «یا» دو حرکات ہے۔',
  sad: '﴿صٓ﴾ میں «صاد» کی دال میں وصل اور وقف دونوں میں قلقلہ ہے، اور وقف میں زیادہ واضح ہوتا ہے۔',
  hm: '﴿حمٓ﴾ میں «حا» دو حرکات اور «میم» چھ حرکات ہے۔ سورۂ شوریٰ میں ﴿عٓسٓقٓ﴾: عین میں چار یا چھ حرکات ہیں، سین کے پاس «عین» کے نون کا اور قاف کے پاس «سین» کے نون کا غنہ کے ساتھ اخفا ہے۔',
  qaf: '﴿قٓ﴾ چھ حرکات کھینچا جاتا ہے، اور قاف میں قلقلہ نہیں کیونکہ وہ اپنے نام میں متحرک ہے۔',
  nun: '﴿نٓ﴾ میں حفص کے ہاں شاطبیہ کے طریق سے بعد کے واو کے پاس نون کا اظہار ہے۔',
};

export const FATIHA_TEXT: Record<Lang, Record<'general' | FatihaKey, string>> = { ar: F_AR, en: F_EN, fr: F_FR, de: F_DE, pt: F_PT, ur: F_UR };
