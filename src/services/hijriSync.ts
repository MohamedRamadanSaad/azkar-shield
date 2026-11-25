/**
 * Keeps the Hijri calendar in step with announced moon sightings.
 *
 * Source: the AlAdhan calendar API with calendarMethod=HJCoSA (High Judiciary
 * Council of Saudi Arabia): Umm al-Qura, with Muharram, Ramadan, Shawwal and
 * Dhu al-Hijja adjusted after reported sightings. Supported for 1356–1500 AH.
 *
 * When: near a month's end (from the 27th to the 2nd) it checks at most every
 * six hours, otherwise once a week, whenever the app opens or a widget
 * refreshes. Offline, nothing changes and the computed calendar stays.
 *
 * Forward only: a confirmed start is stored only for a month that has not
 * begun yet, so days already lived are never renumbered.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getHijriMonthStarts, gregorianKey, monthKey, setHijriMonthStarts, toHijri, ummAlQura, type MonthStarts } from '../domain/hijri';

export const HIJRI_STARTS_KEY = 'hijri.monthStarts.v1';
export const HIJRI_CHECKED_KEY = 'hijri.lastCheck.v1';
const HOUR = 3600000;
const NEAR_EDGE_EVERY = 6 * HOUR;
const OTHERWISE_EVERY = 7 * 24 * HOUR;
const API = 'https://api.aladhan.com/v1/hToGCalendar';

type Storage = Pick<typeof AsyncStorage, 'getItem' | 'setItem'>;
type Fetch = (url: string) => Promise<{ ok: boolean; json: () => Promise<unknown> }>;

/** Reads the stored confirmed starts and registers them with the calendar. */
export async function loadHijriStarts(storage: Storage = AsyncStorage): Promise<MonthStarts> {
  try {
    const raw = await storage.getItem(HIJRI_STARTS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : {};
    const clean: Record<string, string> = {};
    if (parsed && typeof parsed === 'object') {
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        if (/^\d{4}-\d{2}$/.test(k) && typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) clean[k] = v;
      }
    }
    setHijriMonthStarts(clean);
    return clean;
  } catch {
    return getHijriMonthStarts();
  }
}

/** Near the turn of a month checks are frequent; otherwise weekly. */
export function isCheckDue(now: Date, lastCheckMs: number | null): boolean {
  if (lastCheckMs === null) return true;
  const { day } = ummAlQura(now);
  const every = day >= 27 || day <= 2 ? NEAR_EDGE_EVERY : OTHERWISE_EVERY;
  return now.getTime() - lastCheckMs >= every;
}

/** First Gregorian day of a Hijri month in an hToGCalendar response, as "YYYY-MM-DD". */
export function firstDayOf(body: unknown, year: number, month: number): string | null {
  const data = (body as { data?: unknown })?.data;
  if (!Array.isArray(data)) return null;
  for (const item of data) {
    const h = (item as { hijri?: { day?: unknown; month?: { number?: unknown }; year?: unknown } }).hijri;
    const g = (item as { gregorian?: { date?: unknown } }).gregorian;
    if (!h || !g || Number(h.day) !== 1 || Number(h.month?.number) !== month || Number(h.year) !== year) continue;
    const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(String(g.date));
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  }
  return null;
}

/**
 * Asks for the start of the coming Hijri month and stores it if it has not
 * begun. Returns true when the calendar changed.
 */
export async function syncHijri(now: Date, fetchFn: Fetch = fetch as unknown as Fetch, storage: Storage = AsyncStorage): Promise<boolean> {
  const today = gregorianKey(now);
  const current = toHijri(now);
  const next = current.month === 12 ? { year: current.year + 1, month: 1 } : { year: current.year, month: current.month + 1 };
  if (next.year < 1356 || next.year > 1500) return false;
  let start: string | null = null;
  try {
    const res = await fetchFn(`${API}/${next.month}/${next.year}?calendarMethod=HJCoSA`);
    if (!res.ok) return false;
    start = firstDayOf(await res.json(), next.year, next.month);
  } catch {
    return false;
  }
  await storage.setItem(HIJRI_CHECKED_KEY, String(now.getTime()));
  if (!start || start <= today) return false; // forward only: never renumber days already lived
  const key = monthKey(next.year, next.month);
  const known = getHijriMonthStarts();
  if (known[key] === start) return false;
  const merged = { ...known, [key]: start };
  setHijriMonthStarts(merged);
  await storage.setItem(HIJRI_STARTS_KEY, JSON.stringify(merged));
  return true;
}

/** Loads stored starts, then checks the source when a check is due. True if the calendar changed. */
export async function refreshHijri(now: Date, fetchFn?: Fetch, storage: Storage = AsyncStorage): Promise<boolean> {
  await loadHijriStarts(storage);
  const last = Number(await storage.getItem(HIJRI_CHECKED_KEY).catch(() => null));
  if (!isCheckDue(now, Number.isFinite(last) && last > 0 ? last : null)) return false;
  return syncHijri(now, fetchFn, storage);
}
