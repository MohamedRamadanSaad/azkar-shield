/**
 * «تجويد الكلمة» (design أ, Mohamed 19 Dec): what the word sheet says of each rule — a short explanation
 * and where the rule is in «تحفة الأطفال» (al-Jamzūrī) and «المقدمة الجزرية» (Ibn al-Jazarī).
 *
 * The explanations are the app's own wording, after the hafs-reviewer's and the Islamic reviewer's
 * corrections of 19 Dec; they are not the poets' words nor their commentators'. The verse numbers follow
 * the well-known numbering: the Tuḥfa has 61 lines (the Shamela copy dropped line 2, «الحمد لله مصليًا على»,
 * so its numbers were one short), the Jazariyya as printed with its introduction and close. The verses'
 * text comes from tajweedMatn.ts (checked across editions), never from memory.
 *
 * Arabic is the reference; en/fr/de/pt follow it and go to the muslim-translator for review.
 */
import type { TajweedRule } from '../domain/tajweed';
import type { Lang } from '../domain/types';

export type MatnBook = 'tuhfa' | 'jazariyya';
export interface MatnRef {
  readonly book: MatnBook;
  readonly n: number;
}
/** The rules the sheet explains: the coloured ones, and those it finds itself without colouring them. */
export type InfoKey = TajweedRule | 'izhar_halqi' | 'izhar_shafawi' | 'lam_qamariyya';

const t = (...n: number[]): MatnRef[] => n.map((x) => ({ book: 'tuhfa', n: x }));
const j = (...n: number[]): MatnRef[] => n.map((x) => ({ book: 'jazariyya', n: x }));

export const TAJWEED_REFS: Record<InfoKey, readonly MatnRef[]> = {
  madd_6: [...t(47, 48, 49, 50, 51, 52, 53, 54), ...j(70)],
  madd_muttasil: [...t(42, 43), ...j(71)],
  madd_munfasil: [...t(42, 44), ...j(72)],
  madd_246: [...t(45), ...j(72)],
  madd_2: [...t(35, 36, 37, 39, 40), ...j(10)],
  ghunnah: [...t(17), ...j(62)],
  ikhfa: [...t(14, 15, 16), ...j(68)],
  ikhfa_shafawi: [...t(18, 19, 20), ...j(63)],
  iqlab: [...t(13), ...j(68)],
  idghaam_ghunnah: [...t(9, 10, 11), ...j(67)],
  idghaam_shafawi: [...t(21), ...j(50)],
  idghaam_no_ghunnah: [...t(12), ...j(66)],
  idghaam_mutajanisayn: [...t(32, 33), ...j(46, 50, 51)],
  idghaam_mutaqaribayn: [...t(31, 32, 33), ...j(46, 50, 51)],
  idghaam_mithlayn: [...t(30, 33), ...j(50, 51)],
  qalqalah: j(24, 39),
  hamzat_wasl: j(101, 102, 103),
  lam_shamsiyyah: t(24, 26, 27, 28),
  silent: [],
  izhar_halqi: [...t(6, 7, 8), ...j(66)],
  izhar_shafawi: [...t(18, 19, 22, 23), ...j(64)],
  lam_qamariyya: t(24, 25, 28),
};

/** The order of the rows when a word has several rules: as the sheet lists them. */
export const INFO_ORDER: readonly InfoKey[] = Object.keys(TAJWEED_REFS) as InfoKey[];

const AR: Record<InfoKey, string> = {
  madd_6:
    'حرف مدّ بعده سكون أصلي ثابت وصلًا ووقفًا، فيُمدّ ست حركات. ويكون في كلمة مثل ﴿ٱلضَّآلِّينَ﴾، أو في حرف من فواتح السور هجاؤه ثلاثة أحرف أوسطها حرف مد، مثل «لٓ» من ﴿الٓمٓ﴾. فإن أُدغم الساكن فهو مثقَّل، وإلا فمخفَّف. ويُستثنى «عٓ» في فاتحتي مريم والشورى، ويجوز فيها التوسط أربع حركات، والطول مقدَّم. وفي ميم ﴿الٓمٓ ٱللَّهُ﴾ أولَ آل عمران عند الوصل ست حركات أو حركتان. ومنه ﴿ءَآلذَّكَرَيۡنِ﴾ و﴿ءَآللَّهُ﴾ و﴿ءَآلۡـَٰٔنَ﴾ على وجه الإبدال، ولحفص فيها أيضًا التسهيل بلا مد.',
  madd_muttasil: 'حرف مد بعده همزة في الكلمة نفسها، فيجب مدّه، ويُمدّ عند حفص من طريق الشاطبية أربع حركات أو خمسًا. وإذا وُقف على همزة متطرفة، كـ﴿ٱلسَّمَآءِ﴾، جاز مدّه ست حركات.',
  madd_munfasil:
    'حرف مد في آخر كلمة وهمزة في أول الكلمة التالية، ويمدّه حفص من طريق الشاطبية أربع حركات أو خمسًا، والقصر ليس من هذا الطريق. ومنه المنفصل الحكمي في ﴿يَٰٓأَيُّهَا﴾ و﴿هَٰٓؤُلَآءِ﴾ و﴿يَٰٓـَٔادَمُ﴾، وصلةُ هاء الضمير قبل الهمزة مثل ﴿مَالَهُۥٓ أَخۡلَدَهُۥ﴾. ويُسوّى طوله في التلاوة كلها.',
  madd_246: 'حرف مد أو لين بعده حرف سُكّن للوقف، فيجوز فيه حركتان أو أربع أو ست. ولا يكون إلا عند الوقف، ولذلك يُلوَّن غالبًا في رؤوس الآي.',
  madd_2: 'الألف المفتوح ما قبلها، والواو الساكنة المضموم ما قبلها، والياء الساكنة المكسور ما قبلها، إذا لم يأتِ بعدها همز ولا سكون، تُمدّ حركتين. ولا تلوّنه هذه الطبقة إلا على حروف المد الصغيرة، كالألف الصغيرة في ﴿ٱلرَّحۡمَٰنِ﴾ وواو الصلة في ﴿لَهُۥ﴾.',
  ghunnah: 'النون أو الميم المشددة يخرج معها صوت من الأنف بمقدار حركتين، وتُسمّى كلٌّ منهما حرف غنة مشددًا.',
  ikhfa: 'النون الساكنة أو التنوين قبل أحد خمسة عشر حرفًا تُنطق بين الإظهار والإدغام، مع غنة مقدارها حركتان.',
  ikhfa_shafawi: 'تُخفى الميم الساكنة عند الباء مع غنة بمقدار حركتين، وصفة الشفتين تؤخذ بالمشافهة من مقرئ متقن.',
  iqlab: 'النون الساكنة أو التنوين قبل الباء تُقلب ميمًا مخفاة، مع غنة مقدارها حركتان.',
  idghaam_ghunnah:
    'النون الساكنة أو التنوين قبل أحد حروف «ينمو» من كلمة أخرى تُدغم فيه مع غنة. والإدغام كامل في النون والميم، وناقص في الواو والياء تبقى معه الغنة. ولحفص من طريق الشاطبية تُظهر النون في ﴿يسٓ وَٱلۡقُرۡءَانِ﴾ و﴿نٓۚ وَٱلۡقَلَمِ﴾.',
  idghaam_shafawi: 'الميم الساكنة قبل ميم متحركة تُدغم فيها بغنة، فتصيران ميمًا واحدة مشددة.',
  idghaam_no_ghunnah: 'النون الساكنة أو التنوين قبل اللام أو الراء تُدغم فيهما إدغامًا كاملًا بلا غنة، إلا ﴿مَنۡۜ رَاقࣲ﴾ ففيها لحفص سكت يمنع الإدغام.',
  idghaam_mutajanisayn:
    'حرفان اتفقا مخرجًا واختلفا صفة، والأول ساكن. ويُدغم الأول في الثاني عند حفص في مواضع محددة: الدال في التاء ﴿قَد تَّبَيَّنَ﴾، والتاء في الدال ﴿أُجِيبَت دَّعۡوَتُكُمَا﴾، والتاء في الطاء ﴿قَالَت طَّآئِفَةࣱ﴾، والذال في الظاء ﴿إِذ ظَّلَمُوٓاْ﴾، والثاء في الذال ﴿يَلۡهَثۚ ذَّٰلِكَ﴾، والباء في الميم ﴿ٱرۡكَب مَّعَنَا﴾، والطاء في التاء ﴿بَسَطتَ﴾ و﴿أَحَطتُ﴾ ويبقى معها إطباق الطاء، فهو إدغام ناقص.',
  idghaam_mutaqaribayn:
    'حرفان تقاربا مخرجًا أو صفة، والأول ساكن. ولا يُدغم عند حفص إلا في مواضع: اللام في الراء مثل ﴿قُل رَّبِّ﴾ و﴿بَل رَّفَعَهُ﴾، إلا ﴿بَلۡۜ رَانَ﴾ ففيها سكت، والقاف في الكاف في ﴿أَلَمۡ نَخۡلُقكُّم﴾، والإدغام الكامل فيها هو المقدَّم وعليه ضُبط المصحف، وفي الإدغام الناقص مع بقاء استعلاء القاف خلاف.',
  idghaam_mithlayn:
    'حرف ساكن بعده مثله متحرك، فيُدغم الأول في الثاني ويصيران حرفًا واحدًا مشددًا، مثل ﴿قُل لَّكُم﴾ و﴿ٱضۡرِب بِّعَصَاكَ﴾ و﴿عَصَواْ وَّكَانُواْ﴾. ولا يُدغم حرف المد في مثله، مثل ﴿قَالُواْ وَهُمۡ﴾ و﴿فِي يَوۡمٍ﴾.',
  qalqalah: 'حروف «قطب جد» إذا سكنت، سواء كان السكون أصليًا أو عارضًا للوقف، تُنطق بنبرة واضحة حتى لا تختفي، وتزيد وضوحًا عند الوقف.',
  hamzat_wasl: 'همزة تُنطق عند الابتداء بها، وتسقط في الوصل، ويُبدأ بها مضمومة أو مكسورة أو مفتوحة بحسب الكلمة.',
  lam_shamsiyyah: 'لام «ال» قبل أحد أربعة عشر حرفًا تُكتب ولا تُنطق، ويُشدَّد الحرف بعدها. ومنه اللام الأولى في لفظ الجلالة «ٱللَّه»: مكتوبة لا تُنطق، وتُدغم في اللام بعدها.',
  silent:
    'حرف مكتوب في رسم المصحف لا يُنطق، كالألف بعد واو الجماعة في ﴿قَالُواْ﴾، والواو في ﴿أُوْلَٰٓئِكَ﴾ و﴿ٱلصَّلَوٰةِ﴾. أما الحرف الذي عليه صفر مستطيل، كألف ﴿أَنَا۠﴾، فلا يُنطق وصلًا ويُنطق وقفًا.',
  izhar_halqi: 'النون الساكنة أو التنوين قبل أحد حروف الحلق الستة، الهمزة والهاء والعين والحاء والغين والخاء، تُنطق واضحة بلا غنة زائدة. ولا تلوّنه هذه الطبقة.',
  izhar_shafawi: 'الميم الساكنة قبل غير الميم والباء تُنطق واضحة بلا غنة، ويُحذر من إخفائها قبل الواو والفاء. ولا تلوّنه هذه الطبقة.',
  lam_qamariyya: 'لام «ال» قبل أحد أربعة عشر حرفًا، يجمعها قولُ صاحب التحفة: «ابْغِ حَجَّكَ وَخَفْ عَقِيمَهُ»، تُنطق ساكنة واضحة. ولا تلوّنه هذه الطبقة.',
};

const EN: Record<InfoKey, string> = {
  madd_6:
    'A madd letter followed by a sukun that is part of the word and stays both when joining and when stopping: it is held six counts. It comes in a word, as in «ٱلضَّآلِّينَ», or in a letter that opens a sura whose name has three letters with a madd in the middle, as «لٓ» in «الٓمٓ». If the sukun letter merges into the next it is called heavy, otherwise light. Except «عٓ» at the start of Maryam and Ash-Shura: four counts are allowed, six preferred. The mim of «الٓمٓ ٱللَّهُ» at the start of Al Imran, when joined, takes six counts or two. Also «ءَآلذَّكَرَيۡنِ», «ءَآللَّهُ» and «ءَآلۡـَٰٔنَ» when the hamza is changed to an alif; Hafs also reads them with the hamza eased, without madd.',
  madd_muttasil: 'A madd letter followed by a hamza in the same word: it must be lengthened, four or five counts for Hafs by way of al-Shatibiyyah. When stopping on a final hamza, as in «ٱلسَّمَآءِ», it may be held six.',
  madd_munfasil:
    'A madd letter at the end of a word with a hamza at the start of the next: Hafs by way of al-Shatibiyyah lengthens it four or five counts; shortening it is not of this route. It includes the madd counted as separate in «يَٰٓأَيُّهَا», «هَٰٓؤُلَآءِ» and «يَٰٓـَٔادَمُ», and the lengthened pronoun ha before a hamza, as in «مَالَهُۥٓ أَخۡلَدَهُۥ». Keep the same length throughout a recitation.',
  madd_246: 'A madd or lin letter followed by a letter made silent by stopping: two, four or six counts. It happens only when stopping, so it is mostly coloured at the ends of verses.',
  madd_2: 'Alif after a fatha, silent waw after a damma and silent ya after a kasra, with no hamza or sukun after them, are held two counts. This layer colours it only on the small madd letters, such as the small alif in «ٱلرَّحۡمَٰنِ» and the waw of «لَهُۥ».',
  ghunnah: 'A nun or mim with shadda carries a nasal sound for two counts; each is called a doubled letter of ghunna.',
  ikhfa: 'A silent nun or tanween before one of fifteen letters is said between clear and merged, with a ghunna of two counts.',
  ikhfa_shafawi: 'A silent mim before ba is hidden with a ghunna of two counts; how the lips are held is learned by hearing a qualified reciter.',
  iqlab: 'A silent nun or tanween before ba turns into a hidden mim, with a ghunna of two counts.',
  idghaam_ghunnah:
    'A silent nun or tanween before one of the letters of «ينمو» in the next word merges into it with a ghunna: fully into nun and mim, partly into waw and ya, keeping the ghunna. For Hafs by way of al-Shatibiyyah the nun stays clear in «يسٓ وَٱلۡقُرۡءَانِ» and «نٓۚ وَٱلۡقَلَمِ».',
  idghaam_shafawi: 'A silent mim before a voweled mim merges into it with a ghunna, the two becoming one mim with shadda.',
  idghaam_no_ghunnah: 'A silent nun or tanween before lam or ra merges into it fully, without ghunna, except «مَنۡۜ رَاقࣲ», where Hafs pauses briefly and does not merge.',
  idghaam_mutajanisayn:
    'Two letters from the same place of articulation with different qualities, the first silent. Hafs merges the first into the second in set places: dal into ta «قَد تَّبَيَّنَ», ta into dal «أُجِيبَت دَّعۡوَتُكُمَا», ta into ṭa «قَالَت طَّآئِفَةࣱ», dhal into ẓa «إِذ ظَّلَمُوٓاْ», tha into dhal «يَلۡهَثۚ ذَّٰلِكَ», ba into mim «ٱرۡكَب مَّعَنَا», and ṭa into ta in «بَسَطتَ» and «أَحَطتُ», where the ṭa keeps its heaviness: a partial merging.',
  idghaam_mutaqaribayn:
    'Two letters close in articulation or quality, the first silent. Hafs merges them only in some places: lam into ra, as «قُل رَّبِّ» and «بَل رَّفَعَهُ» (but «بَلۡۜ رَانَ» has a brief pause), and qaf into kaf in «أَلَمۡ نَخۡلُقكُّم», where full merging is preferred and is how the mushaf is marked; a partial merging, keeping the qaf’s heaviness, is disputed.',
  idghaam_mithlayn:
    'A silent letter followed by the same letter voweled: the first merges into the second and they become one letter with shadda, as «قُل لَّكُم», «ٱضۡرِب بِّعَصَاكَ» and «عَصَواْ وَّكَانُواْ». A madd letter does not merge into its like, as «قَالُواْ وَهُمۡ» and «فِي يَوۡمٍ».',
  qalqalah: 'The letters of «قطب جد», when silent, whether by the word or by stopping, are said with a clear bounce so they are not lost; it is clearer when stopping.',
  hamzat_wasl: 'A hamza said when starting with it and dropped when joining; you start it with a damma, kasra or fatha according to the word.',
  lam_shamsiyyah: 'The lam of «ال» before one of fourteen letters is written but not said, and the letter after it is doubled. So is the first lam of the name «ٱللَّه»: written, not said, merged into the lam after it.',
  silent:
    'A letter written in the mushaf’s spelling but not said, such as the alif after the plural waw in «قَالُواْ», and the waw in «أُوْلَٰٓئِكَ» and «ٱلصَّلَوٰةِ». A letter under a rectangular zero, as the alif of «أَنَا۠», is not said when joining but is said when stopping.',
  izhar_halqi: 'A silent nun or tanween before one of the six throat letters (hamza, ha, ʿayn, ḥa, ghayn, kha) is said clearly, without extra ghunna. This layer does not colour it.',
  izhar_shafawi: 'A silent mim before any letter but mim and ba is said clearly, without ghunna; take care not to hide it before waw and fa. This layer does not colour it.',
  lam_qamariyya: 'The lam of «ال» before one of fourteen letters, gathered, as in the Tuḥfa, in «ابْغِ حَجَّكَ وَخَفْ عَقِيمَهُ», is said clearly with sukun. This layer does not colour it.',
};

const FR: Record<InfoKey, string> = {
  madd_6:
    'Une lettre de madd suivie d’un soukoun propre au mot, présent à la liaison comme à l’arrêt\u00a0: on la prolonge six temps. Cela se trouve dans un mot, comme «\u00a0ٱلضَّآلِّينَ\u00a0», ou dans une lettre d’ouverture de sourate qui s’épelle en trois lettres avec un madd au milieu, comme «\u00a0لٓ\u00a0» dans «\u00a0الٓمٓ\u00a0». Si la lettre au soukoun s’assimile à la suivante, le madd est dit lourd, sinon léger. Sauf «\u00a0عٓ\u00a0» au début de Maryam et d’Ach-Choura\u00a0: quatre temps sont permis, six de préférence. Le mim de «\u00a0الٓمٓ ٱللَّهُ\u00a0» au début d’Al Imran, en liaison, prend six temps ou deux. De même «\u00a0ءَآلذَّكَرَيۡنِ\u00a0», «\u00a0ءَآللَّهُ\u00a0» et «\u00a0ءَآلۡـَٰٔنَ\u00a0» quand la hamza devient un alif\u00a0; Hafs les lit aussi avec la hamza adoucie, sans madd.',
  madd_muttasil: 'Une lettre de madd suivie d’une hamza dans le même mot\u00a0: le madd est obligatoire, quatre ou cinq temps pour Hafs par la voie d’ach-Chatibiyya. À l’arrêt sur une hamza finale, comme dans «\u00a0ٱلسَّمَآءِ\u00a0», on peut tenir six temps.',
  madd_munfasil:
    'Une lettre de madd en fin de mot et une hamza au début du mot suivant\u00a0: Hafs, par la voie d’ach-Chatibiyya, la prolonge quatre ou cinq temps\u00a0; l’abréger n’est pas de cette voie. Cela comprend le madd compté comme séparé dans «\u00a0يَٰٓأَيُّهَا\u00a0», «\u00a0هَٰٓؤُلَآءِ\u00a0» et «\u00a0يَٰٓـَٔادَمُ\u00a0», et le ha du pronom prolongé devant une hamza, comme «\u00a0مَالَهُۥٓ أَخۡلَدَهُۥ\u00a0». On garde la même longueur dans toute la récitation.',
  madd_246: 'Une lettre de madd ou de lîn suivie d’une lettre qui prend un soukoun à l’arrêt\u00a0: deux, quatre ou six temps. Il n’existe qu’à l’arrêt, c’est pourquoi il est surtout coloré en fin de verset.',
  madd_2: 'L’alif après une fatha, le waw avec soukoun après une damma et le ya avec soukoun après une kasra, sans hamza ni soukoun après eux, se prolongent deux temps. Cette couche ne le colore que sur les petites lettres de madd, comme le petit alif de «\u00a0ٱلرَّحۡمَٰنِ\u00a0» et le waw de «\u00a0لَهُۥ\u00a0».',
  ghunnah: 'Le noun ou le mim portant une chadda s’accompagne d’un son nasal de deux temps\u00a0; chacun est appelé lettre de ghunna redoublée.',
  ikhfa: 'Le noun avec soukoun ou le tanwin devant l’une de quinze lettres se prononce entre la clarté et l’assimilation, avec une ghunna de deux temps.',
  ikhfa_shafawi: 'Le mim avec soukoun devant le ba est dissimulé avec une ghunna de deux temps\u00a0; la position des lèvres s’apprend oralement auprès d’un récitateur qualifié.',
  iqlab: 'Le noun avec soukoun ou le tanwin devant le ba se change en un mim dissimulé, avec une ghunna de deux temps.',
  idghaam_ghunnah:
    'Le noun avec soukoun ou le tanwin devant l’une des lettres de «\u00a0ينمو\u00a0» dans le mot suivant s’y assimile avec ghunna\u00a0: entièrement dans le noun et le mim, partiellement dans le waw et le ya, la ghunna restant. Pour Hafs par la voie d’ach-Chatibiyya, le noun reste clair dans «\u00a0يسٓ وَٱلۡقُرۡءَانِ\u00a0» et «\u00a0نٓۚ وَٱلۡقَلَمِ\u00a0».',
  idghaam_shafawi: 'Le mim avec soukoun devant un mim vocalisé s’y assimile avec ghunna\u00a0: les deux deviennent un seul mim portant une chadda.',
  idghaam_no_ghunnah: 'Le noun avec soukoun ou le tanwin devant le lam ou le ra s’y assimile entièrement, sans ghunna, sauf dans «\u00a0مَنۡۜ رَاقࣲ\u00a0», où Hafs marque une courte pause qui empêche l’assimilation.',
  idghaam_mutajanisayn:
    'Deux lettres de même point d’articulation et de qualités différentes, la première avec soukoun. Hafs assimile la première à la seconde en des endroits précis\u00a0: le dal dans le ta «\u00a0قَد تَّبَيَّنَ\u00a0», le ta dans le dal «\u00a0أُجِيبَت دَّعۡوَتُكُمَا\u00a0», le ta dans le ṭa «\u00a0قَالَت طَّآئِفَةࣱ\u00a0», le dhal dans le ẓa «\u00a0إِذ ظَّلَمُوٓاْ\u00a0», le tha dans le dhal «\u00a0يَلۡهَثۚ ذَّٰلِكَ\u00a0», le ba dans le mim «\u00a0ٱرۡكَب مَّعَنَا\u00a0», et le ṭa dans le ta dans «\u00a0بَسَطتَ\u00a0» et «\u00a0أَحَطتُ\u00a0», où le ṭa garde son emphase\u00a0: une assimilation partielle.',
  idghaam_mutaqaribayn:
    'Deux lettres proches par l’articulation ou les qualités, la première avec soukoun. Hafs ne les assimile qu’en certains endroits\u00a0: le lam dans le ra, comme «\u00a0قُل رَّبِّ\u00a0» et «\u00a0بَل رَّفَعَهُ\u00a0» (mais «\u00a0بَلۡۜ رَانَ\u00a0» a une courte pause), et le qaf dans le kaf dans «\u00a0أَلَمۡ نَخۡلُقكُّم\u00a0», où l’assimilation complète est préférée et marquée dans le mushaf\u00a0; l’assimilation partielle, gardant l’élévation du qaf, est discutée.',
  idghaam_mithlayn:
    'Une lettre avec soukoun suivie de la même lettre vocalisée\u00a0: la première s’assimile à la seconde et elles deviennent une seule lettre portant une chadda, comme «\u00a0قُل لَّكُم\u00a0», «\u00a0ٱضۡرِب بِّعَصَاكَ\u00a0» et «\u00a0عَصَواْ وَّكَانُواْ\u00a0». Une lettre de madd ne s’assimile pas à sa semblable, comme «\u00a0قَالُواْ وَهُمۡ\u00a0» et «\u00a0فِي يَوۡمٍ\u00a0».',
  qalqalah: 'Les lettres de «\u00a0قطب جد\u00a0», quand elles portent un soukoun, qu’il vienne du mot ou de l’arrêt, se prononcent avec un net rebond pour ne pas disparaître\u00a0; il est plus net à l’arrêt.',
  hamzat_wasl: 'Une hamza prononcée quand on commence par elle et qui tombe en liaison\u00a0; on la commence avec une damma, une kasra ou une fatha selon le mot.',
  lam_shamsiyyah: 'Le lam de «\u00a0ال\u00a0» devant l’une de quatorze lettres s’écrit mais ne se prononce pas, et la lettre suivante est redoublée. De même le premier lam du nom «\u00a0ٱللَّه\u00a0»\u00a0: écrit, non prononcé, assimilé au lam qui suit.',
  silent:
    'Une lettre écrite dans l’orthographe du mushaf mais non prononcée, comme l’alif après le waw du pluriel dans «\u00a0قَالُواْ\u00a0», et le waw dans «\u00a0أُوْلَٰٓئِكَ\u00a0» et «\u00a0ٱلصَّلَوٰةِ\u00a0». Une lettre surmontée d’un zéro rectangulaire, comme l’alif de «\u00a0أَنَا۠\u00a0», ne se prononce pas en liaison mais se prononce à l’arrêt.',
  izhar_halqi: 'Le noun avec soukoun ou le tanwin devant l’une des six lettres gutturales (hamza, ha, ʿayn, ḥa, ghayn, kha) se prononce clairement, sans ghunna ajoutée. Cette couche ne le colore pas.',
  izhar_shafawi: 'Le mim avec soukoun devant toute lettre sauf le mim et le ba se prononce clairement, sans ghunna\u00a0; on veille à ne pas le dissimuler devant le waw et le fa. Cette couche ne le colore pas.',
  lam_qamariyya: 'Le lam de «\u00a0ال\u00a0» devant l’une de quatorze lettres, réunies dans la formule de la Tuḥfa «\u00a0ابْغِ حَجَّكَ وَخَفْ عَقِيمَهُ\u00a0», se prononce clairement avec un soukoun. Cette couche ne le colore pas.',
};

const DE: Record<InfoKey, string> = {
  madd_6:
    'Ein Madd-Buchstabe, auf den ein zum Wort gehörendes Sukūn folgt, das beim Verbinden wie beim Anhalten bleibt: Er wird sechs Zählzeiten gedehnt. Das kommt in einem Wort vor, wie in „ٱلضَّآلِّينَ“, oder in einem Buchstaben am Anfang einer Sure, dessen Name drei Buchstaben mit einem Madd in der Mitte hat, wie „لٓ“ in „الٓمٓ“. Geht der Sukūn-Buchstabe in den folgenden über, heißt der Madd schwer, sonst leicht. Ausgenommen ist „عٓ“ am Anfang von Maryam und asch-Schūrā: vier Zählzeiten sind erlaubt, sechs bevorzugt. Das Mīm von „الٓمٓ ٱللَّهُ“ am Anfang von Āl ʿImrān hat beim Verbinden sechs Zählzeiten oder zwei. Ebenso „ءَآلذَّكَرَيۡنِ“, „ءَآللَّهُ“ und „ءَآلۡـَٰٔنَ“, wenn die Hamza zu einem Alif wird; Hafs liest sie auch mit erleichterter Hamza, ohne Madd.',
  madd_muttasil: 'Ein Madd-Buchstabe, auf den im selben Wort eine Hamza folgt: Er muss gedehnt werden, bei Hafs über asch-Schāṭibiyya vier oder fünf Zählzeiten. Beim Anhalten auf einer Hamza am Wortende, wie in „ٱلسَّمَآءِ“, darf er sechs Zählzeiten dauern.',
  madd_munfasil:
    'Ein Madd-Buchstabe am Ende eines Wortes und eine Hamza am Anfang des nächsten: Hafs dehnt ihn über asch-Schāṭibiyya vier oder fünf Zählzeiten; das Kürzen gehört nicht zu diesem Weg. Dazu gehört der als getrennt geltende Madd in „يَٰٓأَيُّهَا“, „هَٰٓؤُلَآءِ“ und „يَٰٓـَٔادَمُ“ sowie das gedehnte Hā des Pronomens vor einer Hamza, wie in „مَالَهُۥٓ أَخۡلَدَهُۥ“. Die Länge bleibt in der ganzen Rezitation gleich.',
  madd_246: 'Ein Madd- oder Līn-Buchstabe, auf den ein Buchstabe folgt, der durch das Anhalten ein Sukūn bekommt: zwei, vier oder sechs Zählzeiten. Es gibt ihn nur beim Anhalten, deshalb ist er meist an Versenden gefärbt.',
  madd_2: 'Alif nach Fatḥa, Wāw mit Sukūn nach Ḍamma und Yā mit Sukūn nach Kasra, ohne Hamza oder Sukūn danach, werden zwei Zählzeiten gedehnt. Diese Ebene färbt ihn nur auf den kleinen Madd-Buchstaben, wie dem kleinen Alif in „ٱلرَّحۡمَٰنِ“ und dem Wāw von „لَهُۥ“.',
  ghunnah: 'Ein Nūn oder Mīm mit Schadda trägt zwei Zählzeiten einen Nasalklang; beide heißen verdoppelte Ghunna-Buchstaben.',
  ikhfa: 'Ein Nūn mit Sukūn oder ein Tanwīn vor einem von fünfzehn Buchstaben wird zwischen deutlich und angeglichen gesprochen, mit einer Ghunna von zwei Zählzeiten.',
  ikhfa_shafawi: 'Ein Mīm mit Sukūn vor Bā wird mit einer Ghunna von zwei Zählzeiten verborgen; die Haltung der Lippen lernt man mündlich bei einem qualifizierten Rezitator.',
  iqlab: 'Ein Nūn mit Sukūn oder ein Tanwīn vor Bā wird zu einem verborgenen Mīm, mit einer Ghunna von zwei Zählzeiten.',
  idghaam_ghunnah:
    'Ein Nūn mit Sukūn oder ein Tanwīn vor einem der Buchstaben von „ينمو“ im nächsten Wort geht mit Ghunna in ihn über: ganz in Nūn und Mīm, teilweise in Wāw und Yā, wobei die Ghunna bleibt. Bei Hafs über asch-Schāṭibiyya bleibt das Nūn deutlich in „يسٓ وَٱلۡقُرۡءَانِ“ und „نٓۚ وَٱلۡقَلَمِ“.',
  idghaam_shafawi: 'Ein Mīm mit Sukūn vor einem vokalisierten Mīm geht mit Ghunna in es über; beide werden ein Mīm mit Schadda.',
  idghaam_no_ghunnah: 'Ein Nūn mit Sukūn oder ein Tanwīn vor Lām oder Rā geht ganz und ohne Ghunna in sie über, außer in „مَنۡۜ رَاقࣲ“, wo Hafs kurz innehält und nicht angleicht.',
  idghaam_mutajanisayn:
    'Zwei Buchstaben mit derselben Artikulationsstelle und verschiedenen Eigenschaften, der erste mit Sukūn. Hafs gleicht den ersten an bestimmten Stellen an den zweiten an: Dāl an Tā „قَد تَّبَيَّنَ“, Tā an Dāl „أُجِيبَت دَّعۡوَتُكُمَا“, Tā an Ṭā „قَالَت طَّآئِفَةࣱ“, Dhāl an Ẓā „إِذ ظَّلَمُوٓاْ“, Thā an Dhāl „يَلۡهَثۚ ذَّٰلِكَ“, Bā an Mīm „ٱرۡكَب مَّعَنَا“, und Ṭā an Tā in „بَسَطتَ“ und „أَحَطتُ“, wo das Ṭā seine Schwere behält: eine teilweise Angleichung.',
  idghaam_mutaqaribayn:
    'Zwei Buchstaben, die sich in Artikulation oder Eigenschaft nahestehen, der erste mit Sukūn. Hafs gleicht nur an einigen Stellen an: Lām an Rā, wie „قُل رَّبِّ“ und „بَل رَّفَعَهُ“ (aber „بَلۡۜ رَانَ“ hat eine kurze Pause), und Qāf an Kāf in „أَلَمۡ نَخۡلُقكُّم“; dort ist die volle Angleichung bevorzugt und im Mushaf bezeichnet; die teilweise, bei der die Erhebung des Qāf bleibt, ist umstritten.',
  idghaam_mithlayn:
    'Ein Buchstabe mit Sukūn, auf den derselbe Buchstabe vokalisiert folgt: Der erste geht in den zweiten über, und beide werden ein Buchstabe mit Schadda, wie „قُل لَّكُم“, „ٱضۡرِب بِّعَصَاكَ“ und „عَصَواْ وَّكَانُواْ“. Ein Madd-Buchstabe geht nicht in seinesgleichen über, wie in „قَالُواْ وَهُمۡ“ und „فِي يَوۡمٍ“.',
  qalqalah: 'Die Buchstaben von „قطب جد“ werden, wenn sie ein Sukūn tragen, ob vom Wort her oder durch das Anhalten, mit deutlichem Nachschlag gesprochen, damit sie nicht verschwinden; beim Anhalten ist er deutlicher.',
  hamzat_wasl: 'Eine Hamza, die man spricht, wenn man mit ihr beginnt, und die beim Verbinden wegfällt; man beginnt sie je nach Wort mit Ḍamma, Kasra oder Fatḥa.',
  lam_shamsiyyah: 'Das Lām von „ال“ vor einem von vierzehn Buchstaben wird geschrieben, aber nicht gesprochen, und der folgende Buchstabe wird verdoppelt. Ebenso das erste Lām des Namens „ٱللَّه“: geschrieben, nicht gesprochen, in das folgende Lām angeglichen.',
  silent:
    'Ein Buchstabe, der in der Schreibweise des Mushaf steht, aber nicht gesprochen wird, wie das Alif nach dem Plural-Wāw in „قَالُواْ“ und das Wāw in „أُوْلَٰٓئِكَ“ und „ٱلصَّلَوٰةِ“. Ein Buchstabe unter einer rechteckigen Null, wie das Alif von „أَنَا۠“, wird beim Verbinden nicht, beim Anhalten aber gesprochen.',
  izhar_halqi: 'Ein Nūn mit Sukūn oder ein Tanwīn vor einem der sechs Kehllaute (Hamza, Hā, ʿAin, Ḥā, Ghain, Chā) wird deutlich gesprochen, ohne zusätzliche Ghunna. Diese Ebene färbt es nicht.',
  izhar_shafawi: 'Ein Mīm mit Sukūn vor jedem Buchstaben außer Mīm und Bā wird deutlich gesprochen, ohne Ghunna; vor Wāw und Fā darf es nicht verborgen werden. Diese Ebene färbt es nicht.',
  lam_qamariyya: 'Das Lām von „ال“ vor einem von vierzehn Buchstaben, zusammengefasst in der Merkformel der Tuḥfa „ابْغِ حَجَّكَ وَخَفْ عَقِيمَهُ“, wird deutlich mit Sukūn gesprochen. Diese Ebene färbt es nicht.',
};

const PT: Record<InfoKey, string> = {
  madd_6:
    'Uma letra de madd seguida de um sukun próprio da palavra, que se mantém tanto ao ligar como ao parar: prolonga-se seis tempos. Ocorre numa palavra, como em «ٱلضَّآلِّينَ», ou numa letra de abertura de surata que se soletra com três letras, com um madd no meio, como «لٓ» em «الٓمٓ». Se a letra com sukun se assimila à seguinte, o madd diz-se pesado; caso contrário, leve. Exceto «عٓ» no início de Maryam e de Ash-Shura: quatro tempos são permitidos, sendo seis o preferido. O mim de «الٓمٓ ٱللَّهُ» no início de Al Imran, ao ligar, tem seis tempos ou dois. Também «ءَآلذَّكَرَيۡنِ», «ءَآللَّهُ» e «ءَآلۡـَٰٔنَ» quando a hamza se torna um alif; Hafs lê-as também com a hamza suavizada, sem madd.',
  madd_muttasil: 'Uma letra de madd seguida de uma hamza na mesma palavra: o madd é obrigatório, quatro ou cinco tempos para Hafs pela via da Shatibiyya. Ao parar numa hamza final, como em «ٱلسَّمَآءِ», pode durar seis tempos.',
  madd_munfasil:
    'Uma letra de madd no fim de uma palavra e uma hamza no início da seguinte: Hafs, pela via da Shatibiyya, prolonga-a quatro ou cinco tempos; encurtá-la não é desta via. Inclui o madd considerado separado em «يَٰٓأَيُّهَا», «هَٰٓؤُلَآءِ» e «يَٰٓـَٔادَمُ», e o ha do pronome prolongado antes de uma hamza, como «مَالَهُۥٓ أَخۡلَدَهُۥ». Mantém-se a mesma duração em toda a recitação.',
  madd_246: 'Uma letra de madd ou de lin seguida de uma letra que recebe sukun pela paragem: dois, quatro ou seis tempos. Só existe ao parar, por isso aparece colorido sobretudo no fim dos versículos.',
  madd_2: 'O alif depois de fatha, o waw com sukun depois de damma e o ya com sukun depois de kasra, sem hamza nem sukun depois, prolongam-se dois tempos. Esta camada só o colore nas pequenas letras de madd, como o pequeno alif de «ٱلرَّحۡمَٰنِ» e o waw de «لَهُۥ».',
  ghunnah: 'O nun ou o mim com shadda leva um som nasal de dois tempos; cada um chama-se letra de ghunna dupla.',
  ikhfa: 'O nun com sukun ou o tanwin antes de uma de quinze letras pronuncia-se entre o claro e o assimilado, com uma ghunna de dois tempos.',
  ikhfa_shafawi: 'O mim com sukun antes do ba oculta-se com uma ghunna de dois tempos; a posição dos lábios aprende-se oralmente com um recitador qualificado.',
  iqlab: 'O nun com sukun ou o tanwin antes do ba transforma-se num mim oculto, com uma ghunna de dois tempos.',
  idghaam_ghunnah:
    'O nun com sukun ou o tanwin antes de uma das letras de «ينمو» na palavra seguinte assimila-se a ela com ghunna: por completo no nun e no mim, em parte no waw e no ya, mantendo a ghunna. Para Hafs pela via da Shatibiyya, o nun fica claro em «يسٓ وَٱلۡقُرۡءَانِ» e «نٓۚ وَٱلۡقَلَمِ».',
  idghaam_shafawi: 'O mim com sukun antes de um mim vocalizado assimila-se a ele com ghunna; os dois tornam-se um só mim com shadda.',
  idghaam_no_ghunnah: 'O nun com sukun ou o tanwin antes do lam ou do ra assimila-se por completo, sem ghunna, exceto em «مَنۡۜ رَاقࣲ», onde Hafs faz uma breve pausa que impede a assimilação.',
  idghaam_mutajanisayn:
    'Duas letras com o mesmo ponto de articulação e qualidades diferentes, a primeira com sukun. Hafs assimila a primeira à segunda em lugares definidos: o dal no ta «قَد تَّبَيَّنَ», o ta no dal «أُجِيبَت دَّعۡوَتُكُمَا», o ta no ṭa «قَالَت طَّآئِفَةࣱ», o dhal no ẓa «إِذ ظَّلَمُوٓاْ», o tha no dhal «يَلۡهَثۚ ذَّٰلِكَ», o ba no mim «ٱرۡكَب مَّعَنَا», e o ṭa no ta em «بَسَطتَ» e «أَحَطتُ», onde o ṭa mantém a sua ênfase: uma assimilação parcial.',
  idghaam_mutaqaribayn:
    'Duas letras próximas na articulação ou nas qualidades, a primeira com sukun. Hafs só as assimila em alguns lugares: o lam no ra, como «قُل رَّبِّ» e «بَل رَّفَعَهُ» (mas «بَلۡۜ رَانَ» tem uma breve pausa), e o qaf no kaf em «أَلَمۡ نَخۡلُقكُّم», onde a assimilação completa é a preferida e a marcada no mushaf; a parcial, mantendo a elevação do qaf, é discutida.',
  idghaam_mithlayn:
    'Uma letra com sukun seguida da mesma letra vocalizada: a primeira assimila-se à segunda e tornam-se uma só letra com shadda, como «قُل لَّكُم», «ٱضۡرِب بِّعَصَاكَ» e «عَصَواْ وَّكَانُواْ». Uma letra de madd não se assimila à sua igual, como «قَالُواْ وَهُمۡ» e «فِي يَوۡمٍ».',
  qalqalah: 'As letras de «قطب جد», quando têm sukun, seja o da própria palavra ou o da paragem, pronunciam-se com um ressalto claro para não se perderem; é mais claro ao parar.',
  hamzat_wasl: 'Uma hamza pronunciada quando se começa por ela e que cai ao ligar; começa-se com damma, kasra ou fatha conforme a palavra.',
  lam_shamsiyyah: 'O lam de «ال» antes de uma de catorze letras escreve-se mas não se pronuncia, e a letra seguinte duplica-se. Assim também o primeiro lam do nome «ٱللَّه»: escrito, não pronunciado, assimilado ao lam seguinte.',
  silent:
    'Uma letra escrita na ortografia do mushaf mas não pronunciada, como o alif depois do waw do plural em «قَالُواْ», e o waw em «أُوْلَٰٓئِكَ» e «ٱلصَّلَوٰةِ». Uma letra com um zero retangular, como o alif de «أَنَا۠», não se pronuncia ao ligar mas pronuncia-se ao parar.',
  izhar_halqi: 'O nun com sukun ou o tanwin antes de uma das seis letras guturais (hamza, ha, ʿayn, ḥa, ghayn, kha) pronuncia-se claramente, sem ghunna acrescentada. Esta camada não o colore.',
  izhar_shafawi: 'O mim com sukun antes de qualquer letra exceto o mim e o ba pronuncia-se claramente, sem ghunna; tem-se cuidado para não o ocultar antes do waw e do fa. Esta camada não o colore.',
  lam_qamariyya: 'O lam de «ال» antes de uma de catorze letras, reunidas na fórmula da Tuḥfa «ابْغِ حَجَّكَ وَخَفْ عَقِيمَهُ», pronuncia-se claramente com sukun. Esta camada não o colore.',
};

const UR: Record<InfoKey, string> = {
  madd_6: 'حرفِ مد کے بعد اصلی سکون ہو جو وصل اور وقف دونوں میں باقی رہے، تو اسے چھ حرکات کھینچا جاتا ہے۔ یہ یا تو ایک کلمے میں ہوتا ہے جیسے ﴿ٱلضَّآلِّينَ﴾، یا سورتوں کے ابتدائی حروف میں سے ایسے حرف میں جس کا نام تین حروف کا ہو اور درمیانی حرف، حرفِ مد ہو، جیسے ﴿الٓمٓ﴾ میں «لٓ»۔ اگر ساکن کا ادغام ہو تو مثقّل ہے، ورنہ مخفّف۔ سورۂ مریم اور سورۂ شوریٰ کے شروع کا «عٓ» مستثنیٰ ہے: اس میں چار حرکات کا توسط بھی جائز ہے، اور طول مقدم ہے۔ آلِ عمران کے شروع میں ﴿الٓمٓ ٱللَّهُ﴾ کی میم میں وصل کے وقت چھ حرکات یا دو حرکات ہیں۔ ﴿ءَآلذَّكَرَيۡنِ﴾، ﴿ءَآللَّهُ﴾ اور ﴿ءَآلۡـَٰٔنَ﴾ بھی ابدال کی وجہ پر اسی میں سے ہیں، اور حفص کے ہاں ان میں بغیر مد کے تسہیل بھی ہے۔',
  madd_muttasil: 'حرفِ مد کے بعد اسی کلمے میں ہمزہ ہو تو مد واجب ہے، اور حفص کے ہاں شاطبیہ کے طریق سے چار یا پانچ حرکات کھینچا جاتا ہے۔ جب ایسے ہمزہ پر وقف ہو جو کلمے کے آخر میں ہے، جیسے ﴿ٱلسَّمَآءِ﴾، تو چھ حرکات بھی جائز ہیں۔',
  madd_munfasil: 'حرفِ مد ایک کلمے کے آخر میں اور ہمزہ اگلے کلمے کے شروع میں ہو، حفص شاطبیہ کے طریق سے اسے چار یا پانچ حرکات کھینچتے ہیں، اور قصر اس طریق سے نہیں۔ حکمی منفصل بھی اسی میں سے ہے، جیسے ﴿يَٰٓأَيُّهَا﴾، ﴿هَٰٓؤُلَآءِ﴾ اور ﴿يَٰٓـَٔادَمُ﴾، اور ہمزہ سے پہلے ہائے ضمیر کا صلہ، جیسے ﴿مَالَهُۥٓ أَخۡلَدَهُۥ﴾۔ پوری تلاوت میں اس کی مقدار برابر رکھی جاتی ہے۔',
  madd_246: 'حرفِ مد یا حرفِ لین کے بعد ایسا حرف ہو جسے وقف کی وجہ سے ساکن کیا گیا، تو دو، چار یا چھ حرکات جائز ہیں۔ یہ صرف وقف کی حالت میں ہوتا ہے، اسی لیے یہ رنگ عموماً آیات کے آخر میں ہوتا ہے۔',
  madd_2: 'الف جس سے پہلے زبر ہو، واوِ ساکن جس سے پہلے پیش ہو، اور یائے ساکن جس سے پہلے زیر ہو، جب ان کے بعد نہ ہمزہ ہو نہ سکون، تو دو حرکات کھینچے جاتے ہیں۔ یہ رنگ صرف چھوٹے حروفِ مد پر آتا ہے، جیسے ﴿ٱلرَّحۡمَٰنِ﴾ کا چھوٹا الف اور ﴿لَهُۥ﴾ کے صلے کا واو۔',
  ghunnah: 'تشدید والے نون یا میم کے ساتھ دو حرکات کی مقدار ناک سے آواز نکلتی ہے، اور ان میں سے ہر ایک کو حرفِ غنہ مشدد کہتے ہیں۔',
  ikhfa: 'نونِ ساکن یا تنوین پندرہ حروف میں سے کسی ایک سے پہلے آئے تو اظہار اور ادغام کے درمیان ادا ہوتا ہے، دو حرکات کے غنہ کے ساتھ۔',
  ikhfa_shafawi: 'میمِ ساکن کا باء کے پاس دو حرکات کے غنہ کے ساتھ اخفا ہوتا ہے، اور ہونٹوں کی کیفیت ماہر قاری سے سن کر سیکھی جاتی ہے۔',
  iqlab: 'نونِ ساکن یا تنوین باء سے پہلے آئے تو اسے اخفا والی میم سے بدل دیا جاتا ہے، دو حرکات کے غنہ کے ساتھ۔',
  idghaam_ghunnah: 'نونِ ساکن یا تنوین کے بعد دوسرے کلمے میں «ينمو» کا کوئی حرف ہو تو اس میں غنہ کے ساتھ ادغام ہوتا ہے۔ نون اور میم میں ادغام کامل ہے، واو اور یاء میں ناقص، جس میں غنہ باقی رہتا ہے۔ حفص کے ہاں شاطبیہ کے طریق سے ﴿يسٓ وَٱلۡقُرۡءَانِ﴾ اور ﴿نٓۚ وَٱلۡقَلَمِ﴾ میں نون کا اظہار ہے۔',
  idghaam_shafawi: 'میمِ ساکن کے بعد متحرک میم ہو تو پہلی کا دوسری میں غنہ کے ساتھ ادغام ہوتا ہے، اور دونوں ایک مشدد میم بن جاتی ہیں۔',
  idghaam_no_ghunnah: 'نونِ ساکن یا تنوین لام یا راء سے پہلے آئے تو اس میں بغیر غنہ کے کامل ادغام ہوتا ہے، سوائے ﴿مَنۡۜ رَاقࣲ﴾ کے، کہ اس میں حفص کے ہاں سکتہ ہے جو ادغام کو روکتا ہے۔',
  idghaam_mutajanisayn: 'دو حروف جن کا مخرج ایک اور صفت الگ ہو، اور پہلا ساکن ہو۔ حفص کے ہاں پہلے کا دوسرے میں ادغام چند مقررہ مقامات پر ہے: دال کا تاء میں ﴿قَد تَّبَيَّنَ﴾، تاء کا دال میں ﴿أُجِيبَت دَّعۡوَتُكُمَا﴾، تاء کا طاء میں ﴿قَالَت طَّآئِفَةࣱ﴾، ذال کا ظاء میں ﴿إِذ ظَّلَمُوٓاْ﴾، ثاء کا ذال میں ﴿يَلۡهَثۚ ذَّٰلِكَ﴾، باء کا میم میں ﴿ٱرۡكَب مَّعَنَا﴾، اور طاء کا تاء میں ﴿بَسَطتَ﴾ اور ﴿أَحَطتُ﴾، جس میں طاء کا اطباق باقی رہتا ہے، اس لیے یہ ادغامِ ناقص ہے۔',
  idghaam_mutaqaribayn: 'دو حروف جو مخرج یا صفت میں قریب ہوں، اور پہلا ساکن ہو۔ حفص کے ہاں ادغام صرف ان مقامات پر ہے: لام کا راء میں، جیسے ﴿قُل رَّبِّ﴾ اور ﴿بَل رَّفَعَهُ﴾، سوائے ﴿بَلۡۜ رَانَ﴾ کے، کہ اس میں سکتہ ہے، اور قاف کا کاف میں ﴿أَلَمۡ نَخۡلُقكُّم﴾۔ اس میں کامل ادغام مقدم ہے اور مصحف کا ضبط اسی پر ہے، اور قاف کا استعلا باقی رکھتے ہوئے ناقص ادغام میں اختلاف ہے۔',
  idghaam_mithlayn: 'ساکن حرف کے بعد وہی حرف متحرک آئے تو پہلے کا دوسرے میں ادغام ہوتا ہے اور دونوں ایک مشدد حرف بن جاتے ہیں، جیسے ﴿قُل لَّكُم﴾، ﴿ٱضۡرِب بِّعَصَاكَ﴾ اور ﴿عَصَواْ وَّكَانُواْ﴾۔ حرفِ مد کا اپنے جیسے حرف میں ادغام نہیں ہوتا، جیسے ﴿قَالُواْ وَهُمۡ﴾ اور ﴿فِي يَوۡمٍ﴾۔',
  qalqalah: '«قطب جد» کے حروف جب ساکن ہوں، خواہ سکون اصلی ہو یا وقف کی وجہ سے، تو واضح جنبش کے ساتھ ادا ہوتے ہیں تاکہ دب نہ جائیں، اور وقف میں یہ زیادہ واضح ہوتی ہے۔',
  hamzat_wasl: 'وہ ہمزہ جو اس سے ابتدا کرتے وقت پڑھا جاتا ہے اور ملا کر پڑھنے میں گر جاتا ہے۔ اس سے ابتدا کلمے کے مطابق پیش، زیر یا زبر سے ہوتی ہے۔',
  lam_shamsiyyah: '«ال» کا لام چودہ حروف میں سے کسی ایک سے پہلے لکھا جاتا ہے مگر پڑھا نہیں جاتا، اور اس کے بعد کا حرف مشدد ہوتا ہے۔ لفظِ جلالہ «ٱللَّه» کا پہلا لام بھی اسی میں سے ہے: لکھا ہوا ہے، پڑھا نہیں جاتا، اور بعد والے لام میں مدغم ہے۔',
  silent: 'وہ حرف جو مصحف کے رسم میں لکھا ہے مگر پڑھا نہیں جاتا، جیسے ﴿قَالُواْ﴾ میں واوِ جمع کے بعد کا الف، اور ﴿أُوْلَٰٓئِكَ﴾ اور ﴿ٱلصَّلَوٰةِ﴾ کا واو۔ البتہ جس حرف پر لمبوترا صفر ہو، جیسے ﴿أَنَا۠﴾ کا الف، وہ وصل میں نہیں پڑھا جاتا اور وقف میں پڑھا جاتا ہے۔',
  izhar_halqi: 'نونِ ساکن یا تنوین چھ حروفِ حلقی، ہمزہ، ہاء، عین، حاء، غین اور خاء، میں سے کسی ایک سے پہلے واضح پڑھا جاتا ہے، زائد غنہ کے بغیر۔ اس پر کوئی رنگ نہیں۔',
  izhar_shafawi: 'میمِ ساکن، میم اور باء کے علاوہ ہر حرف سے پہلے بغیر غنہ کے واضح پڑھی جاتی ہے، اور واو اور فاء سے پہلے اس کے اخفا سے بچنا چاہیے۔ اس پر کوئی رنگ نہیں۔',
  lam_qamariyya: '«ال» کا لام چودہ حروف میں سے کسی ایک سے پہلے، جو صاحبِ تحفہ کے اس قول میں جمع ہیں: «ابْغِ حَجَّكَ وَخَفْ عَقِيمَهُ»، ساکن اور واضح پڑھا جاتا ہے۔ اس پر کوئی رنگ نہیں۔',
};

export const TAJWEED_EXPLAIN: Record<Lang, Record<InfoKey, string>> = { ar: AR, en: EN, fr: FR, de: DE, pt: PT, ur: UR };
