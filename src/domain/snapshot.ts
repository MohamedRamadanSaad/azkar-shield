/**
 * Everything a screen or widget needs to draw "right now": the active shield,
 * its lit icons and the prayer times, in the user's language. Pure, so the
 * widget task (which runs headless, without the app UI) and the app compute
 * exactly the same thing.
 */
import { userAzkar } from './azkarCounts';
import { boardIndices } from './essentials';
import { locationArea, locationLabel } from '../data/places';
import { ERA, fmt } from '../i18n/format';
import { toHijri } from './hijri';
import { strings, type Strings } from '../i18n/strings';
import { azkarAlert, type AzkarAlertLevel } from './azkarTime';
import { skyState, type SkyState } from './sky';
import { PRAYER_IDS, addDays, computeDayTimes, nextPrayer } from './prayerTimes';
import { summarize, type SessionSummary } from './progress';
import { widgetHadith, type WidgetHadith } from './talib';
import { activeSession, dateKey, sessionKey, type ActiveSession } from './sessions';
import { alertRows, type AlertRow } from './alertsCard';
import { azkarDay, type AzkarDay } from './azkarDay';
import { RIYADH } from './settings';
import { isRtl, type DayTimes, type IconKey, type Lang, type PrayerId, type ProgressState, type Settings, type SessionKind, type WidgetShow, type WidgetTheme } from './types';
import { autoPhase, widgetLook, type WidgetLook } from './widgetLook';
import { SURAS } from '../data/quranMeta';
import { isDayAt, shownWeather, weatherDim, weatherKind, type Weather, type WeatherKind } from './weather';
import { sunnahNow } from './sunnah';
import { describe, nextPortion, todayOf, wirdDay, type WirdSettings } from './wird';

export interface PrayerRow {
  readonly id: PrayerId;
  readonly name: string;
  readonly time: string;
  readonly isNext: boolean;
  /** When it is (epoch ms): the hour whose weather the home list shows beside it. */
  readonly atMs?: number;
}

export const SKY_REFRESH_MS = 30 * 60000;

/** The prayers each session's shading covers on the widget (Mohamed, 2 Dec). */
const MORNING_ROW = ['fajr', 'sunrise', 'dhuhr', 'asr'] as const;
const EVENING_ROW = ['maghrib', 'isha'] as const;

/**
 * The soft red on the widget (Mohamed, 2 Dec, 15:05): from Fajr until Maghrib, Fajr to Asr
 * while today's morning azkar are not all said; from Maghrib until the next Fajr, Maghrib
 * and Isha while that evening's are not. Unlike the "!" it does not wait for a reminder
 * time, and the morning stays red after Asr, when the shield has moved on to the evening.
 */
export function missedRow(now: Date, today: DayTimes, progress: ProgressState, azkar: ReturnType<typeof userAzkar>): readonly (PrayerId | 'sunrise')[] {
  const t = now.getTime();
  if (t >= today.fajr.getTime() && t < today.maghrib.getTime()) return summarize(progress, sessionKey('m', now), azkar).complete ? [] : MORNING_ROW;
  // After midnight, before Fajr, the evening is yesterday's.
  const day = t < today.fajr.getTime() ? addDays(now, -1) : now;
  return summarize(progress, sessionKey('e', day), azkar).complete ? [] : EVENING_ROW;
}

export interface Snapshot {
  readonly lang: Lang;
  readonly session: ActiveSession;
  readonly summary: SessionSummary;
  readonly cells: readonly { icon: IconKey; lit: boolean; essential: boolean }[];
  /**
   * `left`: the time left in hours and minutes («٦ س ١٥ د»), shown in place of the live countdown
   * when its seconds are switched off (Settings → الودجتات).
   */
  readonly next: { id: PrayerId; name: string; time: string; countdown: string; left: string; atMs: number };
  /** The day's morning and evening azkar for the prayer widgets: read, or when their reminder comes. */
  readonly azkarDay: AzkarDay;
  /** False until a place was chosen: the prayer widgets ask for one (still the default Riyadh, before the tour). */
  readonly locationSet: boolean;
  /** Header: weekday + Gregorian date, Hijri day + month. */
  /** The Gregorian date with its weekday; the Hijri day and month, and its year apart (drawn in the accent colour). */
  readonly dates: {
    gregorian: string;
    hijri: string;
    hijriYear: string;
    /** The widgets' date line (Mohamed, 20 Dec 23:14): «١١ رجب ١٤٤٨، الأحد ٢٠ ديسمبر». */
    line: string;
    /** The same, short, for small widgets: «١١ رجب، ٢٠ ديسمبر». */
    short: string;
    /** The Gregorian day and month alone («٢٠ ديسمبر»): the short date's second line where it takes two. */
    dayMonth: string;
  };
  readonly place: string;
  /** The region the place lies in (empty when unknown), shown after it in the medium widget. */
  readonly area: string;
  /** The drawings' flavour: light only for «الأساسي» light. */
  readonly theme: WidgetTheme;
  /** The widgets' colours (domain/widgetLook). */
  readonly look: WidgetLook;
  /** What the widgets show (Settings → الودجتات). */
  readonly show: WidgetShow;
  /** Widget text size (Settings → Widget), 1 = as designed. */
  readonly font: number;
  /** Prayers to shade in soft red: the pending session's (Fajr to Asr for the morning, Maghrib and Isha for the evening), while its "!" shows. */
  readonly missed: readonly (PrayerId | 'sunrise')[];
  readonly prayers: readonly PrayerRow[];
  readonly title: string;
  readonly cheer: string;
  /** "٣٢/٣٢" style count for compact places. */
  readonly count: string;
  readonly percentLabel: string;
  /** Sunrise of the listed day; not a prayer, never "next". */
  readonly sunrise: { name: string; time: string; atMs: number; showInWidget: boolean };
  /** Whether to flag the active session's azkar (see domain/azkarTime). */
  /**
   * The azkar alert; `endsAt` names the time that closes the window (sunrise
   * for the morning azkar, Maghrib for the evening), so it can flash with the
   * countdown while time runs out.
   */
  readonly azkarAlert: { level: AzkarAlertLevel; endsAtMs: number | null; endsLabel: string; endsAt: 'sunrise' | 'maghrib' | null };
  /** Next moment the widget picture changes on its own (next prayer, the azkar alert, or the sky moving on). */
  readonly refreshAtMs: number;
  /** When the snapshot was taken: the widget sizes the live countdown for the time then left. */
  readonly builtAtMs?: number;
  /** Where the temperature is read (the saved place), or absent when it is switched off in Settings. */
  readonly weatherSpot?: { readonly lat: number; readonly lon: number };
  /** The temperature in the medium widget (Mohamed, 17 Dec), added by withWeather. */
  readonly weather?: { readonly deg: string; readonly kind: WeatherKind; readonly a11y: string; readonly cond: string; /** Night: the moon. */ readonly night?: boolean; /** A sun that is not bright: no rays. */ readonly dim?: boolean };
  /**
   * The regular sunnah of the prayer whose adhan has gone (Mohamed, 21 Dec), as the reminder words it
   * («سنة الظهر: أربع قبلها وركعتان بعدها»), on one line or as its title over its words; absent for
   * Asr and between sunrise and Dhuhr (a widget with no room for it leaves it out).
   */
  readonly rawatib?: { readonly line: string; readonly title: string; readonly body: string };
  /** The weather drawn faintly behind the content (widget/weatherMark), added by withWeather when it is on. */
  readonly wxMark?: WeatherKind;
  /** The picture behind the content at night (the moon) and with a sun that is not bright. */
  readonly wxNight?: boolean;
  readonly wxDim?: boolean;
  /** Sun or moon on their arc, for the sky picture. */
  readonly sky: SkyState;
  /** The wird card of the khatma widget. */
  readonly wird: WirdCard;
  /** The day's hadith of «طالب العلم», whole (Mohamed, 29 Dec). */
  readonly hadith: WidgetHadith;
  /** What waits today and the coming alerts (domain/alertsCard). */
  readonly alerts: readonly AlertRow[];
}

export interface WirdCard {
  /** none: no plan; today: a portion to read; done: today's is read; finished: the khatma is complete. */
  readonly state: 'none' | 'today' | 'done' | 'finished';
  readonly title: string;
  readonly line: string;
  readonly sub: string;
  /** 0 … 1 */
  readonly progress: number;
  readonly percentLabel: string;
}

/** The wird widget's card, for the wird day `now` falls in. */
export function wirdCard(now: Date, w: WirdSettings, fajr: Date, lang: Lang): WirdCard {
  const t = strings(lang);
  const f = fmt(lang);
  if (!w.plan) return { state: 'none', title: t.wird.title, line: t.wird.widget.start, sub: '', progress: 0, percentLabel: '' };
  const plan = w.plan;
  const today = todayOf(plan, wirdDay(now, w.dayStart, fajr));
  const pct = f.percent(today.progress * 100);
  if (today.finished) return { state: 'finished', title: t.wird.done.title, line: t.wird.done.accept, sub: '', progress: 1, percentLabel: pct };
  const name = (sura: number) => (isRtl(lang) ? SURAS[sura - 1].name : SURAS[sura - 1].tname);
  const range = (from: number, to: number) => {
    const d = describe(plan.startAyah, { from, to });
    return { line: t.wird.range(t.wird.ref(name(d.first.sura), d.first.aya), t.wird.ref(name(d.last.sura), d.last.aya)), pages: t.wird.pagesRange(d.fromPage, d.toPage) };
  };
  if (today.done) {
    const next = nextPortion(plan, plan.read);
    return { state: 'done', title: t.wird.doneToday, line: next ? t.wird.widget.tomorrow(range(next.from, next.to).pages) : '', sub: t.wird.progress(pct), progress: today.progress, percentLabel: pct };
  }
  const r = range(today.portion.from, today.portion.to);
  return { state: 'today', title: t.wird.today, line: r.line, sub: r.pages, progress: today.progress, percentLabel: pct };
}

export function sessionTitle(kind: SessionKind, lang: Lang = 'ar'): string {
  return strings(lang).shieldTitle[kind];
}

/** Encouraging line that grows with progress. */
export function cheerFor(summary: SessionSummary, lang: Lang = 'ar'): string {
  const c: Strings['cheer'] = strings(lang).cheer;
  const left = summary.total - summary.doneCount;
  if (summary.complete) return c.done;
  if (summary.doneCount === 0) return c.start;
  if (summary.percent >= 75) return left === 1 ? c.last : c.near;
  if (summary.percent >= 40) return c.going;
  return c.begun;
}

/** «سنة الظهر: أربع قبلها وركعتان بعدها»: the reminder's title and words in one line (French puts a space before the colon; the words go on in lower case). */
function rawatibLine(lang: Lang, title: string, body: string): { line: string; title: string; body: string } {
  if (lang === 'ar') return { line: `${title}: ${body}`, title, body };
  return { line: `${title}${lang === 'fr' ? '\u00A0:' : ':'} ${body.charAt(0).toLowerCase()}${body.slice(1)}`, title, body };
}

export function buildSnapshot(now: Date, settings: Settings, progress: ProgressState): Snapshot {
  const lang = settings.language ?? 'ar';
  const f = fmt(lang);
  const t = strings(lang);
  const today = computeDayTimes(now, settings.location, settings.offsets, settings.method, settings.asr);
  const session = activeSession(now, today);
  const azkar = userAzkar(settings);
  const summary = summarize(progress, session.key, azkar);
  const upcoming = nextPrayer(now, settings.location, settings.offsets, settings.method, settings.asr);
  // The list always marks the next prayer. Once Isha has passed the next one
  // is tomorrow's Fajr, so the list moves on to tomorrow's times.
  const listTimes = upcoming.at.getDate() === now.getDate() ? today : computeDayTimes(upcoming.at, settings.location, settings.offsets, settings.method, settings.asr);
  // After midnight the evening shield still belongs to yesterday's evening.
  const sessionTimes =
    session.kind === 'e' && now.getTime() < today.fajr.getTime()
      ? computeDayTimes(addDays(now, -1), settings.location, settings.offsets, settings.method, settings.asr)
      : today;
  const alert = azkarAlert(now, session.kind, sessionTimes, settings, summary.complete);
  // The sky moves slowly; a redraw every half hour keeps the sun and moon in place (a cheap, non-waking update).
  const auto = autoPhase(now, today, computeDayTimes(addDays(now, 1), settings.location, settings.offsets, settings.method, settings.asr).fajr);
  const style = settings.widgetStyle ?? 'auto';
  const look = widgetLook(style, settings.widgetTheme, settings.widgetOpacity ?? 1, auto.id);
  const show = settings.widgetShow ?? { temp: settings.showWeather, seconds: true, azkar: true, date: true, next: true, mark: true };
  const sunnah = sunnahNow(now, today);
  const alerts = alertRows(now, settings, session.kind, summary.complete);
  const refreshAtMs = Math.min(
    // An alert that has come leaves the list.
    alerts.find((a) => a.atMs !== undefined)?.atMs ?? Infinity,
    upcoming.at.getTime(),
    // Fajr's sunnah leaves the widgets at sunrise.
    sunnah === 'fajr' ? today.sunrise.getTime() : Infinity,
    alert.changesAt?.getTime() ?? Infinity,
    now.getTime() + SKY_REFRESH_MS,
    // «تلقائي» changes colour at its own times.
    style === 'auto' ? auto.changesAt.getTime() : Infinity,
    // Without the seconds the time left is plain text: redrawn at each minute.
    show.seconds ? Infinity : Math.floor(now.getTime() / 60_000) * 60_000 + 60_000,
  );
  const hijriNum = f.num(toHijri(now).year);
  return {
    lang,
    session,
    summary,
    // The widget's medallions follow the user's reading order (the opening line has none).
    cells: boardIndices(settings.order, azkar).map((i) => ({ icon: azkar[i].icon, lit: summary.lit[i], essential: azkar[i].essential })),
    next: {
      id: upcoming.id,
      name: t.prayers[upcoming.id],
      time: f.clock(upcoming.at),
      countdown: f.countdown(now.getTime(), upcoming.at.getTime()),
      left: f.duration(Math.max(60_000, Math.floor((upcoming.at.getTime() - now.getTime()) / 60_000) * 60_000)),
      atMs: upcoming.at.getTime(),
    },
    azkarDay: azkarDay(now, settings, progress, azkar),
    locationSet: settings.onboarded || settings.location.latitude !== RIYADH.latitude || settings.location.longitude !== RIYADH.longitude,
    dates: {
      gregorian: f.gregorian(now),
      hijri: f.hijriShort(now),
      hijriYear: `${hijriNum} ${ERA[lang].hijri}`,
      line: `${f.hijriShort(now)} ${hijriNum}${isRtl(lang) ? '، ' : ', '}${f.gregorian(now)}`,
      short: `${f.hijriShort(now)}${isRtl(lang) ? '، ' : ', '}${f.dayMonth(now)}`,
      dayMonth: f.dayMonth(now),
    },
    place: locationLabel(settings.location, lang),
    area: locationArea(settings.location, lang),
    theme: look.theme,
    look,
    show,
    font: settings.widgetFont ?? 1,
    missed: settings.azkarAlertInWidget ? missedRow(now, today, progress, azkar) : [],
    prayers: PRAYER_IDS.map((id) => ({
      id,
      name: t.prayers[id],
      time: f.clock(listTimes[id]),
      isNext: id === upcoming.id,
      atMs: listTimes[id].getTime(),
    })),
    title: sessionTitle(session.kind, lang),
    cheer: cheerFor(summary, lang),
    count: `${f.num(summary.doneCount)}/${f.num(summary.total)}`,
    percentLabel: f.percent(summary.percent),
    sunrise: { name: t.prayers.sunrise, time: f.clock(listTimes.sunrise), atMs: listTimes.sunrise.getTime(), showInWidget: settings.sunrise.showInWidget },
    azkarAlert: {
      level: alert.level,
      endsAtMs: alert.endsAt?.getTime() ?? null,
      endsLabel: alert.endsAt ? t.azkar.untilEnd(session.kind) : '',
      endsAt: alert.endsAt ? (session.kind === 'm' ? 'sunrise' : 'maghrib') : null,
    },
    refreshAtMs,
    builtAtMs: now.getTime(),
    weatherSpot: settings.showWeather && (show.temp || show.mark) ? { lat: settings.location.latitude, lon: settings.location.longitude } : undefined,
    rawatib: sunnah ? rawatibLine(lang, t.sunnah.notifTitle[sunnah], t.sunnah.notifBody[sunnah]) : undefined,
    sky: skyState(now, settings.location, today),
    wird: wirdCard(now, settings.wird, today.fajr, lang),
    hadith: widgetHadith(settings.talib, dateKey(now)),
    alerts,
  };
}

/**
 * The snapshot with the kept temperature, when it is on, read at this place and not too old
 * (the same rule as the home card, domain/weather). Kept apart from buildSnapshot, which stays
 * free of storage: the widget's own refresh and the app both read the kept reading first.
 */
export function withWeather(snapshot: Snapshot, kept: Weather | null, nowMs: number): Snapshot {
  const spot = snapshot.weatherSpot;
  const w = spot ? shownWeather(kept, nowMs, spot.lat, spot.lon) : null;
  if (!w) return snapshot.weather || snapshot.wxMark ? { ...snapshot, weather: undefined, wxMark: undefined, wxNight: undefined, wxDim: undefined } : snapshot;
  const f = fmt(snapshot.lang);
  const t = strings(snapshot.lang);
  const maghrib = snapshot.prayers.find((p) => p.id === 'maghrib')?.atMs;
  const day = isDayAt(w, nowMs, snapshot.sunrise.atMs, maghrib);
  const kind = weatherKind(w.code, day, w.clouds);
  const dim = weatherDim(w.code, day, w.clouds);
  const deg = (n: number) => `${f.num(n)}°`;
  // The temperature (and the weather over the sun) only when it is on; the picture behind the content only when that is.
  const weather = snapshot.show?.temp !== false ? { deg: deg(w.temp), kind, cond: t.settings.weatherKinds[kind], a11y: t.settings.weatherA11y(deg(w.temp), t.settings.weatherKinds[kind], deg(w.max), deg(w.min)), night: !day, dim } : undefined;
  const mark = snapshot.show?.mark !== false;
  return { ...snapshot, weather, wxMark: mark ? kind : undefined, wxNight: mark ? !day : undefined, wxDim: mark ? dim : undefined };
}
