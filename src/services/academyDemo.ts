/**
 * The academies on made-up data, for test builds before the server is up, and for the tests: the
 * same questions and answers as the server's App.php, kept in memory. The phone may enter as any of
 * the three; a request sent as a student is there for the sheikh to accept.
 */
import type { Academy, Ayah, Circle, CircleStudent, ContestLevel, DayLog, Me, OwnStudent, Prayers, ResultRow, Score, StaffPlace, Student, StudentHome, Submission, Teacher, TeacherWird } from '../domain/academy';
import { ageOn } from '../domain/academy';
import { dateKey } from '../domain/sessions';
import { addDaysToKey } from '../domain/wird';
import { AcademyError, type AcademyApi, type LoginStart } from './academyApi';

const ACADEMY: Academy = { id: 'alnoor', name: 'أكاديمية النور المبين', place: 'السادات، تحفيظ القرآن عن بُعد' };
const TEACHERS: readonly Teacher[] = [
  { id: 't1', name: 'الشيخ عبدالله', circle: 'حلقة الفجر', students: 'm' },
  { id: 't2', name: 'الشيخ أحمد', circle: 'حلقة العصر', students: 'm' },
  { id: 't3', name: 'المعلّمة فاطمة', circle: 'حلقة البنات', students: 'f' },
];

type Row = { -readonly [K in keyof OwnStudent]: OwnStudent[K] } & { mine: boolean; opened: boolean; azkarDays: number; hifz: number | null; extra: number | null; dhikr: number; number: string | null; level: ContestLevel | null };

export function demoAcademyApi(clock: () => Date = () => new Date(), loginMs = 2500): AcademyApi {
  const now = () => Math.floor(clock().getTime() / 1000);
  const today = () => dateKey(clock());
  let ids = 0;
  const id = (p: string) => `${p}${(ids += 1)}`;
  let loginAt = 0;
  const born = (age: number) => `${clock().getFullYear() - age}-01-01`;
  const student = (name: string, age: number, juz: number, state: Row['state'], more: Partial<Row> = {}): Row => ({
    id: id('s'), academyId: ACADEMY.id, academy: ACADEMY.name, teacherId: 't1', teacher: TEACHERS[0].name, name, birth: born(age), gender: 'm', grade: age > 11 ? 'm1' : 'p5', juz, mutun: ['الأربعون النووية'],
    sahabi: 'أبو بكر الصديق', guardian: 'وليّ أمره', state, reason: '', createdAt: now() - 3600, decidedAt: state === 'accepted' ? now() - 30 * 86400 : 0,
    mine: false, opened: true, azkarDays: 5, hifz: null, extra: null, dhikr: 900, number: null, level: null, ...more,
  });
  const students: Row[] = [
    student('يوسف أحمد سالم', 14, 12, 'waiting', { sahabi: 'عمر بن الخطاب' }),
    student('حمزة خالد إبراهيم', 12, 3, 'accepted', { hifz: 74, extra: 4, dhikr: 1900, azkarDays: 6 }),
    student('سلمان علي حسن', 10, 2, 'accepted', { hifz: 68, dhikr: 1400, azkarDays: 7 }),
    student('مازن سعيد محمود', 13, 8, 'accepted', { opened: false, azkarDays: 2, dhikr: 300 }),
  ];
  const wirds: (TeacherWird & { student: string })[] = [];
  const subs: (Submission & { teacher: string })[] = [
    { id: id('b'), teacher: 't1', student: students[1].id, kind: 'tasmee', from: [67, 1], to: [67, 14], body: '', audio: true, secs: 96, state: 'new', grade: '', reply: '', notes: [], replyAudio: false, replySecs: 0, createdAt: now() - 5400, repliedAt: 0, seen: false },
    { id: id('b'), teacher: 't1', student: students[2].id, kind: 'question', from: [0, 0], to: [0, 0], body: 'هل أراجع جزء عمّ مع الحفظ الجديد كل يوم؟', audio: false, secs: 0, state: 'new', grade: '', reply: '', notes: [], replyAudio: false, replySecs: 0, createdAt: now() - 7200, repliedAt: 0, seen: false },
  ];
  const days = new Map<string, DayLog>();
  let number = 1000;
  let signedIn: string | null = null;

  const emptyDay = (day: string): DayLog => ({ day, morning: 0, evening: 0, dhikr: 0, prayers: {} });
  const own = (r: Row): OwnStudent => {
    const { mine: _m, opened: _o, azkarDays: _a, hifz: _h, extra: _e, dhikr: _d, number: _n, level: _l, ...s } = r;
    return s;
  };
  const me = (): Me => ({
    phone: signedIn ?? '',
    students: students.filter((s) => s.mine).map(own),
    staff: [
      { id: 't1', role: 'teacher', name: TEACHERS[0].name, circle: TEACHERS[0].circle, academyId: ACADEMY.id, academy: ACADEMY.name },
      { id: 'a1', role: 'admin', name: 'مدير الأكاديمية', circle: '', academyId: ACADEMY.id, academy: ACADEMY.name },
    ] satisfies StaffPlace[],
  });
  const find = (sid: unknown): Row => students.find((s) => s.id === sid) ?? fail('not_found');
  const fail = (word: string): never => {
    throw new AcademyError(word);
  };
  const under = (staff: string, state: Student['state']) => students.filter((s) => s.state === state && (staff === 'a1' || s.teacherId === staff));
  const wirdOut = ({ student: _s, ...w }: TeacherWird & { student: string }): TeacherWird => w;
  const subOut = ({ teacher: _t, ...b }: Submission & { teacher: string }): Submission => b;
  const dhikrOf = (s: Row) => s.dhikr + [...days].filter(([k]) => k.startsWith(`${s.id}:`)).reduce((n, [, d]) => n + d.dhikr, 0);
  const scoreOf = (s: Row): Score => ({ hifz: s.hifz, azkar: Math.round((20 * s.azkarDays) / 7), azkarDays: s.azkarDays, azkarTotal: 7, extra: s.extra, dhikr: dhikrOf(s) });

  const get = (path: string, q: Record<string, string>): unknown => {
    switch (path) {
      case 'academies':
        return { academies: [ACADEMY], sms: false };
      case 'teachers':
        return { teachers: TEACHERS };
      case 'me':
        return me();
      case 'home': {
        const s = find(q.student);
        if (s.state !== 'accepted') return fail('waiting');
        const home: StudentHome = {
          wirds: wirds.filter((w) => w.student === s.id).map(wirdOut),
          day: days.get(`${s.id}:${q.day}`) ?? emptyDay(q.day),
          replies: subs.filter((b) => b.student === s.id && b.state === 'done' && !b.seen).length,
          contest: { open: true, day: addDaysToKey(today(), 48), number: s.number, level: s.level },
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
          requests: under(q.staff, 'waiting').map((s) => ({ ...own(s), phone: s.mine && signedIn ? signedIn : '201000000000' })),
          students: under(q.staff, 'accepted').map((s): CircleStudent => {
            const last = wirds.filter((w) => w.student === s.id).at(-1);
            return { ...own(s), openedToday: s.opened, azkarDays: s.azkarDays, lastDoneAt: 0, lastWird: last ? wirdOut(last) : null };
          }),
          inbox: subs.filter((b) => b.state === 'new' && (q.staff === 'a1' || b.teacher === q.staff)).map(subOut),
          teachers: TEACHERS,
        };
        return circle;
      }
      case 'score':
        return { score: scoreOf(find(q.student)), from: addDaysToKey(today(), -6), to: addDaysToKey(today(), 40) };
      case 'results': {
        const rows = under(q.staff, 'accepted').map((s): ResultRow => ({ id: s.id, name: s.name, age: ageOn(s.birth, today()), juz: s.juz, ...scoreOf(s), median: 1400, suggest: Math.round((10 * dhikrOf(s)) / (dhikrOf(s) + 1400)) }));
        return { results: rows, from: addDaysToKey(today(), -6), to: addDaysToKey(today(), 40) };
      }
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
    if (path === 'logout') return { ok: true };
    if (path === 'me' && method === 'DELETE') {
      for (let i = students.length - 1; i >= 0; i--) if (students[i].mine) students.splice(i, 1);
      return { ok: true };
    }
    if (path === 'requests') {
      const teacher = TEACHERS.find((x) => x.id === b.teacher) ?? fail('bad_teacher');
      const old = students.findIndex((s) => s.mine && s.name === b.name);
      if (old >= 0) students.splice(old, 1);
      students.push(student(String(b.name), 0, Number(b.juz), 'waiting', { ...(b as Partial<Row>), academy: ACADEMY.name, teacherId: teacher.id, teacher: teacher.name, mine: true, createdAt: now(), azkarDays: 0, dhikr: 0 }));
      return me();
    }
    if (at === 'requests') {
      const s = find(sid);
      s.state = b.answer === 'accept' ? 'accepted' : 'declined';
      s.reason = String(b.reason ?? '');
      s.decidedAt = now();
      if (b.teacher) {
        s.teacherId = String(b.teacher);
        s.teacher = TEACHERS.find((x) => x.id === b.teacher)?.name ?? s.teacher;
      }
      return { ok: true };
    }
    if (path === 'wirds') {
      for (const s of b.students as string[])
        for (let w = 0; w < Number(b.weeks ?? 1); w++) wirds.push({ id: id('w'), student: s, kind: b.kind as TeacherWird['kind'], from: b.from as Ayah, to: b.to as Ayah, due: addDaysToKey(String(b.due), 7 * w), state: 'open', doneAt: 0 });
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
      const day: DayLog = { day: old.day, morning: max(old.morning, b.morning), evening: max(old.evening, b.evening), dhikr: max(old.dhikr, b.dhikr), prayers: (b.prayers as Prayers | undefined) ?? old.prayers };
      days.set(key, day);
      return { day };
    }
    if (path === 'submissions') {
      const s = find(b.student);
      const sub = { id: id('b'), teacher: s.teacherId, student: s.id, kind: b.kind as Submission['kind'], from: (b.from as Ayah) ?? [0, 0], to: (b.to as Ayah) ?? [0, 0], body: String(b.body ?? ''), audio: false, secs: 0, state: 'new' as const, grade: '' as const, reply: '', notes: [], replyAudio: false, replySecs: 0, createdAt: now(), repliedAt: 0, seen: false };
      subs.push(sub);
      return { id: sub.id };
    }
    if (at === 'submissions') {
      const i = subs.findIndex((x) => x.id === sid);
      if (i < 0) return fail('not_found');
      subs[i] = { ...subs[i], state: 'done', grade: (b.grade as Submission['grade']) ?? '', reply: String(b.reply ?? ''), notes: (b.notes as Submission['notes']) ?? [], repliedAt: now(), seen: false };
      return { ok: true };
    }
    if (path === 'results') {
      const s = find(b.student);
      if (typeof b.hifz === 'number') s.hifz = b.hifz;
      if (typeof b.extra === 'number') s.extra = b.extra;
      return { ok: true };
    }
    if (path === 'contest') {
      const s = find(b.student);
      s.number ??= `RM-2026-${number++}`;
      s.level = b.level as ContestLevel;
      return { number: s.number, level: s.level };
    }
    return fail('not_found');
  };

  const kept = new Map<string, string>();
  return {
    demo: true,
    logo: () => null,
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
