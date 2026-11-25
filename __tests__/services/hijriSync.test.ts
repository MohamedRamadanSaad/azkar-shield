import { fromHijri, getHijriMonthStarts, hijriMonthDays, setHijriMonthStarts, toHijri } from '../../src/domain/hijri';
import { eventsOn } from '../../src/domain/islamicEvents';
import { HIJRI_CHECKED_KEY, HIJRI_STARTS_KEY, firstDayOf, isCheckDue, loadHijriStarts, refreshHijri, syncHijri } from '../../src/services/hijriSync';

const memory = () => {
  const store: Record<string, string> = {};
  return {
    store,
    getItem: jest.fn(async (k: string) => store[k] ?? null),
    setItem: jest.fn(async (k: string, v: string) => {
      store[k] = v;
    }),
  };
};

/** A response shaped like AlAdhan's hToGCalendar for a month starting on `start` (D-M-Y parts). */
const calendar = (year: number, month: number, start: Date, days = 30) => ({
  code: 200,
  data: Array.from({ length: days }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return { gregorian: { date: `${dd}-${mm}-${d.getFullYear()}` }, hijri: { day: String(i + 1), month: { number: month }, year: String(year) } };
  }),
});
const ok = (body: unknown) => jest.fn(async () => ({ ok: true, json: async () => body }));

afterEach(() => setHijriMonthStarts({}));

describe('Hijri month starts confirmed by sighting', () => {
  // Umm al-Qura: Sha'ban 1448 has 30 days and 1 Ramadan = 8 Feb 2027. If the crescent is
  // seen on the 29th, Ramadan starts a day earlier, on 7 Feb.
  it('moves Ramadan a day earlier when the sighting says so, and everything follows', () => {
    expect(toHijri(new Date(2027, 1, 7))).toEqual({ year: 1448, month: 8, day: 30 });
    expect(toHijri(new Date(2027, 1, 8))).toEqual({ year: 1448, month: 9, day: 1 });
    setHijriMonthStarts({ '1448-09': '2027-02-07' });
    expect(toHijri(new Date(2027, 1, 6))).toEqual({ year: 1448, month: 8, day: 29 });
    expect(toHijri(new Date(2027, 1, 7))).toEqual({ year: 1448, month: 9, day: 1 });
    expect(toHijri(new Date(2027, 1, 20))).toEqual({ year: 1448, month: 9, day: 14 });
    expect(fromHijri({ year: 1448, month: 9, day: 1 }).getDate()).toBe(7);
    expect(hijriMonthDays(new Date(2027, 1, 15))[0].getDate()).toBe(7);
    // The occasion moves with it.
    expect(eventsOn(new Date(2027, 1, 7)).some((e) => e.id === 'ramadan')).toBe(true);
    expect(eventsOn(new Date(2027, 1, 8)).some((e) => e.id === 'ramadan')).toBe(false);
  });

  it('leaves days before the month untouched', () => {
    setHijriMonthStarts({ '1448-09': '2027-02-07' });
    expect(toHijri(new Date(2027, 1, 1))).toEqual({ year: 1448, month: 8, day: 24 });
    expect(toHijri(new Date(2026, 10, 23))).toEqual({ year: 1448, month: 6, day: 13 });
  });
});

describe('hijri sync', () => {
  it('checks every six hours near the turn of a month, otherwise weekly', () => {
    const nearEnd = new Date(2027, 1, 5, 20); // 28 Sha'ban
    const midMonth = new Date(2026, 10, 23, 20); // 13 Jumada II
    expect(isCheckDue(nearEnd, null)).toBe(true);
    expect(isCheckDue(nearEnd, nearEnd.getTime() - 5 * 3600000)).toBe(false);
    expect(isCheckDue(nearEnd, nearEnd.getTime() - 7 * 3600000)).toBe(true);
    expect(isCheckDue(midMonth, midMonth.getTime() - 3 * 24 * 3600000)).toBe(false);
    expect(isCheckDue(midMonth, midMonth.getTime() - 8 * 24 * 3600000)).toBe(true);
  });

  it('reads the first day from the API response', () => {
    expect(firstDayOf(calendar(1448, 9, new Date(2027, 1, 9)), 1448, 9)).toBe('2027-02-09');
    expect(firstDayOf(calendar(1448, 10, new Date(2027, 1, 9)), 1448, 9)).toBeNull();
    expect(firstDayOf({ code: 404 }, 1448, 9)).toBeNull();
  });

  it('asks for the coming month (HJCoSA) and stores a later start', async () => {
    const storage = memory();
    const fetchFn = ok(calendar(1448, 9, new Date(2027, 1, 7)));
    const changed = await syncHijri(new Date(2027, 1, 5, 20), fetchFn, storage);
    expect(fetchFn).toHaveBeenCalledWith('https://api.aladhan.com/v1/hToGCalendar/9/1448?calendarMethod=HJCoSA');
    expect(changed).toBe(true);
    expect(JSON.parse(storage.store[HIJRI_STARTS_KEY])).toEqual({ '1448-09': '2027-02-07' });
    expect(storage.store[HIJRI_CHECKED_KEY]).toBeDefined();
    expect(toHijri(new Date(2027, 1, 7)).day).toBe(1);
    // Same answer again: nothing changes.
    expect(await syncHijri(new Date(2027, 1, 6, 2), ok(calendar(1448, 9, new Date(2027, 1, 7))), storage)).toBe(false);
  });

  it('never renumbers days already lived (forward only)', async () => {
    const storage = memory();
    // On 9 Feb (computed 2 Ramadan) a source claiming the next month began yesterday is ignored.
    const changed = await syncHijri(new Date(2027, 1, 9, 10), ok(calendar(1448, 10, new Date(2027, 1, 8))), storage);
    expect(changed).toBe(false);
    expect(getHijriMonthStarts()).toEqual({});
  });

  it('keeps the computed calendar when offline or the answer is broken', async () => {
    const storage = memory();
    expect(await syncHijri(new Date(2027, 1, 6), jest.fn(async () => Promise.reject(new Error('offline'))), storage)).toBe(false);
    expect(await syncHijri(new Date(2027, 1, 6), jest.fn(async () => ({ ok: false, json: async () => ({}) })), storage)).toBe(false);
    expect(getHijriMonthStarts()).toEqual({});
  });

  it('loads stored starts (dropping bad entries) and only calls the source when due', async () => {
    const storage = memory();
    storage.store[HIJRI_STARTS_KEY] = JSON.stringify({ '1448-09': '2027-02-09', junk: 5, '1448-10': 'soon' });
    expect(await loadHijriStarts(storage)).toEqual({ '1448-09': '2027-02-09' });
    const now = new Date(2026, 10, 23, 20);
    storage.store[HIJRI_CHECKED_KEY] = String(now.getTime() - 3600000);
    const fetchFn = ok({});
    expect(await refreshHijri(now, fetchFn, storage)).toBe(false);
    expect(fetchFn).not.toHaveBeenCalled();
  });
});

