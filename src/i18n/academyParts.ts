/** «فروع المسابقة» and «الورد من كتاب» in the app's six languages (Mohamed, 29 Dec 2026). */
import type { PartUnit } from '../domain/bookPart';

/** Arabic's five ways of counting. */
const counted = (one: string, two: string, few: string, many: string, hundred: string) => (n: number, s: string): string =>
  n === 1 ? one : n === 2 ? two : `${s} ${n % 100 >= 3 && n % 100 <= 10 ? few : n % 100 >= 11 ? many : hundred}`;

export const partsAr = {
  /** How long a book is: «٦١ بيتًا». */
  size: { v: counted('بيت واحد', 'بيتان', 'أبيات', 'بيتًا', 'بيت'), p: counted('صفحة واحدة', 'صفحتان', 'صفحات', 'صفحة', 'صفحة'), c: counted('باب واحد', 'بابان', 'أبواب', 'بابًا', 'باب') } as Readonly<Record<PartUnit, (n: number, s: string) => string>>,
  winners: 'الفائزون',
  /** Where the amount is from. */
  quran: 'من القرآن',
  book: 'من كتاب',
  source: 'المقدار من',
  pick: 'اختر الكتاب',
  other: 'كتاب آخر',
  search: 'اسم الكتاب أو المؤلف',
  none: 'لا يوجد كتاب بهذا الاسم.',
  offline: 'تعذّر تحميل المكتبة. تأكد من الإنترنت ثم أعد المحاولة.',
  from: { v: 'من البيت', p: 'من الصفحة', c: 'من الباب' } as Readonly<Record<PartUnit, string>>,
  to: { v: 'إلى البيت', p: 'إلى الصفحة', c: 'إلى الباب' } as Readonly<Record<PartUnit, string>>,
  one: { v: 'البيت', p: 'الصفحة', c: 'الباب' } as Readonly<Record<PartUnit, string>>,
  text: (name: string, from: string, to: string) => `${name}، ${from} ${to}`,
  bad: (last: string) => `اكتب رقمين من ١ إلى ${last}، والأول قبل الثاني.`,
  verses: 'الأبيات',
  open: 'افتح الكتاب',
  coming: 'جارٍ تنزيل الكتاب',
  failed: 'تعذّر تنزيل الكتاب. أعد المحاولة.',
  title: 'ورد من كتاب',
  see: 'افتح الورد',
  recite: 'سجّل تسميعك للشيخ',
  /** Of a contest out of a book, in place of «تسميع القرآن». */
  learn: 'التسميع',
  branches: 'فروع المسابقة',
  count: (n: number, s: string) => (n === 2 ? 'فرعان' : n <= 10 ? `${s} فروع` : `${s} فرعًا`),
  pickOne: (n: number, s: string) => `${n === 2 ? 'فرعان' : n <= 10 ? `${s} فروع` : `${s} فرعًا`}، تختار منها فرعًا`,
  yours: 'اختر فرعك',
  enter: (branch: string) => `سجّلني في ${branch}`,
  mustPick: 'اختر فرعًا أولًا',
  all: 'في كل الفروع',
  ages: (from: number, a: string, to: number, b: string) => (from && to ? `من ${a} إلى ${b} سنة` : from ? `${a} سنة فأكثر` : to ? `حتى ${b} سنة` : 'كل الأعمار'),
  notYours: 'ليس لعمرك',
  add: 'أضف فرعًا',
  edit: 'عدّل',
  editTitle: 'تعديل الفرع',
  name: 'اسم الفرع',
  example: 'مثال: جزء عمّ',
  first: 'اسم الفرع الأول',
  firstHint: (amount: string) => `المسابقة الحالية تصير الفرع الأول: ${amount}`,
  ageFrom: 'العمر من',
  ageTo: 'العمر إلى',
  anyAge: 'بلا حد',
  ageHint: 'يُحسب العمر يوم التسميع.',
  remove: 'احذف الفرع',
  shared: 'الاسم والمواعيد والدرجات واحدة لكل الفروع. ولكل فرع مقداره وعمره وفائزوه.',
  together: 'تُعلن نتائج كل الفروع معًا.',
  errors: {
    in_branch: 'أنت مسجّل في فرع آخر من هذه المسابقة.', bad_age: 'عمرك خارج أعمار هذا الفرع.', same_name: 'يوجد فرع بهذا الاسم.', bad_ages: 'أصغر عمر أكبر من أكبر عمر.', has_entrants: 'في هذا الفرع طلاب، فلا يُحذف.',
    bad_branch: 'اكتب اسم الفرع.', bad_first: 'اكتب اسم الفرع الأول.', bad_book: 'اختر الكتاب والمقدار مرة أخرى.', too_many: 'وصلت المسابقة إلى عشرين فرعًا.',
  } as Readonly<Record<string, string>>,
};
export type PartsText = typeof partsAr;

export const partsEn: PartsText = {
  size: { v: (n, s) => `${s} ${n === 1 ? 'verse' : 'verses'}`, p: (n, s) => `${s} ${n === 1 ? 'page' : 'pages'}`, c: (n, s) => `${s} ${n === 1 ? 'chapter' : 'chapters'}` }, winners: 'The winners',
  quran: 'The Quran', book: 'A book', source: 'The portion is from', pick: 'Choose the book', other: 'Another book', search: 'Title or author', none: 'No book has this name.', offline: 'The library could not be loaded. Check your connection and try again.',
  from: { v: 'From verse', p: 'From page', c: 'From chapter' }, to: { v: 'To verse', p: 'To page', c: 'To chapter' }, one: { v: 'verse', p: 'page', c: 'chapter' },
  text: (name, from, to) => `${name}, ${from.toLowerCase()} ${to.toLowerCase()}`, bad: (last) => `Write two numbers from 1 to ${last}, the first before the second.`,
  verses: 'The verses', open: 'Open the book', coming: 'Downloading the book', failed: 'The book could not be downloaded. Try again.', title: 'A portion of a book', see: 'Open the portion', recite: 'Record it for your teacher', learn: 'Recitation',
  branches: 'Contest branches', count: (_n, s) => `${s} branches`, pickOne: (_n, s) => `${s} branches, you choose one`, yours: 'Choose your branch', enter: (b) => `Register me in ${b}`, mustPick: 'Choose a branch first', all: 'in all branches',
  ages: (from, a, to, b) => (from && to ? `Ages ${a} to ${b}` : from ? `${a} and older` : to ? `Up to ${b} years` : 'All ages'), notYours: 'Not for your age',
  add: 'Add a branch', edit: 'Edit', editTitle: 'Edit the branch', name: 'Branch name', example: 'Example: Juz Amma', first: 'Name of the first branch', firstHint: (x) => `The contest as it is becomes the first branch: ${x}`,
  ageFrom: 'From age', ageTo: 'To age', anyAge: 'No limit', ageHint: 'Age is counted on the day of the recitation.', remove: 'Delete the branch', shared: 'All branches share the name, the dates and the marks. Each has its own portion, ages and winners.', together: 'The results of all branches are announced together.',
  errors: { in_branch: 'You are registered in another branch of this contest.', bad_age: 'Your age is outside this branch.', same_name: 'There is a branch with this name.', bad_ages: 'The lowest age is above the highest.', has_entrants: 'There are students in this branch, so it cannot be deleted.', bad_branch: 'Write the branch name.', bad_first: 'Write the name of the first branch.', bad_book: 'Choose the book and the portion again.', too_many: 'The contest has reached twenty branches.' },
};

export const partsUr: PartsText = {
  size: { v: (_n, s) => `${s} اشعار`, p: (_n, s) => `${s} صفحات`, c: (_n, s) => `${s} ابواب` }, winners: 'فاتحین',
  quran: 'قرآن سے', book: 'کتاب سے', source: 'مقدار کہاں سے', pick: 'کتاب چنیں', other: 'دوسری کتاب', search: 'کتاب یا مصنف کا نام', none: 'اس نام کی کوئی کتاب نہیں۔', offline: 'لائبریری لوڈ نہ ہو سکی۔ انٹرنیٹ دیکھ کر دوبارہ کوشش کریں۔',
  from: { v: 'شعر سے', p: 'صفحہ سے', c: 'باب سے' }, to: { v: 'شعر تک', p: 'صفحہ تک', c: 'باب تک' }, one: { v: 'شعر', p: 'صفحہ', c: 'باب' },
  text: (name, from, to) => `${name}، ${from} ${to}`, bad: (last) => `1 سے ${last} تک دو نمبر لکھیں، پہلا دوسرے سے پہلے۔`,
  verses: 'اشعار', open: 'کتاب کھولیں', coming: 'کتاب ڈاؤن لوڈ ہو رہی ہے', failed: 'کتاب ڈاؤن لوڈ نہ ہو سکی۔ دوبارہ کوشش کریں۔', title: 'کتاب کا سبق', see: 'سبق کھولیں', recite: 'استاد کے لیے ریکارڈ کریں', learn: 'زبانی سنانا',
  branches: 'مقابلے کی شاخیں', count: (_n, s) => `${s} شاخیں`, pickOne: (_n, s) => `${s} شاخیں، ان میں سے ایک چنیں`, yours: 'اپنی شاخ چنیں', enter: (b) => `${b} میں میرا اندراج کریں`, mustPick: 'پہلے شاخ چنیں', all: 'تمام شاخوں میں',
  ages: (from, a, to, b) => (from && to ? `${a} سے ${b} سال` : from ? `${a} سال یا زیادہ` : to ? `${b} سال تک` : 'ہر عمر'), notYours: 'آپ کی عمر کے لیے نہیں',
  add: 'شاخ شامل کریں', edit: 'تبدیل کریں', editTitle: 'شاخ میں تبدیلی', name: 'شاخ کا نام', example: 'مثال: پارہ عم', first: 'پہلی شاخ کا نام', firstHint: (x) => `موجودہ مقابلہ پہلی شاخ بن جائے گا: ${x}`,
  ageFrom: 'کم از کم عمر', ageTo: 'زیادہ سے زیادہ عمر', anyAge: 'کوئی حد نہیں', ageHint: 'عمر سنانے کے دن کے حساب سے گنی جاتی ہے۔', remove: 'شاخ حذف کریں', shared: 'نام، تاریخیں اور نمبر سب شاخوں کے ایک ہیں۔ ہر شاخ کی مقدار، عمر اور فاتحین اپنے ہیں۔', together: 'تمام شاخوں کے نتائج ایک ساتھ اعلان ہوتے ہیں۔',
  errors: { in_branch: 'آپ اس مقابلے کی دوسری شاخ میں درج ہیں۔', bad_age: 'آپ کی عمر اس شاخ کے لیے نہیں۔', same_name: 'اس نام کی شاخ موجود ہے۔', bad_ages: 'کم از کم عمر زیادہ سے زیادہ عمر سے بڑی ہے۔', has_entrants: 'اس شاخ میں طلبہ ہیں، اسے حذف نہیں کیا جا سکتا۔', bad_branch: 'شاخ کا نام لکھیں۔', bad_first: 'پہلی شاخ کا نام لکھیں۔', bad_book: 'کتاب اور مقدار دوبارہ چنیں۔', too_many: 'مقابلے میں بیس شاخیں ہو چکی ہیں۔' },
};

export const partsFr: PartsText = {
  size: { v: (_n, s) => `${s} vers`, p: (n, s) => `${s} ${n > 1 ? 'pages' : 'page'}`, c: (n, s) => `${s} ${n > 1 ? 'chapitres' : 'chapitre'}` }, winners: 'Les gagnants',
  quran: 'Le Coran', book: 'Un livre', source: 'La portion vient de', pick: 'Choisir le livre', other: 'Autre livre', search: 'Titre ou auteur', none: 'Aucun livre ne porte ce nom.', offline: 'Impossible de charger la bibliothèque. Vérifie ta connexion et réessaie.',
  from: { v: 'Du vers', p: 'De la page', c: 'Du chapitre' }, to: { v: 'Au vers', p: 'À la page', c: 'Au chapitre' }, one: { v: 'vers', p: 'page', c: 'chapitre' },
  text: (name, from, to) => `${name}, ${from.toLowerCase()} ${to.toLowerCase()}`, bad: (last) => `Écris deux nombres de 1 à ${last}, le premier avant le second.`,
  verses: 'Les vers', open: 'Ouvrir le livre', coming: 'Téléchargement du livre', failed: 'Le livre n’a pas pu être téléchargé. Réessaie.', title: 'Portion d’un livre', see: 'Ouvrir la portion', recite: 'L’enregistrer pour l’enseignant', learn: 'Récitation',
  branches: 'Branches du concours', count: (_n, s) => `${s} branches`, pickOne: (_n, s) => `${s} branches, tu en choisis une`, yours: 'Choisis ta branche', enter: (b) => `M’inscrire : ${b}`, mustPick: 'Choisis d’abord une branche', all: 'dans toutes les branches',
  ages: (from, a, to, b) => (from && to ? `De ${a} à ${b} ans` : from ? `${a} ans et plus` : to ? `Jusqu’à ${b} ans` : 'Tous les âges'), notYours: 'Pas pour ton âge',
  add: 'Ajouter une branche', edit: 'Modifier', editTitle: 'Modifier la branche', name: 'Nom de la branche', example: 'Exemple : Juz Amma', first: 'Nom de la première branche', firstHint: (x) => `Le concours actuel devient la première branche : ${x}`,
  ageFrom: 'Âge minimum', ageTo: 'Âge maximum', anyAge: 'Sans limite', ageHint: 'L’âge est compté le jour de la récitation.', remove: 'Supprimer la branche', shared: 'Le nom, les dates et les notes sont communs à toutes les branches. Chacune a sa portion, ses âges et ses gagnants.', together: 'Les résultats de toutes les branches sont annoncés ensemble.',
  errors: { in_branch: 'Tu es déjà inscrit dans une autre branche de ce concours.', bad_age: 'Ton âge ne correspond pas à cette branche.', same_name: 'Une branche porte déjà ce nom.', bad_ages: 'L’âge minimum dépasse l’âge maximum.', has_entrants: 'Des élèves sont dans cette branche, elle ne peut pas être supprimée.', bad_branch: 'Écris le nom de la branche.', bad_first: 'Écris le nom de la première branche.', bad_book: 'Choisis de nouveau le livre et la portion.', too_many: 'Le concours a atteint vingt branches.' },
};

export const partsDe: PartsText = {
  size: { v: (n, s) => `${s} ${n === 1 ? 'Vers' : 'Verse'}`, p: (n, s) => `${s} ${n === 1 ? 'Seite' : 'Seiten'}`, c: (_n, s) => `${s} Kapitel` }, winners: 'Die Gewinner',
  quran: 'Koran', book: 'Ein Buch', source: 'Der Abschnitt ist aus', pick: 'Buch wählen', other: 'Anderes Buch', search: 'Titel oder Verfasser', none: 'Kein Buch hat diesen Namen.', offline: 'Die Bibliothek konnte nicht geladen werden. Prüfe die Verbindung und versuche es erneut.',
  from: { v: 'Von Vers', p: 'Von Seite', c: 'Von Kapitel' }, to: { v: 'Bis Vers', p: 'Bis Seite', c: 'Bis Kapitel' }, one: { v: 'Vers', p: 'Seite', c: 'Kapitel' },
  text: (name, from, to) => `${name}, ${from.charAt(0).toLowerCase()}${from.slice(1)} ${to.charAt(0).toLowerCase()}${to.slice(1)}`, bad: (last) => `Schreibe zwei Zahlen von 1 bis ${last}, die erste vor der zweiten.`,
  verses: 'Die Verse', open: 'Buch öffnen', coming: 'Buch wird geladen', failed: 'Das Buch konnte nicht geladen werden. Versuche es erneut.', title: 'Abschnitt aus einem Buch', see: 'Abschnitt öffnen', recite: 'Für den Lehrer aufnehmen', learn: 'Vortrag',
  branches: 'Zweige des Wettbewerbs', count: (_n, s) => `${s} Zweige`, pickOne: (_n, s) => `${s} Zweige, du wählst einen`, yours: 'Wähle deinen Zweig', enter: (b) => `Anmelden: ${b}`, mustPick: 'Wähle zuerst einen Zweig', all: 'in allen Zweigen',
  ages: (from, a, to, b) => (from && to ? `${a} bis ${b} Jahre` : from ? `Ab ${a} Jahren` : to ? `Bis ${b} Jahre` : 'Alle Altersstufen'), notYours: 'Nicht für dein Alter',
  add: 'Zweig hinzufügen', edit: 'Ändern', editTitle: 'Zweig ändern', name: 'Name des Zweigs', example: 'Beispiel: Dschuz Amma', first: 'Name des ersten Zweigs', firstHint: (x) => `Der jetzige Wettbewerb wird zum ersten Zweig: ${x}`,
  ageFrom: 'Alter ab', ageTo: 'Alter bis', anyAge: 'Ohne Grenze', ageHint: 'Das Alter zählt am Tag des Vortrags.', remove: 'Zweig löschen', shared: 'Name, Termine und Punkte gelten für alle Zweige. Jeder hat seinen eigenen Abschnitt, sein Alter und seine Gewinner.', together: 'Die Ergebnisse aller Zweige werden zusammen bekannt gegeben.',
  errors: { in_branch: 'Du bist in einem anderen Zweig dieses Wettbewerbs angemeldet.', bad_age: 'Dein Alter passt nicht zu diesem Zweig.', same_name: 'Es gibt schon einen Zweig mit diesem Namen.', bad_ages: 'Das Mindestalter liegt über dem Höchstalter.', has_entrants: 'In diesem Zweig sind Schüler, er kann nicht gelöscht werden.', bad_branch: 'Schreibe den Namen des Zweigs.', bad_first: 'Schreibe den Namen des ersten Zweigs.', bad_book: 'Wähle das Buch und den Abschnitt noch einmal.', too_many: 'Der Wettbewerb hat zwanzig Zweige erreicht.' },
};

export const partsPt: PartsText = {
  size: { v: (n, s) => `${s} ${n === 1 ? 'verso' : 'versos'}`, p: (n, s) => `${s} ${n === 1 ? 'página' : 'páginas'}`, c: (n, s) => `${s} ${n === 1 ? 'capítulo' : 'capítulos'}` }, winners: 'Os vencedores',
  quran: 'O Alcorão', book: 'Um livro', source: 'A porção é de', pick: 'Escolher o livro', other: 'Outro livro', search: 'Título ou autor', none: 'Nenhum livro tem este nome.', offline: 'Não foi possível carregar a biblioteca. Verifique a ligação e tente de novo.',
  from: { v: 'Do verso', p: 'Da página', c: 'Do capítulo' }, to: { v: 'Ao verso', p: 'À página', c: 'Ao capítulo' }, one: { v: 'verso', p: 'página', c: 'capítulo' },
  text: (name, from, to) => `${name}, ${from.toLowerCase()} ${to.toLowerCase()}`, bad: (last) => `Escreva dois números de 1 a ${last}, o primeiro antes do segundo.`,
  verses: 'Os versos', open: 'Abrir o livro', coming: 'A transferir o livro', failed: 'Não foi possível transferir o livro. Tente de novo.', title: 'Porção de um livro', see: 'Abrir a porção', recite: 'Gravar para o professor', learn: 'Recitação',
  branches: 'Ramos do concurso', count: (_n, s) => `${s} ramos`, pickOne: (_n, s) => `${s} ramos, escolhe um`, yours: 'Escolha o seu ramo', enter: (b) => `Inscrever-me em ${b}`, mustPick: 'Escolha primeiro um ramo', all: 'em todos os ramos',
  ages: (from, a, to, b) => (from && to ? `Dos ${a} aos ${b} anos` : from ? `A partir dos ${a} anos` : to ? `Até aos ${b} anos` : 'Todas as idades'), notYours: 'Não é para a sua idade',
  add: 'Adicionar um ramo', edit: 'Editar', editTitle: 'Editar o ramo', name: 'Nome do ramo', example: 'Exemplo: Juz Amma', first: 'Nome do primeiro ramo', firstHint: (x) => `O concurso atual passa a ser o primeiro ramo: ${x}`,
  ageFrom: 'Idade mínima', ageTo: 'Idade máxima', anyAge: 'Sem limite', ageHint: 'A idade conta no dia da recitação.', remove: 'Eliminar o ramo', shared: 'O nome, as datas e as notas são iguais em todos os ramos. Cada um tem a sua porção, idades e vencedores.', together: 'Os resultados de todos os ramos são anunciados juntos.',
  errors: { in_branch: 'Já está inscrito noutro ramo deste concurso.', bad_age: 'A sua idade está fora deste ramo.', same_name: 'Já existe um ramo com este nome.', bad_ages: 'A idade mínima é maior do que a máxima.', has_entrants: 'Há alunos neste ramo, por isso não pode ser eliminado.', bad_branch: 'Escreva o nome do ramo.', bad_first: 'Escreva o nome do primeiro ramo.', bad_book: 'Escolha de novo o livro e a porção.', too_many: 'O concurso chegou a vinte ramos.' },
};
