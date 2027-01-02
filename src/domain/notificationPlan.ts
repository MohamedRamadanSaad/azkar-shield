/**
 * Plans local notifications for the coming days. Pure: the notification service
 * only turns this plan into OS calls, so all timing rules are unit-tested here.
 *
 * iOS keeps at most 64 pending local notifications, so the plan is capped and the
 * app re-plans every time it opens (and whenever settings change).
 *
 * Texts are short on purpose: a heads-up banner over another app shows only
 * one line of title and one of body, so nothing may need truncating.
 */
import { clipSound } from './clips';
import { allPrograms, waitsToday, type TalibState } from './talib';
import { kindOf } from './talibSources';
import { adhanOf, muezzinOf } from './adhanSound';
import { locationLabel } from '../data/places';
import { fmt } from '../i18n/format';
import { strings } from '../i18n/strings';
import { PRAYER_IDS, addDays, computeDayTimes } from './prayerTimes';
import { azkarWindow, reminderAt } from './azkarTime';
import { iqamaAt } from './iqama';
import { dateKey } from './sessions';
import { CLASS_BEFORE_MIN, classDays } from './academyFollow';
import { sunnahKey, type SunnahKey } from './sunnah';
import { soundBase } from '../data/muezzins';
import type { PrayerId, SessionKind, Settings } from './types';
import { describe, todayOf, wirdDay } from './wird';
import { KAHF_AFTER_ASR } from './settings';

/** Longest title or body that still fits one line of a heads-up banner on a narrow phone. */
export const BANNER_LINE_MAX = 24;
export const MAX_SCHEDULED = 60;

/** sunrise-notify: the short takbir; sunrise-vibrate: a silent vibration. */
/** wird: the daily khatma reminder. pre: the alarm minutes before a prayer (played by the app itself). */
/** Minutes after the adhan for «طالب العلم» reminders. */
export const TALIB_AFTER_MIN = 40;
/** The question comes a little after that reminder, never with it. */
export const TALIB_QUIZ_AFTER_MIN = 70;
/**
 * Minutes after the adhan for the regular sunnah notification: past the adhan (about four minutes)
 * and its dua, as asked (Mohamed, 13 Dec: answering the muezzin comes first).
 */
export const RAWATIB_AFTER_MIN = 6;
/** How many of the coming adhans carry it in the plan (one day). */
export const RAWATIB_AHEAD = 5;
/** The coming iqamas in the plan, above the cap: two days, and the guard holds the rest of two months. */
export const IQAMA_AHEAD = 10;
/** The second and later programmes reminding at one prayer: this many ahead, above the cap too, so they take no place from the adhan. */
export const PROGRAMMES_AHEAD = 20;

export type PlannedKind = 'adhan' | 'notify' | 'azkar-m' | 'azkar-e' | 'sunrise-notify' | 'sunrise-vibrate' | 'wird' | 'pre' | 'kahf' | 'talib' | 'talib-quiz' | 'rawatib' | 'class' | 'iqama';

export interface PlannedNotification {
  /** Stable id: same moment and purpose → same id. */
  readonly id: string;
  readonly at: Date;
  readonly kind: PlannedKind;
  /** Set for prayer alerts (adhan / notify). */
  readonly prayer?: PrayerId;
  readonly title: string;
  readonly body: string;
  /** Azkar reminders: the end of that azkar time (sunrise / Maghrib). */
  readonly endsAt?: Date;
  /** «سؤال بعد الصلاة»: the three answers, one button each (the right one is in the settings). */
  readonly options?: readonly string[];
  /** «طالب العلم»: the programme it is about, which a tap opens. */
  readonly programme?: string;
  /** The second and later programmes at one prayer (PROGRAMMES_AHEAD). */
  readonly extra?: boolean;
  /** The app plays this adhan itself (byApp). */
  readonly byApp?: true;
  /** The regular sunnah notification: which line it carries (Dhuhr on a Friday is the Friday line). */
  readonly sunnah?: SunnahKey;
}

const MIN = 60_000;

/**
 * When the Friday Kahf reminder rings (Islamic review, 12 Dec): never during the khutbah (from 30
 * minutes before Dhuhr to an hour after, it waits until then), and always at least 45 minutes before
 * Maghrib, when Friday ends.
 */
export function kahfAt(day: Date, minute: number, times: Pick<Record<'asr' | 'dhuhr' | 'maghrib', Date>, 'asr' | 'dhuhr' | 'maghrib'>): Date {
  let at =
    minute === KAHF_AFTER_ASR
      ? new Date(times.asr.getTime() + 20 * MIN)
      : new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(minute / 60), minute % 60);
  const khutbah = [times.dhuhr.getTime() - 30 * MIN, times.dhuhr.getTime() + 60 * MIN];
  if (at.getTime() >= khutbah[0] && at.getTime() < khutbah[1]) at = new Date(khutbah[1]);
  const last = times.maghrib.getTime() - 45 * MIN;
  return at.getTime() > last ? new Date(last) : at;
}

export function planNotifications(now: Date, settings: Settings, days = 10, cap = MAX_SCHEDULED): PlannedNotification[] {
  const plan: PlannedNotification[] = [];
  const t = strings(settings.language ?? 'ar');
  const f = fmt(settings.language ?? 'ar');
  const place = locationLabel(settings.location, settings.language ?? 'ar');
  for (let i = 0; i < days; i++) {
    const day = addDays(now, i);
    const times = computeDayTimes(day, settings.location, settings.offsets, settings.method, settings.asr);
    const dk = dateKey(day);

    for (const id of PRAYER_IDS) {
      const pre = settings.preAlarms[id];
      if (pre.on) {
        plan.push({
          id: `${dk}:${id}:pre`,
          at: new Date(times[id].getTime() - pre.minutes * 60_000),
          kind: 'pre',
          prayer: id,
          title: t.notif.preTitle(t.prayers[id], f.num(pre.minutes)),
          body: t.notif.preBody(t.prayers[id], f.clock(times[id])),
        });
      }
      // His own choice for this prayer, whatever its adhan does.
      const iqama = iqamaAt(id, times[id], settings);
      if (iqama) plan.push({ id: `${dk}:${id}:iqama`, at: iqama, kind: 'iqama', prayer: id, title: t.notif.iqamaTitle(t.prayers[id]), body: t.notif.iqamaBody });
      const mode = settings.alerts[id];
      if (mode === 'silent') continue;
      plan.push({
        id: `${dk}:${id}`,
        at: times[id],
        kind: mode,
        prayer: id,
        title: t.notif.prayerTitle(t.prayers[id]),
        body: t.notif.prayerBody(place, f.clock(times[id])),
      });
      if (settings.rawatib) {
        const key = sunnahKey(id, times[id]);
        plan.push({ id: `${dk}:${id}:rawatib`, at: new Date(times[id].getTime() + RAWATIB_AFTER_MIN * MIN), kind: 'rawatib', prayer: id, sunnah: key, title: t.sunnah.notifTitle[key], body: t.sunnah.notifBody[key] });
      }
    }

    if (settings.sunrise.alert !== 'silent') {
      plan.push({
        id: `${dk}:sunrise`,
        at: times.sunrise,
        kind: settings.sunrise.alert === 'notify' ? 'sunrise-notify' : 'sunrise-vibrate',
        title: t.notif.sunriseTitle,
        body: t.notif.prayerBody(place, f.clock(times.sunrise)),
      });
    }

    for (const kind of ['m', 'e'] as const) {
      const r = settings.reminders[kind];
      if (!r.on) continue;
      plan.push({
        id: `${dk}:azkar-${kind}`,
        at: reminderAt(kind, times, r),
        endsAt: azkarWindow(kind, times).end,
        kind: kind === 'm' ? 'azkar-m' : 'azkar-e',
        title: kind === 'm' ? t.notif.morningTitle : t.notif.eveningTitle,
        body: kind === 'm' ? t.notif.morningBody : t.notif.eveningBody,
      });
    }

    // Friday: Surat al-Kahf (Mohamed, 12 Dec). A tap opens it in the mushaf.
    if (day.getDay() === 5 && settings.kahf?.on) {
      plan.push({ id: `${dk}:kahf`, at: kahfAt(day, settings.kahf.minute, times), kind: 'kahf', title: t.notif.kahfTitle, body: t.notif.kahfBody });
    }

    // The academy circle, half an hour before it, on its days and never on a holiday.
    if (settings.classes?.on) {
      for (const x of settings.classes.list) {
        if (!classDays(x.days, x.off, dk, 1).length) continue;
        const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Number(x.time.slice(0, 2)), Number(x.time.slice(3)));
        plan.push({ id: `${dk}:class:${x.id}`, at: new Date(start.getTime() - CLASS_BEFORE_MIN * MIN), kind: 'class', title: t.notif.classTitle, body: `${x.name}${t.common.comma}${f.clock(start)}` });
      }
    }

    // The khatma reminder, with the pages of that day's portion as the plan now stands
    // (re-planned whenever a portion is marked read, so a read day drops out).
    const w = settings.wird;
    if (w.plan && w.reminder.on) {
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(w.reminder.minute / 60), w.reminder.minute % 60);
      const today = todayOf(w.plan, wirdDay(at, w.dayStart, times.fajr));
      if (!today.done && !today.finished) {
        const info = describe(w.plan.startAyah, today.portion);
        plan.push({ id: `${dk}:wird`, at, kind: 'wird', title: t.wird.notif.title, body: t.wird.pagesRange(info.fromPage, info.toPage) });
      }
    }

    // «طالب العلم»: forty minutes after the chosen prayers' adhan (past the congregation; quiet, see
    // CHANNELS.talib), today's hadith opening said to be his ﷺ
    // (kept in settings when the day's hadith is set; later days say the hadith is waiting).
    // Every programme that is on, each with a reminder of its own that opens it (Mohamed, 26 Dec:
    // «المفروض كل برنامج على حدة»; one naming them all came before).
    // Today none for a programme whose lesson and reviews are done, nor any day for one with nothing
    // left to learn or review (Mohamed, 26 Dec: a reminder came with nothing behind it).
    const on = settings.talib ? allPrograms(settings.talib, settings.talibPrograms ?? []).filter((p) => p.on && p.items !== undefined) : [];
    const progs = on.filter((p) => waitsToday(p, dk));
    const own = (p: TalibState) => (p.id === 'main' ? '' : `:${p.id}`);
    for (const id of PRAYER_IDS) {
      progs
        .filter((p) => p.remind.includes(id))
        .forEach((p, n) => {
          const cue = p.cue && p.cue.day === dk ? p.cue.text : null;
          plan.push({
            id: `${dk}:talib:${id}${own(p)}`,
            at: new Date(times[id].getTime() + TALIB_AFTER_MIN * 60_000),
            kind: 'talib',
            title: p.title ? t.talib.notifTitleOf(p.title) : t.talib.notifTitle,
            body: cue ? t.talib.notifSaid(cue) : t.talib.popupTitle,
            programme: p.id,
            ...(n ? { extra: true } : {}),
          });
        });
    }
    for (const tb of on) {
      // The question (Mohamed, 16 Dec): once a day, after the last chosen prayer's reminder (after
      // the isha when none is chosen), with the day's learned hadith; it only exists for today.
      const q = tb.quiz && tb.quizCue && tb.quizCue.day === dk && kindOf(tb.quizCue.id) !== 'quran' ? tb.quizCue : null;
      if (q) {
        const order: readonly PrayerId[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
        const last = tb.remind.length ? tb.remind[tb.remind.length - 1] : 'isha';
        const next = order[order.indexOf(last) + 1];
        const from = times[last].getTime();
        // Seventy minutes after, but a quarter of an hour before the next adhan at the latest, and
        // not past ten at night (Islamic review, 16 Dec); skipped when that leaves too little time.
        const night = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 22, 0).getTime();
        const at = Math.min(from + TALIB_QUIZ_AFTER_MIN * MIN, next ? times[next].getTime() - 15 * MIN : Infinity, night);
        if (at >= from + (TALIB_AFTER_MIN + 5) * MIN)
          plan.push({ id: `${dk}:talibquiz${own(tb)}`, at: new Date(at), kind: 'talib-quiz', programme: tb.id, title: t.talib.quizTitle, body: `«${q.text}»`, options: q.options });
      }
    }
  }

  const ahead = plan.filter((p) => p.at.getTime() > now.getTime()).sort((a, b) => a.at.getTime() - b.at.getTime());
  // The regular sunnah only for the next RAWATIB_AHEAD adhans, on top of the cap, so the prayers'
  // own alerts keep all their days ahead (Android holds far more; iOS leaves these out, see reschedule).
  const rawatib = ahead.filter((p) => p.kind === 'rawatib').slice(0, RAWATIB_AHEAD);
  const iqama = ahead.filter((p) => p.kind === 'iqama').slice(0, cap === Infinity ? undefined : IQAMA_AHEAD);
  const extra = ahead.filter((p) => p.extra).slice(0, PROGRAMMES_AHEAD);
  const rest = ahead.filter((p) => p.kind !== 'rawatib' && p.kind !== 'iqama' && !p.extra).slice(0, cap);
  return [...rest, ...extra, ...rawatib, ...iqama].sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** One sound the app plays itself (modules/prayer-vibration AlarmSound): see AlarmItem there. */
export interface AlarmPlan {
  readonly id: string;
  readonly at: number;
  readonly kind: 'raw' | 'uri';
  readonly source: string;
  readonly seconds: number;
  readonly title: string;
  readonly body: string;
  /**
   * What the schedule's own notification at that moment is about (a pre-alarm has none). An adhan: the
   * app opens the adhan screen for this prayer while it plays.
   */
  readonly open?: 'adhan' | 'azkar';
  readonly prayer?: PrayerId;
  /** On a silent phone a strong vibration comes instead of the sound. */
  readonly quiet?: 'buzz';
  /** A clip whose file is gone from the phone: this sound of the app's plays in its place, so no alarm is mute. */
  readonly fallback?: string;
  /** As quiet as its notification would be: the notifications' volume, and silent with the phone. */
  readonly soft?: true;
  /** The word on the button that stops it, in the app's language. */
  readonly stop?: string;
}

/**
 * Android has one sound for all notifications: any that arrives cuts an adhan that is the sound of its own (Mohamed, 2 Jan
 * 2027). So the app plays every adhan itself, where the phone lets it begin on time.
 */
export function byApp(plan: readonly PlannedNotification[]): PlannedNotification[] {
  return plan.map((p) => (p.kind === 'adhan' ? { ...p, byApp: true } : p));
}

/** Whether this adhan is played by the app, its notification staying quiet. */
export function appPlays(p: Pick<PlannedNotification, 'kind' | 'prayer' | 'byApp'>, settings: Settings): boolean {
  return p.kind === 'adhan' && (p.byApp === true || customAdhan(settings, p.prayer));
}

/** An adhan no notification can play: a file of the user's, or cut short. */
export function customAdhan(settings: Settings, prayer: PrayerId | undefined): boolean {
  return adhanOf(settings, prayer).kind === 'file' || settings.adhanSeconds > 0;
}

/** The chosen clip of an azkar reminder, if there is one: the app plays it, and the notification stays quiet. */
export function reminderSound(p: Pick<PlannedNotification, 'kind'>, settings: Settings): Pick<AlarmPlan, 'kind' | 'source'> | null {
  return p.kind === 'azkar-m' ? clipSound(settings.reminders.m.sound, settings.clips) : p.kind === 'azkar-e' ? clipSound(settings.reminders.e.sound, settings.clips) : null;
}

/**
 * The sounds the app plays itself: every pre-prayer alarm, the adhan (appPlays), and an azkar reminder
 * with a chosen clip.
 */
export function alarmItems(plan: readonly PlannedNotification[], settings: Settings): AlarmPlan[] {
  const items: AlarmPlan[] = [];
  const stop = strings(settings.language ?? 'ar').adhanScreen.stop;
  const adhanSound = (prayer: PrayerId | undefined): Pick<AlarmPlan, 'kind' | 'source'> => {
    const a = adhanOf(settings, prayer);
    return a.kind === 'file' ? { kind: 'uri', source: a.file.uri } : { kind: 'raw', source: soundBase(a.muezzin, prayer, 'adhan') };
  };
  const orTakbir = (s: Pick<AlarmPlan, 'kind' | 'source'> | null, prayer?: PrayerId): Pick<AlarmPlan, 'kind' | 'source' | 'fallback'> => {
    const takbir = soundBase(muezzinOf(settings, prayer), undefined, 'short');
    return !s ? { kind: 'raw', source: takbir } : s.kind === 'uri' ? { ...s, fallback: takbir } : s;
  };
  for (const p of plan) {
    if (p.kind === 'pre' && p.prayer) {
      const pre = settings.preAlarms[p.prayer];
      const sound =
        pre.sound === 'adhan' ? adhanSound(p.prayer)
        : pre.sound === 'takbir' ? { kind: 'raw' as const, source: soundBase(muezzinOf(settings, p.prayer), undefined, 'short') }
        : pre.sound === 'suggested' ? orTakbir(clipSound(pre.suggested, settings.clips), p.prayer)
        : pre.pick ? { kind: 'uri' as const, source: pre.pick.uri }
        : { kind: 'raw' as const, source: soundBase(muezzinOf(settings, p.prayer), undefined, 'short') };
      items.push({ id: p.id, at: p.at.getTime(), ...sound, seconds: pre.sound === 'suggested' ? 0 : pre.seconds, title: p.title, body: p.body });
    } else if (p.kind === 'iqama') {
      items.push({ id: p.id, at: p.at.getTime(), kind: 'raw', source: '', seconds: 0, title: p.title, body: p.body, quiet: 'buzz' });
    } else if (appPlays(p, settings)) {
      items.push({ id: p.id, at: p.at.getTime(), ...adhanSound(p.prayer), seconds: settings.adhanSeconds, title: p.title, body: p.body, open: 'adhan', prayer: p.prayer, stop, ...(customAdhan(settings, p.prayer) ? {} : { soft: true as const }) });
    } else {
      const a = reminderSound(p, settings);
      if (a) items.push({ id: p.id, at: p.at.getTime(), ...orTakbir(a), seconds: 0, title: p.title, body: p.body, open: 'azkar' });
    }
  }
  return items;
}

/** A vibrating reminder: from `at` until `until` (epoch ms), unless the azkar are opened first. */
export interface Nudge {
  readonly at: number;
  readonly until: number;
}

/** The vibrating reminders: one per planned azkar reminder, until that azkar time ends. */
export function nudgesFor(plan: readonly PlannedNotification[], settings: Settings): Nudge[] {
  if (!settings.azkarNudge) return [];
  return plan
    .filter((p) => (p.kind === 'azkar-m' || p.kind === 'azkar-e') && p.endsAt && p.endsAt.getTime() > p.at.getTime())
    .map((p) => ({ at: p.at.getTime(), until: p.endsAt!.getTime() }));
}

/**
 * Every vibrating reminder that is under way or still to come at `now`. The plan only keeps
 * notifications ahead of now, so a reminder that has started (the morning one, between its time
 * and sunrise) dropped out whenever the app re-planned, and the phone stopped it (Mohamed, 15 Dec:
 * the morning one never kept going). Planning from yesterday keeps it while its azkar time lasts.
 */
export function nudgesAt(now: Date, settings: Settings, days = 10): Nudge[] {
  const t = now.getTime();
  // Under way: started before now, still inside its azkar time (from a plan begun a day earlier).
  const running = nudgesFor(planNotifications(addDays(now, -1), settings, 2), settings).filter((n) => n.at <= t && n.until > t);
  return [...running, ...nudgesFor(planNotifications(now, settings, days), settings)];
}

/**
 * The end of the session a list of azkar opened now belongs to: today's
 * sunrise for the morning; for the evening, today's Maghrib, or yesterday's
 * before Fajr (the evening session runs until Fajr). Opening the azkar silences
 * every vibrating reminder up to that moment.
 */
export function sessionEnd(kind: SessionKind, now: Date, settings: Settings): Date {
  const times = (d: Date) => computeDayTimes(d, settings.location, settings.offsets, settings.method, settings.asr);
  const today = times(now);
  if (kind === 'm') return today.sunrise;
  return now.getTime() < today.fajr.getTime() ? times(addDays(now, -1)).maghrib : today.maghrib;
}

/**
 * The session of a vibrating reminder under way, from its end (epoch ms): the morning when it ends at
 * today's sunrise, the evening when at the evening's end (Maghrib), else the nearer of the two (a
 * reminder from «أدوات التجربة» ends at any time). Used to open that session's azkar while the taps
 * run (Mohamed, 20 Dec).
 */
export function nudgeSession(until: number, now: Date, settings: Settings): SessionKind {
  const m = Math.abs(sessionEnd('m', now, settings).getTime() - until);
  const e = Math.abs(sessionEnd('e', now, settings).getTime() - until);
  return m <= e ? 'm' : 'e';
}

/**
 * «إظهار شاشة الأذان»: the adhans at which the adhan screen comes up by itself, when the setting is
 * on (none otherwise). Only the adhan itself, not a takbir or a silent prayer.
 */
export function adhanScreenItems(plan: readonly PlannedNotification[], settings: Settings, channel: string): { at: number; prayer: PrayerId; title: string; body: string; channel: string }[] {
  if (!settings.adhanScreen) return [];
  return plan.filter((p) => p.kind === 'adhan' && p.prayer).map((p) => ({ at: p.at.getTime(), prayer: p.prayer as PrayerId, title: p.title, body: p.body, channel }));
}
