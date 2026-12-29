/**
 * The academies on made-up data, for test builds before the server is up, and for the tests: the
 * same questions and answers as the server's App.php, kept in memory. The phone may enter as any of
 * the three; a request sent as a student is there for the sheikh to accept.
 */
import type { Amount, BookPart } from '../domain/bookPart';
import { PERMS, type Application, type ApplyForm, type CircleInfo, type Invite, type Links, type Panel, type Perm, type Removal, type StaffMember } from '../domain/academyManage';
import type { AcademyAlert, AlertKind } from '../domain/academy';
import type { Branch, Cup, LogLine, StaffExam } from '../domain/academyShine';
import type { CameState, Child, ChildPage, Holiday, PlanItem, Sitting } from '../domain/academyFollow';
import { CAME } from '../domain/academyFollow';
import type { Academy, AcademyLook, Ayah, Blocked, Circle, CircleStudent, Contest, Contestant, ContestDay, ContestResult, DayLog, Me, MyContest, OwnStudent, Prayers, StaffContest, StaffPlace, Student, StudentHome, Submission, Teacher, TeacherWird } from '../domain/academy';
import { ageOn, dayState, HAS_SUNNAH, JABR_MAX, mayEnter, PRAYER_IDS, winnersOf } from '../domain/academy';
import { dateKey } from '../domain/sessions';
import { addDaysToKey } from '../domain/wird';
import { AcademyError, type AcademyApi, type LoginStart } from './academyApi';

const ACADEMY: Academy = { id: 'alnoor', name: 'أكاديمية النور المبين', place: 'السادات', kind: 'academy', country: 'EG', registered: 250, links: { web: 'https://sabil-elmomneen.org', fb: 'https://facebook.com/alnoor', yt: 'https://youtube.com/@alnoor' }, rating: { stars: 47, raters: 18 } };
const OTHERS: readonly Academy[] = [
  { id: 'furqan', name: 'أكاديمية الفرقان', place: 'الرياض', kind: 'academy', country: 'SA', members: 120, rating: { stars: 43, raters: 31 }, look: { color: '#1E3A66', motion: 'waves', logo: '' }, links: { tg: 'https://t.me/furqan' } },
  { id: 'birr', name: 'جمعية البر', place: 'طنطا', kind: 'charity', country: 'EG', members: 34, rating: { stars: 0, raters: 0 }, look: { color: '#8A2F3B', motion: 'still', logo: '' }, links: {} },
];
const TEACHERS: readonly Teacher[] = [
  { id: 't1', name: 'الشيخ عبدالله', circle: 'حلقة الفجر', students: 'm' },
  { id: 't2', name: 'الشيخ أحمد', circle: 'حلقة العصر', students: 'm' },
  { id: 't3', name: 'المعلّمة فاطمة', circle: 'حلقة البنات', students: 'f' },
];
const CIRCLES: readonly CircleInfo[] = [
  { id: 'h1', name: 'حلقة الفجر', teacherId: 't1', teacher: 'الشيخ عبدالله', days: [6, 1, 3], time: '05:30', seats: 15, way: 'on', meet: 'https://meet.example.org/fajr', students: 'm', code: 'FAJR23', count: 0, branch: 'f1' },
  { id: 'h2', name: 'حلقة البنات', teacherId: 't3', teacher: 'المعلّمة فاطمة', days: [0, 2], time: '17:00', seats: 0, way: 'in', meet: '', students: 'f', code: 'BANAT2', count: 0 },
];

type Row = { -readonly [K in keyof OwnStudent]: OwnStudent[K] } & { phone: string; messagedAt: number; mine: boolean; opened: boolean; azkarDays: number; dhikr: number; lastOpen?: string };
type Entry = { contest: string; student: string; number: string; quran: number | null; prayers: number | null; jabr: number | null; result: ContestResult | null };

/** `tour`: for whoever only looks round it, with a student of his own already in. */
export function demoAcademyApi(clock: () => Date = () => new Date(), loginMs = 2500, tour = false): AcademyApi {
  const now = () => Math.floor(clock().getTime() / 1000);
  const today = () => dateKey(clock());
  let ids = 0;
  const id = (p: string) => `${p}${(ids += 1)}`;
  let loginAt = 0;
  const born = (age: number) => `${clock().getFullYear() - age}-01-01`;
  const student = (name: string, age: number, juz: number, state: Row['state'], more: Partial<Row> = {}): Row => ({
    id: id('s'), academyId: ACADEMY.id, academy: ACADEMY.name, teacherId: 't1', teacher: TEACHERS[0].name, name, birth: born(age), gender: 'm', grade: age > 11 ? 'm1' : 'p5', juz, mutun: ['الأربعون النووية'],
    sahabi: 'أبو بكر الصديق', guardian: 'وليّ أمره', circleId: state === 'accepted' ? 'h1' : '', phone: `2010000001${10 + ids}`, messagedAt: 0, stars: 0, state, reason: '', createdAt: now() - 3600, decidedAt: state === 'accepted' ? now() - 30 * 86400 : 0,
    mine: false, opened: true, azkarDays: 5, dhikr: 900, ...more,
  });
  const students: Row[] = [
    student('يوسف أحمد سالم', 14, 12, 'waiting', { sahabi: 'عمر بن الخطاب', contact: '201000000111', message: 'أحفظ اثني عشر جزءًا، وأريد أن أثبّتها ثم أتمّ الحفظ مع حلقة منتظمة.' }),
    student('حمزة خالد إبراهيم', 12, 3, 'accepted', { dhikr: 1900, azkarDays: 6 }),
    student('سلمان علي حسن', 10, 2, 'accepted', { dhikr: 1400, azkarDays: 7 }),
    student('مازن سعيد محمود', 13, 8, 'accepted', { opened: false, azkarDays: 2, dhikr: 300, lastOpen: addDaysToKey(today(), -9) }),
  ];
  /** Whom each one blocked, by who he is. */
  const blocks = new Map<string, Blocked[]>();
  const wirds: (TeacherWird & { student: string; plan?: boolean })[] = [];
  const came: { student: string; circle: string; day: string; state: CameState }[] = [[-2, 'here', 'here', 'away'], [-4, 'here', 'late', 'away'], [-7, 'here', 'here', 'here'], [-9, 'here', 'excused', 'late']].flatMap(([n, ...s]) =>
    students.slice(1).map((x, i) => ({ student: x.id, circle: 'h1', day: addDaysToKey(today(), n as number), state: s[i] as CameState })));
  let holidays: Holiday[] = [{ id: 'o1', name: 'إجازة نصف العام', from: addDaysToKey(today(), 20), to: addDaysToKey(today(), 27) }];
  const news: { id: string; circle: string; title: string; body: string; at: number; read: number }[] = [
    { id: 'n1', circle: '', title: 'مسابقة رمضان: موعد الاختبار', body: 'الاختبار بعد صلاة العصر في مقر الأكاديمية. راجعوا ما حفظتم، وأحضروا بطاقة المتسابق.', at: now() - 86400, read: 2 },
    { id: 'n2', circle: 'h1', title: 'حلقة الغد تبدأ متأخرة ربع ساعة', body: '', at: now() - 3 * 86400, read: 3 },
  ];
  const exams: StaffExam[] = [
    { id: 'e1', student: students[1].id, juz: 30, day: addDaysToKey(today(), -6), time: '17:00', committee: 'الشيخ عبدالله والشيخ أحمد', state: 'passed', grade: 'mutqin', note: 'بارك الله فيه.', number: 'MS-2026-1001', doneAt: now() - 6 * 86400 },
    { id: 'e2', student: students[2].id, juz: 29, day: addDaysToKey(today(), 3), time: '17:30', committee: 'الشيخ أحمد', state: 'set', grade: '', note: '', number: '', doneAt: 0 },
  ];
  let branches: Branch[] = [{ id: 'f1', name: 'فرع طنطا', city: 'طنطا' }];
  const log: LogLine[] = [
    { id: 'g1', who: 'مدير الأكاديمية', act: 'POST exams/*', what: 'حمزة خالد إبراهيم', how: 'mutqin', at: now() - 3600 },
    { id: 'g2', who: 'الشيخ عبدالله', act: 'PUT attendance', what: 'حلقة الفجر', how: '', at: now() - 5400 },
    { id: 'g3', who: 'مدير الأكاديمية', act: 'POST circles/*', what: 'حلقة العصر', how: 'gone', at: now() - 90000 },
  ];
  let cups: Cup[] = [{ id: 'k1', name: 'مسابقة الأكاديميات الأولى', prize: 'مصاحف وكتب لطلاب الأكاديميات الثلاث الأولى', from: addDaysToKey(today(), -5), to: addDaysToKey(today(), 25), done: false, entrants: 7, entered: false, board: [{ name: 'أكاديمية الفرقان', share: 81 }, { name: 'حلقة مسجد الفتح', share: 77 }, { name: 'أكاديمية الهدى', share: 64 }], place: 0, share: 0 }];
  const examsOf = (sid: string) => exams.filter((x) => x.student === sid).map(({ student: _s, ...x }) => x);
  const seen = new Set<string>();
  /** The pictures put on, by whose they are. */
  const photos = new Map<string, string>();
  const photoOf = (sid: string) => (photos.has(sid) ? `p${photos.get(sid)!.length}` : '');
  const countOf = (sid: string) => {
    const list = came.filter((x) => x.student === sid).sort((a, b) => a.day.localeCompare(b.day)).map(({ day, state }) => ({ day, state }));
    return { days: list, ...(Object.fromEntries(CAME.map((k) => [k, list.filter((x) => x.state === k).length])) as Record<CameState, number>) };
  };
  const awayRun = (sid: string, day: string) => {
    let n = 0;
    for (const x of came.filter((y) => y.student === sid && y.day <= day && y.state !== 'excused').sort((a, b) => b.day.localeCompare(a.day))) {
      if (x.state !== 'away') break;
      n += 1;
    }
    return n;
  };
  const newsFor = (s: Row) => news.filter((x) => !x.circle || x.circle === s.circleId).map(({ read: _r, ...x }) => ({ ...x, seen: seen.has(x.id) }));
  const children = (): Child[] =>
    signedIn ? students.filter((s) => s.guardianPhone === signedIn && !s.mine && s.state === 'accepted').map((s) => ({ id: s.id, name: s.name, gender: s.gender, academyId: s.academyId, academy: s.academy, look: academyNow.look, teacher: s.teacher })) : [];
  const subs: (Submission & { teacher: string })[] = [
    { id: id('b'), teacher: 't1', student: students[1].id, kind: 'tasmee', from: [67, 1], to: [67, 14], body: '', audio: true, secs: 96, state: 'new', grade: '', reply: '', notes: [], replyAudio: false, replySecs: 0, createdAt: now() - 5400, repliedAt: 0, seen: false },
    { id: id('b'), teacher: 't1', student: students[2].id, kind: 'question', from: [0, 0], to: [0, 0], body: 'هل أراجع جزء عمّ مع الحفظ الجديد كل يوم؟', audio: false, secs: 0, state: 'new', grade: '', reply: '', notes: [], replyAudio: false, replySecs: 0, createdAt: now() - 7200, repliedAt: 0, seen: false },
  ];
  const days = new Map<string, DayLog>();
  const contests: Contest[] = [
    { id: 'c1', name: 'مسابقة رمضان', from: [46, 1], to: [114, 6], start: addDaysToKey(today(), -18), test: addDaysToKey(today(), 9), days: 27, weights: [70, 15, 15], jabr: 15, per: 1000, winners: 3, done: false },
    { id: 'c2', name: 'مسابقة جزء عمّ', from: [78, 1], to: [114, 6], start: today(), test: addDaysToKey(today(), 40), days: 40, weights: [70, 15, 15], jabr: 15, per: 1000, winners: 3, done: false },
  ];
  const entries: Entry[] = students.slice(1).map((s, i) => ({ contest: 'c1', student: s.id, number: `RM-2027-${1000 + i}`, quran: i < 2 ? 660 - 80 * i : null, prayers: null, jabr: i === 0 ? 10 : null, result: null }));
  if (tour) students.push(student('أنس محمود فؤاد', 13, 5, 'accepted', { mine: true }));
  let signedIn: string | null = null;
  let academyNow: Academy = ACADEMY;
  /** «طلبات الحذف»: who is stopped, and what brings him back. */
  let removals: (Removal & { target: string })[] = [];
  const askRemoval = (kind: Removal['kind'], target: string, name: string, phone: string, own: boolean) => {
    removals = [...removals.filter((x) => x.target !== target), { id: id('r'), kind, target, name, phone, own, by: own ? '' : 'مدير الأكاديمية', at: now(), students: kind === 'staff' ? [] : [name], teaches: 0 }];
  };
  let people: StaffMember[] = [
    { id: 'a1', role: 'admin', name: 'مدير الأكاديمية', phone: '201000000001', students: '', active: true, perms: [], count: 0 },
    ...TEACHERS.map((t, i): StaffMember => ({ id: t.id, role: 'teacher', name: t.name, phone: `20100000001${i}`, students: t.students, active: true, perms: [], count: 0 })),
  ];
  let circles: CircleInfo[] = [...CIRCLES];
  const applications: Application[] = [
    { id: 'p1', kind: 'charity', name: 'جمعية نور القرآن', country: 'EG', city: 'طنطا', boss: 'محمود سالم', way: 'both', links: { fb: 'https://facebook.com/noor' }, color: '#17568D', phone: '201000000060', state: 'waiting', reason: '', createdAt: now() - 7200 },
  ];
  const teachersNow = (): Teacher[] => people.filter((x) => x.role === 'teacher' && x.active).map((x) => ({ id: x.id, name: x.name, circle: circles.find((y) => y.teacherId === x.id)?.name ?? '', students: x.students }));
  const circlesNow = () => circles.map((x) => ({ ...x, teacher: people.find((p) => p.id === x.teacherId)?.name ?? '', count: students.filter((s) => s.circleId === x.id && s.state === 'accepted').length }));
  const accepted = () => students.filter((s) => s.state === 'accepted').length;
  /** A circle brings its teacher; a teacher alone leaves the circle as it was. */
  const place = (s: Row, b: Record<string, unknown>) => {
    const c = circles.find((x) => x.id === b.circle);
    if (c) s.circleId = c.id;
    const t = people.find((x) => x.id === (b.teacher || c?.teacherId || s.teacherId));
    if (!t) return fail('bad_teacher');
    s.teacherId = t.id;
    s.teacher = t.name;
  };

  const emptyDay = (day: string): DayLog => ({ day, morning: 0, evening: 0, dhikr: 0, beads: 0, prayers: {} });
  const own = (r: Row): OwnStudent => {
    const { lastOpen: _l, mine: _m, opened: _o, azkarDays: _a, dhikr: _d, phone: _p, messagedAt: _w, ...s } = r;
    return { ...s, photo: photoOf(r.id), blocks: blocks.get(r.id) ?? [], circle: s.state === 'accepted' ? (circlesNow().find((x) => x.id === s.circleId) ?? null) : null, removing: removals.filter((x) => x.target === r.id).map((x) => ({ at: x.at, own: x.own }))[0] ?? null };
  };
  const me = (): Me => ({
    phone: signedIn ?? '',
    owner: false,
    terms: true,
    removing: removals.filter((x) => x.kind === 'account').map((x) => ({ at: x.at, name: x.name }))[0] ?? null,
    children: children(),
    students: students.filter((s) => s.mine).map(own),
    staff: [
      { id: 't1', role: 'teacher', name: TEACHERS[0].name, circle: TEACHERS[0].circle, academyId: ACADEMY.id, academy: ACADEMY.name, photo: photoOf('t1'), blocks: blocks.get('t1') ?? [] },
      { id: 'a1', role: 'admin', name: 'مدير الأكاديمية', circle: '', academyId: ACADEMY.id, academy: academyNow.name, look: academyNow.look, perms: PERMS, photo: photoOf('a1'), blocks: blocks.get('a1') ?? [] },
    ] satisfies StaffPlace[],
  });
  const find = (sid: unknown): Row => students.find((s) => s.id === sid) ?? fail('not_found');
  const fail = (word: string): never => {
    throw new AcademyError(word);
  };
  const under = (staff: string, state: Student['state']) => students.filter((s) => s.state === state && (staff === 'a1' || s.teacherId === staff));
  const wirdOut = ({ student: _s, plan: _p, ...w }: TeacherWird & { student: string; plan?: boolean }): TeacherWird => w;
  const subOut = ({ teacher: _t, ...b }: Submission & { teacher: string }): Submission => b;
  /** Out of a book, or of the Quran. */
  const amountIn = (b: Record<string, unknown>): Amount => (b.book ? { from: [0, 0], to: [0, 0], book: b.book as BookPart } : { from: (b.from as Ayah) ?? [0, 0], to: (b.to as Ayah) ?? [0, 0] });
  const contest = (cid: unknown): Contest => contests.find((x) => x.id === cid) ?? fail('not_found');
  const entryOf = (cid: string, sid: string) => entries.find((x) => x.contest === cid && x.student === sid) ?? null;
  const daysOf = (c: Contest, sid: string) => Array.from({ length: c.days }, (_, i) => days.get(`${sid}:${addDaysToKey(c.start, i)}`) ?? null);
  /** The same counting as the server's Rules::contestScore; a made-up student has his made-up days. */
  const counted = (c: Contest, s: Row) => {
    const list = daysOf(c, s.id).filter((d) => d && !d.prayers.excused) as DayLog[];
    const total = c.days - daysOf(c, s.id).filter((d) => d?.prayers.excused).length;
    const points = (d: DayLog) => PRAYER_IDS.reduce((n, p) => n + (d.prayers[p] ? (s.gender === 'f' || d.prayers[p]![0] === 'm' ? 2 : 1) + (d.prayers[p]!.endsWith('+') && HAS_SUNNAH[p] ? 1 : 0) : 0), 0);
    const said = s.mine ? list.reduce((n, d) => n + Number(d.morning === 2) + Number(d.evening === 2), 0) : s.azkarDays * 7;
    const prayed = s.mine ? list.reduce((n, d) => n + points(d), 0) : s.azkarDays * 48;
    const dhikr = s.mine ? list.reduce((n, d) => n + d.dhikr, 0) : s.dhikr;
    const beads = s.mine ? list.reduce((n, d) => n + d.beads, 0) : Math.round(s.dhikr / 3);
    const share = (weight: number, n: number, all: number) => Math.min(weight * 10, Math.round((weight * 10 * n) / Math.max(1, all)));
    return { azkar: share(c.weights[1], said, 2 * total), said, of: 2 * total, prayers: share(c.weights[2], prayed, 14 * total), dhikr, beads, suggest: Math.min(JABR_MAX, Math.round((c.jabr * (dhikr + beads)) / (c.per ?? 1000))) };
  };
  const rowOf = (c: Contest, e: Entry): Contestant => {
    const s = find(e.student);
    const x = counted(c, s);
    const prayers = e.prayers ?? x.prayers;
    return { id: s.id, name: s.name, age: ageOn(s.birth, today()), number: e.number, quran: e.quran, azkar: x.azkar, prayers, counted: x.prayers, dhikr: x.dhikr, beads: x.beads, suggest: x.suggest, jabr: e.jabr, gives: e.jabr ?? x.suggest, total: (e.quran ?? 0) + x.azkar + prayers + (e.jabr ?? x.suggest) };
  };
  const settle = (c: Contest) => {
    if (!c.done) return;
    const all = entries.filter((x) => x.contest === c.id);
    const first = winnersOf(all.map((e) => rowOf(c, e)), c.winners ?? 3, c.weights[0] > 0);
    for (const e of all) {
      const r = rowOf(c, e);
      const x = counted(c, find(e.student));
      e.result = { place: first.find((w) => w.row.id === r.id)?.place ?? 0, total: r.total, quran: r.quran, azkar: r.azkar, prayers: r.prayers, jabr: r.gives ?? 0, said: x.said, of: x.of, dhikr: x.dhikr + x.beads };
    }
  };
  /** The announcement that goes with a contest. */
  const tell = (x: unknown) => {
    const said = x as { title?: string; body?: string } | undefined;
    if (said?.title) news.unshift({ id: id('n'), circle: '', title: said.title, body: said.body ?? '', at: now(), read: 0 });
  };
  const mineOf = (c: Contest, sid: string): MyContest => ({ ...c, number: entryOf(c.id, sid)?.number ?? null, result: entryOf(c.id, sid)?.result ?? null, ...(c.group ? { entrants: entries.filter((e) => e.contest === c.id).length } : {}) });
  const staffOf = (c: Contest): StaffContest => ({ ...c, entrants: entries.filter((e) => e.contest === c.id).length });

  let alertsAt = 0;
  /** «الإشعارات» of the made-up academy, for whoever is in: a student of this phone's, or its teacher and manager. */
  const alerts = (): AcademyAlert[] => {
    const one = (kind: AlertKind, ref: string, at: number, more: Partial<AcademyAlert>): AcademyAlert => ({ id: `${kind}-${ref}`, kind, ref, at, student: '', staff: '', academy: academyNow.id, academyName: academyNow.name, who: '', title: '', body: '', place: 0, total: 0, n: 0, day: '', fresh: at > alertsAt, ...more });
    const of = (s: Row) => ({ student: s.id, who: s.name });
    const his = students.filter((s) => s.mine).flatMap((s) => [
      ...(s.state === 'accepted' ? [one('accepted', s.id, now() - 9 * 86400, of(s))] : []),
      ...(s.state === 'accepted' ? newsFor(s).map((x) => one('news', x.id, x.at, { ...of(s), title: x.title, body: x.body, ref: '' })) : []),
      ...wirds.filter((w) => w.student === s.id).map((w) => one('wird', w.id, now() - 3600, { ...of(s), n: 1, day: w.due })),
      ...subs.filter((b) => b.student === s.id && b.state === 'done').map((b) => one('reply', b.id, b.repliedAt, { ...of(s), title: b.kind })),
      ...entries.filter((e) => e.student === s.id && e.result).map((e) => one('result', e.contest, now() - 60, { ...of(s), title: contest(e.contest).name, place: e.result!.place, total: e.result!.total })),
    ]);
    const run = [
      ...removals.map((x) => one('removal', x.id, x.at, { staff: 'a1', who: x.name })),
      ...students.filter((s) => s.state === 'waiting').map((s) => one('request', s.id, now() - 1800, { staff: 'a1', who: s.name })),
      ...entries.map((e) => one('entry', `${e.contest}-${e.student}`, now() - 2 * 86400, { staff: 'a1', who: find(e.student).name, title: contest(e.contest).name, ref: e.contest })),
      ...subs.filter((b) => b.state === 'new').map((b) => one(b.kind === 'tasmee' ? 'tasmee' : 'question', b.id, b.createdAt, { staff: b.teacher, who: find(b.student).name })),
    ];
    return (his.length ? his : run).sort((a, b) => b.at - a.at);
  };
  const get = (path: string, q: Record<string, string>): unknown => {
    if (path === 'alerts') return { alerts: alerts() };
    if (path.startsWith('invites/')) {
      const c = circlesNow().find((x) => x.code === path.split('/')[1]);
      return c ? ({ academy: ACADEMY.id, circle: c, full: false } satisfies Invite) : fail('bad_code');
    }
    if (path.startsWith('contests/')) {
      const c = contest(path.split('/')[1]);
      if (q.staff) return { contest: staffOf(c), rows: entries.filter((e) => e.contest === c.id && (q.staff === 'a1' || find(e.student).teacherId === q.staff)).map((e) => rowOf(c, e)) };
      const x = counted(c, find(q.student));
      return { contest: mineOf(c, q.student), today: days.get(`${q.student}:${q.day}`) ?? emptyDay(q.day), dhikr: x.dhikr + x.beads, states: daysOf(c, q.student).map((d) => (d ? dayState(d) : 'none')) } satisfies ContestDay;
    }
    if (path.startsWith('plans/')) return { items: wirds.filter((w) => w.plan && w.student === path.split('/')[1]).map(wirdOut) };
    if (path.startsWith('children/')) {
      const s = find(path.split('/')[1]);
      const c = circlesNow().find((x) => x.id === s.circleId);
      return {
        came: countOf(s.id), wirds: wirds.filter((w) => w.student === s.id).map(wirdOut), azkarDays: s.azkarDays, openDays: s.opened ? 6 : 0,
        words: subs.filter((b) => b.student === s.id && b.kind === 'tasmee' && b.state === 'done').map((b) => ({ from: b.from, to: b.to, grade: b.grade, reply: b.reply, at: b.repliedAt })),
        circle: c ?? null, holidays, news: newsFor(s), exams: examsOf(s.id),
      } satisfies ChildPage;
    }
    switch (path) {
      case 'attendance': {
        const list = students.filter((s) => s.state === 'accepted' && (s.circleId ?? '') === q.circle && (q.staff === 'a1' || s.teacherId === q.staff));
        const marks = came.filter((x) => x.day === q.day && x.circle === q.circle);
        return { written: marks.length > 0, students: list.map((s): Sitting => ({ id: s.id, name: s.name, gender: s.gender, state: marks.find((x) => x.student === s.id)?.state ?? '', awayRun: awayRun(s.id, q.day), phone: s.guardianPhone || s.phone })) };
      }
      case 'news': {
        const list = news.filter((x) => q.staff === 'a1' || !x.circle || circles.find((c) => c.id === x.circle)?.teacherId === q.staff);
        return { news: list.map((x) => ({ ...x, reached: students.filter((s) => s.state === 'accepted' && (!x.circle || s.circleId === x.circle)).length, mine: q.staff === 'a1' || !!x.circle })) };
      }
      case 'exams':
        return { exams: exams.filter((x) => q.staff === 'a1' || find(x.student).teacherId === q.staff) };
      case 'report':
        return {
          month: q.month,
          students: under(q.staff, 'accepted').map((s, i) => {
            const { days: _d, ...c } = countOf(s.id);
            return { id: s.id, name: s.name, gender: s.gender, circleId: s.circleId ?? '', phone: s.guardianPhone || s.phone, came: c, done: [{ kind: 'new', from: [67, 1], to: [67, 30 - 9 * i] }, { kind: 'review', from: [78, 1], to: [80, 42] }], openDays: 20 - 4 * i, azkarDays: s.azkarDays * 3, juz: exams.filter((x) => x.student === s.id && x.state === 'passed').map((x) => x.juz) };
          }),
        };
      case 'watch':
        return {
          teachers: people.filter((x) => x.role === 'teacher').map((x, i) => {
            const mine = subs.filter((b) => b.teacher === x.id);
            const wait = mine.filter((b) => b.state === 'new');
            return { id: x.id, name: x.name, phone: x.phone, active: x.active, students: students.filter((s) => s.teacherId === x.id && s.state === 'accepted').length, waiting: wait.length, oldest: wait.length ? now() - 3 * 86400 : 0, answered: 14 - 5 * i, hours: 6 + 9 * i, cameDays: 9 - 4 * i, seenAt: i === 2 ? 0 : now() - i * 86400 };
          }),
        };
      case 'log':
        return { log };
      case 'removals':
        return { removals };
      case 'cups':
        return { owner: false, cups };
      case 'academies':
        return { academies: [{ ...academyNow, members: accepted() }, ...OTHERS], sms: false };
      case 'applications':
        return { mine: applications.filter((x) => x.phone === signedIn), waiting: [] };
      case 'manage':
        return {
          removals: removals.length,
          academy: academyNow, powers: PERMS, circles: circlesNow(), counts: { students: accepted(), waiting: students.filter((s) => s.state === 'waiting').length },
          holidays,
          branches,
          staff: people.map((x) => ({ ...x, removing: removals.some((r) => r.target === x.id), count: students.filter((s) => s.teacherId === x.id && s.state === 'accepted').length })),
          students: students.filter((s) => s.state === 'accepted' || s.state === 'waiting').map((s) => ({ ...own(s), phone: s.phone, messagedAt: s.messagedAt })),
        } satisfies Panel;
      case 'teachers':
        return { teachers: teachersNow() };
      case 'me':
        return me();
      case 'home': {
        const s = find(q.student);
        if (s.state !== 'accepted') return fail('waiting');
        const home: StudentHome = {
          wirds: wirds.filter((w) => w.student === s.id).map(wirdOut),
          day: days.get(`${s.id}:${q.day}`) ?? emptyDay(q.day),
          replies: subs.filter((b) => b.student === s.id && b.state === 'done' && !b.seen).length,
          contests: contests.map((c) => mineOf(c, s.id)).filter((c) => c.number || (!c.done && today() < c.test)),
          came: countOf(s.id),
          holidays,
          news: newsFor(s),
          exams: examsOf(s.id),
          honor: exams.filter((x) => x.state === 'passed' && find(x.student).gender === s.gender).map((x) => ({ name: find(x.student).name.split(' ').slice(0, 2).join(' '), juz: [x.juz] })),
        };
        return home;
      }
      case 'days': {
        const out: DayLog[] = [];
        for (let d = q.from; d <= q.to; d = addDaysToKey(d, 1)) if (days.has(`${q.student}:${d}`)) out.push(days.get(`${q.student}:${d}`)!);
        return { days: out };
      }
      case 'submissions': {
        const list = subs.filter((b) => b.student === q.student).map(subOut);
        subs.forEach((b, i) => {
          if (b.student === q.student && b.state === 'done') subs[i] = { ...b, seen: true };
        });
        return { submissions: list.reverse() };
      }
      case 'circle': {
        const circle: Circle = {
          requests: under(q.staff, 'waiting').map((s) => ({ ...own(s), phone: s.phone })),
          students: under(q.staff, 'accepted').map((s): CircleStudent => {
            const last = wirds.filter((w) => w.student === s.id).at(-1);
            const late = wirds.filter((w) => w.student === s.id && w.state === 'open' && w.due < today()).map((w) => w.due).sort()[0] ?? '';
            return { ...own(s), lastOpen: s.lastOpen ?? today(), awayRun: awayRun(s.id, today()), waitingSince: late, phone: s.guardianPhone || s.phone, openedToday: s.opened, azkarDays: s.azkarDays, lastDoneAt: 0, lastWird: last ? wirdOut(last) : null };
          }),
          inbox: subs.filter((b) => b.state === 'new' && (q.staff === 'a1' || b.teacher === q.staff)).map(subOut),
          holidays,
          teachers: teachersNow(),
          circles: circlesNow().filter((x) => q.staff === 'a1' || x.teacherId === q.staff),
        };
        return circle;
      }
      case 'contests':
        return { contests: [...contests].reverse().map(staffOf) };
      default:
        return fail('not_found');
    }
  };

  const send = (method: string, path: string, b: Record<string, unknown>): unknown => {
    const [at, sid] = path.split('/');
    if (path === 'login/start') {
      loginAt = clock().getTime();
      signedIn = String(b.phone).replace(/\D/g, '');
      return { id: 'l', secret: 's', code: '482916', to: '', secs: 600 } satisfies LoginStart;
    }
    if (path === 'login/poll') return clock().getTime() - loginAt < loginMs ? { state: 'waiting' } : { state: 'ok', token: 'demo', ...me() };
    if (path === 'logout' || path === 'me/terms') return { ok: true };
    if (path === 'reports' || at === 'blocks') {
      const as = String(b.as);
      const sub = subs.find((x) => x.id === b.id);
      const target = at === 'blocks' && method === 'DELETE' ? sid : b.kind === 'news' ? 'a1' : b.kind === 'reply' ? sub?.teacher : sub ? sub.student : String(b.id);
      const others = (blocks.get(as) ?? []).filter((x) => x.id !== target);
      if (method === 'DELETE') blocks.set(as, others);
      else if (target && (path === 'blocks' || b.block)) blocks.set(as, [...others, { id: target, name: students.find((s) => s.id === target)?.name ?? people.find((x) => x.id === target)?.name ?? '' }]);
      return path === 'reports' ? { id: id('q') } : { blocks: blocks.get(as) ?? [] };
    }
    if (path === 'me' && method === 'DELETE') {
      const his = students.filter((s) => s.mine && s.state === 'accepted');
      for (let i = students.length - 1; i >= 0; i--) if (students[i].mine && !his.length) students.splice(i, 1);
      for (const s of his) s.state = 'removing';
      if (his.length) askRemoval('account', his[0].id, his[0].name, his[0].phone, true);
      return { ok: true, waiting: his.length > 0 };
    }
    if (path === 'me/stay' || path.endsWith('/stay')) {
      for (const s of students) if (s.mine && s.state === 'removing') s.state = 'accepted';
      removals = removals.filter((x) => !x.own);
      return me();
    }
    if (at === 'removals') {
      const x = removals.find((y) => y.id === sid) ?? fail('decided');
      removals = removals.filter((y) => y !== x);
      if (b.answer === 'keep') {
        for (const s of students) if (s.id === x.target) s.state = 'accepted';
        people = people.map((y) => (y.id === x.target ? { ...y, active: true } : y));
      } else {
        for (let i = students.length - 1; i >= 0; i--) if (students[i].id === x.target) students.splice(i, 1);
        people = people.filter((y) => y.id !== x.target);
      }
      return { ok: true };
    }
    if (at === 'photos') {
      if (b.photo) photos.set(sid, String(b.photo));
      else photos.delete(sid);
      return me();
    }
    if (path === 'requests') {
      const circle = b.code ? (circles.find((x) => x.code === b.code) ?? fail('bad_code')) : null;
      const old = students.findIndex((s) => s.mine && s.name === b.name);
      if (old >= 0) students.splice(old, 1);
      students.push(student(String(b.name), 0, Number(b.juz), 'waiting', { ...(b as Partial<Row>), academy: ACADEMY.name, grade: '', mutun: [], sahabi: '', circleId: circle?.id ?? '', teacherId: circle?.teacherId ?? '', teacher: circle?.teacher ?? '', phone: signedIn ?? '', mine: true, createdAt: now(), azkarDays: 0, dhikr: 0 }));
      return me();
    }
    if (at === 'requests') {
      const s = find(sid);
      if (b.answer === 'accept') place(s, b);
      s.state = b.answer === 'accept' ? 'accepted' : 'declined';
      s.reason = String(b.reason ?? '');
      s.decidedAt = now();
      return { ok: true };
    }
    if (path === 'alerts') {
      alertsAt = now();
      return { ok: true };
    }
    if (path === 'applications') {
      const x = { ...(b as unknown as ApplyForm), id: id('p'), phone: signedIn ?? '', state: 'waiting' as const, reason: '', createdAt: now() };
      applications.unshift(x);
      return { id: x.id, mine: [x], waiting: [] };
    }
    if (at === 'exams') {
      const i = exams.findIndex((x) => x.id === sid);
      if (method === 'DELETE') exams.splice(i, 1);
      else if (sid) exams[i] = { ...exams[i], state: b.grade === 'repeat' ? 'again' : 'passed', grade: b.grade as StaffExam['grade'], note: String(b.note ?? ''), number: b.grade === 'repeat' ? '' : exams[i].number || `MS-2026-${1001 + exams.length}`, doneAt: now() };
      else for (const s of b.students as string[]) exams.push({ id: id('e'), student: s, juz: Number(b.juz), day: String(b.day), time: String(b.time), committee: String(b.committee), state: 'set', grade: '', note: '', number: '', doneAt: 0 });
      return { ok: true };
    }
    if (at === 'branches') {
      if (b.gone) {
        branches = branches.filter((x) => x.id !== sid);
        circles = circles.map((x) => (x.branch === sid ? { ...x, branch: '' } : x));
      } else if (sid) branches = branches.map((x) => (x.id === sid ? { ...x, name: String(b.name), city: String(b.city) } : x));
      else branches = [...branches, { id: id('f'), name: String(b.name), city: String(b.city) }];
      return { ok: true };
    }
    if (at === 'cups') {
      cups = cups.map((x) => (x.id === sid ? { ...x, entered: !b.out, entrants: x.entrants + (b.out ? -1 : 1) } : x));
      return { ok: true };
    }
    if (path === 'attendance') {
      for (const [sid2, state] of Object.entries(b.marks as Record<string, CameState>)) {
        const i = came.findIndex((x) => x.student === sid2 && x.circle === b.circle && x.day === b.day);
        const x = { student: sid2, circle: String(b.circle), day: String(b.day), state };
        if (i >= 0) came[i] = x;
        else came.push(x);
      }
      return { ok: true };
    }
    if (at === 'holidays') {
      if (method === 'DELETE') holidays = holidays.filter((x) => x.id !== sid);
      else holidays = [...holidays, { id: id('o'), name: String(b.name), from: String(b.from), to: String(b.to) }].sort((x, y) => x.from.localeCompare(y.from));
      return { ok: true };
    }
    if (at === 'news') {
      if (method === 'DELETE') news.splice(news.findIndex((x) => x.id === sid), 1);
      else news.unshift({ id: id('n'), circle: String(b.circle), title: String(b.title), body: String(b.body), at: now(), read: 0 });
      return { ok: true };
    }
    if (path === 'reads') {
      for (const x of news) seen.add(x.id);
      return { ok: true };
    }
    if (at === 'plans') {
      const who = sid ?? String(b.student);
      for (let i = wirds.length - 1; i >= 0; i--) if (wirds[i].plan && wirds[i].student === who && wirds[i].state === 'open') wirds.splice(i, 1);
      for (const x of (b.items as PlanItem[] | undefined) ?? []) wirds.push({ ...x, id: id('w'), student: who, state: 'open', doneAt: 0, plan: true });
      return { ok: true };
    }
    if (path === 'rating') {
      for (const s of students) if (s.mine) s.stars = Number(b.stars);
      return { ok: true };
    }
    if (path === 'academy') {
      const { color, motion, links, name, place: at2, registered } = b as unknown as AcademyLook & { links: Links; name: string; place: string; registered: number };
      academyNow = { ...academyNow, name, place: at2, links, registered, look: { color, motion, logo: '' } };
      return { ok: true };
    }
    if (at === 'staff') {
      if (!sid) {
        if (people.some((x) => x.phone === String(b.phone).replace(/\D/g, '') && x.role === b.role)) return fail('already');
        people = [...people, { id: id('t'), role: b.role as 'teacher', name: String(b.name), phone: String(b.phone).replace(/\D/g, ''), students: (b.students as '') ?? '', active: true, perms: b.role === 'super' ? (b.perms as Perm[]) : [], count: 0 }];
        return { id: people.at(-1)!.id };
      }
      if (b.moveTo) {
        circles = circles.map((x) => (x.teacherId === sid ? { ...x, teacherId: String(b.moveTo) } : x));
        for (const s of students) if (s.teacherId === sid) place(s, { teacher: b.moveTo });
      } else if (b.gone) {
        if (students.some((s) => s.teacherId === sid && (s.state === 'accepted' || s.state === 'waiting'))) return fail('has_students');
        const t = people.find((x) => x.id === sid)!;
        askRemoval('staff', t.id, t.name, t.phone, false);
        people = people.map((x) => (x.id === sid ? { ...x, active: false } : x));
      } else people = people.map((x) => (x.id === sid ? { ...x, ...(b as Partial<StaffMember>), id: x.id } : x));
      return { ok: true };
    }
    if (at === 'circles') {
      const { staff: _staff, teacher, gone, ...more } = b as unknown as CircleInfo & { staff: string; gone?: boolean };
      if (gone) {
        circles = circles.filter((x) => x.id !== sid);
        for (const s of students) if (s.circleId === sid) s.circleId = '';
      } else if (sid) circles = circles.map((x) => (x.id === sid ? { ...x, ...more, teacherId: teacher } : x));
      else circles = [...circles, { ...more, id: id('h'), teacherId: teacher, teacher: '', code: `NEW${20 + circles.length}Q`, count: 0 }];
      return { ok: true };
    }
    if (at === 'students') {
      if (!sid) {
        const s = student(String(b.name), 0, Number(b.juz), 'accepted', { birth: String(b.birth), gender: b.gender as 'm', guardian: String(b.guardian), grade: '', mutun: [], sahabi: '', phone: String(b.phone).replace(/\D/g, '') });
        place(s, b);
        students.push(s);
        return { ok: true };
      }
      const s = find(sid);
      if (path.endsWith('/guardian')) {
        s.guardianPhone = String(b.phone).replace(/\D/g, '');
        return { phone: s.guardianPhone };
      }
      if (method === 'DELETE') {
        if (s.state === 'accepted') {
          s.state = 'removing';
          askRemoval('student', s.id, s.name, s.phone, true);
        } else students.splice(students.indexOf(s), 1);
        return me();
      }
      if (method === 'PUT') {
        Object.assign(s, b);
        return me();
      }
      if (b.messaged) s.messagedAt = now();
      else if (b.gone) {
        s.state = 'removing';
        askRemoval('student', s.id, s.name, s.phone, false);
      }
      else place(s, b);
      return { ok: true };
    }
    if (path === 'wirds') {
      for (const s of b.students as string[])
        for (let w = 0; w < Number(b.weeks ?? 1); w++) wirds.push({ id: id('w'), student: s, kind: b.kind as TeacherWird['kind'], ...amountIn(b), due: addDaysToKey(String(b.due), 7 * w), state: 'open', doneAt: 0 });
      return { ok: true };
    }
    if (at === 'wirds') {
      const i = wirds.findIndex((w) => w.id === sid);
      if (i >= 0) wirds[i] = { ...wirds[i], state: 'done', doneAt: now() };
      return { ok: true };
    }
    if (path === 'days') {
      const key = `${b.student}:${b.day}`;
      const old = days.get(key) ?? emptyDay(String(b.day));
      const max = <T extends number>(a: T, x: unknown) => Math.max(a, Number(x ?? 0)) as T;
      const day: DayLog = { day: old.day, morning: max(old.morning, b.morning), evening: max(old.evening, b.evening), dhikr: max(old.dhikr, b.dhikr), beads: max(old.beads, b.beads), prayers: (b.prayers as Prayers | undefined) ?? old.prayers };
      days.set(key, day);
      return { day };
    }
    if (path === 'submissions') {
      const s = find(b.student);
      const sub = { id: id('b'), teacher: s.teacherId, student: s.id, kind: b.kind as Submission['kind'], ...amountIn(b), body: String(b.body ?? ''), audio: false, secs: 0, state: 'new' as const, grade: '' as const, reply: '', notes: [], replyAudio: false, replySecs: 0, createdAt: now(), repliedAt: 0, seen: false };
      subs.push(sub);
      return { id: sub.id };
    }
    if (at === 'submissions') {
      const i = subs.findIndex((x) => x.id === sid);
      if (i < 0) return fail('not_found');
      subs[i] = { ...subs[i], state: 'done', grade: (b.grade as Submission['grade']) ?? '', reply: String(b.reply ?? ''), notes: (b.notes as Submission['notes']) ?? [], repliedAt: now(), seen: false };
      return { ok: true };
    }
    if (path === 'contests') {
      const c = { id: String(b.id ?? id('c')), name: String(b.name), ...amountIn(b), start: String(b.start), test: String(b.test), weights: b.weights as Contest['weights'], jabr: Number(b.jabr), per: Number(b.per ?? 1000), winners: Number(b.winners ?? 3) };
      const at = contests.findIndex((x) => x.id === c.id);
      let n = 0;
      while (addDaysToKey(c.start, n) < c.test) n += 1;
      const old = contests[at];
      const next: Contest = { ...c, days: n, done: old?.done ?? false, ...(old?.group ? { group: old.group, branch: old.branch, ages: old.ages } : {}) };
      if (old) contests.forEach((x, i) => { if (i === at || (old.group && x.group === old.group)) contests[i] = i === at ? next : { ...x, name: next.name, start: next.start, test: next.test, days: n, weights: next.weights, jabr: next.jabr, per: next.per }; });
      else {
        contests.push(next);
        tell(b.news);
      }
      settle(next);
      return { id: c.id };
    }
    if (at === 'contests') {
      const c = contest(sid);
      const what = path.split('/')[2];
      if (what === 'results') {
        if (today() < c.test) return fail('early');
        if (!c.done) tell(b.news);
        for (const x of contests.filter((y) => y.id === c.id || (c.group && y.group === c.group))) {
          contests[contests.indexOf(x)] = { ...x, done: true };
          settle(contest(x.id));
        }
        return { ok: true };
      }
      if (what === 'branches') {
        const own = { branch: String(b.branch), ages: (b.ages as [number, number]) ?? [0, 0], winners: Number(b.winners ?? 3), ...amountIn(b) };
        const at = contests.findIndex((x) => x.id === b.id);
        if (at >= 0) {
          const { book: _b, ...rest } = contests[at];
          contests[at] = { ...rest, ...own };
          return { id: contests[at].id };
        }
        if (contests.some((x) => x.group && x.group === c.group && x.branch === own.branch) || b.first === own.branch) return fail('same_name');
        if (!c.group) contests[contests.indexOf(c)] = { ...c, group: c.id, branch: String(b.first) };
        const { book: _b, ...rest } = c;
        const fresh: Contest = { ...rest, ...own, id: id('c'), group: c.group || c.id };
        contests.push(fresh);
        return { id: fresh.id };
      }
      if (method === 'DELETE') {
        if (entries.some((x) => x.contest === c.id)) return fail('has_entrants');
        contests.splice(contests.indexOf(c), 1);
        const left = contests.filter((x) => x.group === c.group);
        for (const x of left) contests[contests.indexOf(x)] = left.length > 1 ? { ...x, group: left[0].id } : { ...x, group: '', branch: '' };
        return { ok: true };
      }
      const s = find(b.student);
      if (what === 'enter') {
        const old = entryOf(c.id, s.id);
        if (!old && !mayEnter(c, s.birth)) return fail('bad_age');
        if (!old && c.group && contests.some((x) => x.group === c.group && entryOf(x.id, s.id))) return fail('in_branch');
        if (!old && (c.done || today() >= c.test)) return fail('closed');
        const series = c.name.includes('رمضان') ? 'RM-2027' : `MS-${c.test.slice(0, 4)}`;
        const number = old?.number ?? `${series}-${1000 + entries.filter((e) => e.number.startsWith(series)).length}`;
        if (!old) entries.push({ contest: c.id, student: s.id, number, quran: null, prayers: null, jabr: null, result: null });
        return { number };
      }
      const e = entryOf(c.id, s.id) ?? fail('not_found');
      for (const k of ['quran', 'prayers', 'jabr'] as const) if (typeof b[k] === 'number') e[k] = b[k];
      settle(c);
      return { ok: true };
    }
    return fail('not_found');
  };

  const kept = new Map<string, string>();
  return {
    demo: true,
    logo: () => null,
    photo: (sid) => (photos.has(sid) ? { uri: photos.get(sid)! } : null),
    get: async <T>(path: string, query?: Record<string, string>) => get(path, query ?? {}) as T,
    send: async <T>(method: string, path: string, body?: unknown) => send(method, path, (body ?? {}) as Record<string, unknown>) as T,
    putAudio: async (path, file, secs) => {
      kept.set(path, file);
      const [, sid, what] = path.split('/');
      const i = subs.findIndex((x) => x.id === sid);
      if (i >= 0) subs[i] = what === 'audio' ? { ...subs[i], audio: true, secs: Math.round(secs) } : { ...subs[i], replyAudio: true, replySecs: Math.round(secs) };
    },
    audio: (path) => (kept.has(path) ? { uri: kept.get(path)! } : null),
    setToken: () => undefined,
  };
}
