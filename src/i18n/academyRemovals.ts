/**
 * «طلبات الحذف», the stopped account, the card's two numbers, who is in (the header's badge), and the bell's later
 * words (Mohamed, 27 Dec 2026). The other languages: academyRemovals.more.ts.
 */
const counted = (one: string, two: string, few: string, many: string) => (n: number, s: string) =>
  n === 1 ? one : n === 2 ? two : n % 100 >= 3 && n % 100 <= 10 ? `${s} ${few}` : `${s} ${many}`;

export const removalsAr = {
  title: 'طلبات الحذف',
  sub: 'لا يُحذف حساب إلا بموافقتك',
  countN: counted('طلب واحد', 'طلبان', 'طلبات', 'طلبًا'),
  none: 'لا طلبات حذف الآن.',
  lead: 'هذه الحسابات موقوفة الآن. وحين توافق على الطلب تُحذف بياناته نهائيًّا.',
  kinds: { student: 'من الطلاب', staff: 'من العاملين', account: 'الحساب كله' },
  own: 'طلبه صاحب الحساب',
  by: (who: string) => `الطلب من ${who}`,
  his: 'هذا حق صاحب الحساب، فلا يُرفض طلبه. وله أن يتراجع عنه، ولك أن تراسله.',
  approve: 'وافق على الحذف',
  sure: 'تُحذف كل بياناته الآن، ولا يمكن استرجاعها.',
  yes: 'نعم، احذف نهائيًّا',
  keep: 'أبقِ الحساب',
  toTeachers: 'افتح المحفّظين',
  pending: 'طلب حذف',
  // Asking.
  agree: 'قرأت التحذير، وأوافق على الحذف',
  send: 'أرسل طلب الحذف',
  leave: 'يتوقف حسابك في هذه الأكاديمية الآن، ويصل طلبك إلى مديرها. وحين يوافق يُحذف كل ما لك فيها: أورادك وتسجيلاتك ودرجاتك، ولا يمكن استرجاعه.',
  all: 'يتوقف حسابك الآن، ويصل طلبك إلى إدارة أكاديميتك. وحين توافق يُحذف كل ما سُجّل بهذا الرقم: الطلاب وأورادهم وتسجيلاتهم ودرجاتهم، ولا يمكن استرجاعه.',
  pupil: 'احذفه من الأكاديمية',
  pupilAsk: 'يتوقف حسابه في الأكاديمية الآن، وينتقل إلى «طلبات الحذف». وحين توافق هناك تُحذف أوراده وتسجيلاته ودرجاته كلها، ولا يمكن استرجاعها.',
  staffAsk: 'يتوقف حسابه الآن، وينتقل إلى «طلبات الحذف». وحين توافق هناك يُحذف من الأكاديمية، ولا يمكن استرجاعه.',
  settings: 'إعدادات الحساب',
  staffPending: 'حسابه موقوف، وطلب حذفه في «طلبات الحذف».',
  // The one who is stopped.
  stopped: 'حسابك موقوف',
  stoppedPill: 'موقوف',
  stoppedOwn: 'وصل طلب الحذف إلى إدارة الأكاديمية. وحين توافق عليه تُحذف بياناتك نهائيًّا. ولك أن تتراجع قبل ذلك.',
  stoppedBy: 'طلبت إدارة الأكاديمية حذف حسابك فيها. راسلها إن كان في ذلك خطأ.',
  since: (day: string) => `تاريخ الطلب: ${day}`,
  stay: 'تراجعت، أبقِ حسابي',
  check: 'تحقق الآن',
  // The academy's page.
  place: 'إعدادات الأكاديمية',
  registered: 'الطلاب المسجّلون',
  active: 'النشطون',
  registeredHint: 'اكتب عدد طلاب أكاديميتك كلهم، ويظهر على بطاقتها. أما النشطون فهم المسجّلون في التطبيق، ويُعدّون وحدهم.',
  logo: 'أزل الشعار',
  logoAsk: 'تُزال صورة الشعار من بطاقة الأكاديمية، ويظهر مكانها أول حرف من اسمها.',
  logoYes: 'نعم، أزله',
  logoGone: 'أُزيل الشعار. اضغط «احفظ» ليظهر ذلك للطلاب.',
  // The header's badge.
  who: { m: 'طالب', f: 'طالبة', teacher: 'محفّظ', super: 'مشرف', admin: 'مدير' },
  errors: { removing: 'هذا الحساب موقوف، وطلب حذفه عند الإدارة.', his_right: 'هذا طلب صاحب الحساب نفسه، فلا يُرفض.', decided: 'أُجيب عن هذا الطلب من قبل.', bad_registered: 'اكتب عدد الطلاب بالأرقام.' } as Readonly<Record<string, string>>,
  alerts: {
    removal: (who: string) => `طلب حذف: ${who}`,
    moved: (circle: string) => `حلقتك الآن: ${circle}`,
    sheikh: (name: string) => `محفّظك الآن: ${name}`,
    circle: (name: string) => `أُسندت إليك حلقة: ${name}`,
    time: (name: string) => `تغيّر موعد ${name}`,
    away: (who: string) => `سُجّل غياب: ${who}`,
    late: (who: string) => `سُجّل تأخر: ${who}`,
    heard: 'سُمِع وِردك في الحلقة',
    holiday: (name: string) => `إجازة: ${name}`,
    from: (day: string) => `تبدأ ${day}`,
    examOff: 'أُلغي اختبارك',
    examSet: (who: string) => `حُدّد اختبار: ${who}`,
    hisExam: (who: string) => `نتيجة اختبار: ${who}`,
    passed: 'اجتاز الاختبار',
    again: 'يحتاج إلى إعادة',
    hisResult: (who: string) => `نتيجة المسابقة: ${who}`,
    rated: 'وصل تقييم جديد لأكاديميتك',
    back: 'عاد حسابك إلى العمل',
  },
};
export type RemovalsText = typeof removalsAr;
