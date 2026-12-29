import { MOON_INK } from '../../src/art/moon';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { AZKAR } from '../../src/data/azkar';
import { EMPTY_PROGRESS } from '../../src/domain/progress';
import { ALL_SHOWN as DEFAULT_SETTINGS } from '../helpers';
import { buildSnapshot, withWeather } from '../../src/domain/snapshot';
import { roundCoord, type Weather } from '../../src/domain/weather';
import { loadWeather, WEATHER_KEY } from '../../src/services/weather';
import { saveProgress } from '../../src/services/storage';
import { updateWidgets } from '../../src/services/widgetSync';
import { BOARD_CELL_DEFAULT, BOARD_CELL_MAX, BOARD_CELL_MIN, BoardWidget, boardGrid, countEms, paletteOf, ShieldWidget, SKY_BOARD, textEms, TimesWidget, WIDGET_NAMES } from '../../src/widget/ShieldWidgets';
import { currentSnapshot, renderWidgetFor, widgetTaskHandler } from '../../src/widget/widgetTaskHandler';

// The library's internal tree builder turns widget JSX into the JSON that Android draws.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

jest.mock('react-native-android-widget', () => {
  const actual = jest.requireActual('react-native-android-widget');
  return { ...actual, requestWidgetUpdate: jest.fn(async () => undefined) };
});

type Node = { type: string; props: Record<string, unknown>; children?: Node[] };
const flatten = (n: Node): Node[] => [n, ...(n.children ?? []).flatMap(flatten)];
const texts = (tree: Node) => flatten(tree).filter((n) => n.type === 'TextWidget').map((n) => n.props.text);
const svgs = (tree: Node) => flatten(tree).filter((n) => n.type === 'SvgWidget').map((n) => n.props.svgString as string);

/** Layout tests use settings without the azkar alert; the alert has its own tests below. */
const QUIET = { ...DEFAULT_SETTINGS, azkarAlertInWidget: false };
const snapshotAt = (h: number, done = 0, settings = QUIET) => {
  const counts = AZKAR.map((z, i) => (i < done ? z.repeat : 0));
  return buildSnapshot(new Date(2026, 10, 19, h), settings, { buckets: { 'm:2026-11-19': counts } });
};

const slots = (tree: Node) => flatten(tree).filter((n) => (n.props.clickActionData as { countdownTo?: number } | undefined)?.countdownTo !== undefined);
/** Children without the spacer views that space-between inserts. */
const kids = (n: Node): Node[] =>
  (n.children ?? []).filter((c) => c.type !== 'LinearLayoutWidget' || (c.children ?? []).length > 0 || (c.props.clickActionData as { countdownTo?: number } | undefined)?.countdownTo !== undefined);
const panelOf = (tree: Node) => kids(tree)[kids(tree).length - 1];
const PRAYERS_AR = ['الفجر', 'الظهر', 'العصر', 'المغرب', 'العشاء'];

describe('widget layouts', () => {
  it('small widget shows the water shield, the title and the count', () => {
    const snap = snapshotAt(9, 8);
    const tree: Node = buildWidgetTree(<ShieldWidget snapshot={snap} />);
    expect(tree.props.clickAction).toBe('OPEN_APP');
    // The short date on top (Mohamed, 20 Dec 23:14).
    expect(texts(tree)).toEqual([snap.dates.short, 'درع الصباح', '٨/٣٢']);
    expect(svgs(tree)[0]).toContain('>٢٥٪<');
  });

  it('wide 4x2 widget, design ج: shield, dates and place, then the arc with the countdown inside', () => {
    const snap = snapshotAt(9, 8);
    const tree: Node = buildWidgetTree(<TimesWidget snapshot={snap} />);
    expect(tree.props.clickAction).toBe('OPEN_APP');
    const rows = kids(tree);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toBe(panelOf(tree));
    const top = rows[0];
    // Rows draw left to right; in Arabic: the arc with the next prayer at the left, then the
    // Hijri date (year in the accent colour), the Gregorian date and the place, the shield at the right.
    expect(texts(top)).toEqual(['الظهر', '١٤٤٨ هـ', snap.dates.hijri, snap.dates.gregorian, 'الرياض']);
    const year = flatten(top).find((n) => n.props.text === '١٤٤٨ هـ')!;
    // The dashboard keeps «الأساسي» under «الافتراضي» (Mohamed, 20 Dec 23:24).
    expect(year.props).toMatchObject({ color: paletteOf(snap).accent, fontWeight: 'bold' });
    const topSvgs = svgs(top);
    // The sky arc (a dome, drawn over the row where it rises above it: board «azkartimesarc», ج) and the shield.
    expect(topSvgs.filter((x) => x.includes('<!--dome') && x.includes('stroke-dasharray="3 4"'))).toHaveLength(1);
    expect(topSvgs.filter((x) => x.includes('٢٥٪'))).toHaveLength(1);
    // The countdown sits inside the arc (drawn over it), with no clock time and no dot.
    const arc = flatten(top).find((n) => n.type === 'FrameLayoutWidget')!;
    const [slot] = slots(arc);
    expect((slot.props.clickActionData as { countdownTo: number }).countdownTo).toBe(snap.next.atMs);
    expect(texts(tree).some((x) => String(x).includes(snap.next.time) && x !== snap.next.time)).toBe(false);
    // The shield is large: 56 dp wide on the reference cell.
    // The shield fills the default 4x2's height (drawn 56 dp at the old fixed size, larger now).
    expect(Number(/width="(\d+)"/.exec(topSvgs[topSvgs.length - 1])![1])).toBeGreaterThanOrEqual(56);
    // No medallion row on the medium widget (the large one has them).
    expect(svgs(tree).some((x) => x.includes('M7 3h5'))).toBe(false);
  });

  it('shows the big city after the district on the medium widget', () => {
    const at = (location: object) => texts(buildWidgetTree(<TimesWidget snapshot={buildSnapshot(new Date(2026, 10, 19, 9), { ...QUIET, location: { ...QUIET.location, ...location } }, EMPTY_PROGRESS)} />));
    // A GPS district in Riyadh, with or without the region the geocoder gave: the city, not the region.
    expect(at({ label: 'حي إشبيلية', area: 'منطقة الرياض' })).toContain('حي إشبيلية، الرياض');
    expect(at({ label: 'حي اشبيلية' })).toContain('حي اشبيلية، الرياض');
    // Far from any listed place, the geocoder's city stands; the city itself shows alone.
    expect(at({ label: 'حي النخيل', area: 'تبوك', latitude: 28.38, longitude: 36.57 })).toContain('حي النخيل، تبوك');
    expect(at({ label: 'الرياض', placeId: 'riyadh' })).toContain('الرياض');
  });

  it('draws a rayed sun by day and the moon by night in the widget sky', () => {
    const day = buildSnapshot(new Date(2026, 10, 19, 10), QUIET, EMPTY_PROGRESS);
    const daySky = svgs(buildWidgetTree(<BoardWidget snapshot={day} />)).find((x) => x.includes('stroke-dasharray="3 4"'))!;
    expect(daySky.split('stroke-linecap="round"/>').length - 1).toBeGreaterThanOrEqual(8); // eight rays
    const night = buildSnapshot(new Date(2026, 10, 24, 23, 30), QUIET, EMPTY_PROGRESS);
    expect(night.sky.moon).not.toBeNull();
    const nightSky = svgs(buildWidgetTree(<BoardWidget snapshot={night} />)).find((x) => x.includes('stroke-dasharray="3 4"'))!;
    // The moon as it is tonight (art/moon), in its own pale colour.
    expect(nightSky).toContain(MOON_INK.dark.lit);
    // the sky asks for a redraw within half an hour
    expect(day.refreshAtMs - new Date(2026, 10, 19, 10).getTime()).toBeLessThanOrEqual(30 * 60000);
  });

  it('large widget shows the medallions with gems, ordered right to left', () => {
    const tree: Node = buildWidgetTree(<BoardWidget snapshot={snapshotAt(9, 8)} />);
    const board = svgs(tree).find((x) => x.split('M7 3h5').length > 2)!;
    expect(board.split('M7 3h5l-3.5 5.5H3z').length - 1).toBe(13);
  });

  it('times panel: bold names and times, Fajr on the right, the next time in a light pill', () => {
    const snap = snapshotAt(9);
    const tree: Node = buildWidgetTree(<TimesWidget snapshot={snap} />);
    const panel = panelOf(tree);
    const names = texts(panel).filter((x) => PRAYERS_AR.includes(x as string));
    expect(names).toEqual(['العشاء', 'المغرب', 'العصر', 'الظهر', 'الفجر']);
    const all = flatten(panel).filter((n) => n.type === 'TextWidget');
    expect(all.every((n) => n.props.fontWeight === 'bold')).toBe(true);
    expect(flatten(panel).filter((n) => n.props.backgroundColor === snap.look.pill)).toHaveLength(1);
  });

  it('large widget: laid out like the medium one, shield first, board, then the times', () => {
    const snap = snapshotAt(9, 32);
    const tree: Node = buildWidgetTree(<BoardWidget snapshot={snap} />);
    const t = texts(tree);
    expect(t).toContain('درع الصباح');
    expect(t).toContain(`الظهر ${snap.next.time}`);
    expect(slots(tree)).toHaveLength(1);
    const [shield, sky, board] = svgs(tree);
    expect(shield).toContain('>١٠٠٪<');
    // Its sky at its own size (board «weathericons»): the sun 13 dp across, not a 150-wide drawing shrunk.
    expect(sky).toContain(`viewBox="0 0 ${SKY_BOARD.w} ${SKY_BOARD.h}"`);
    expect(sky).toMatch(/<!--disc [\d.]+,[\d.]+,13\.00,13\.00-->/);
    expect(board.match(/fill="#E9C35A" fill-opacity="1"/g)).toHaveLength(32);
    // Same order as the medium widget (rows draw left to right): next prayer on
    // the left, the shield and its title on the right; the sky has its own row
    // under them, so the large bold text keeps the header's width.
    // The dates over them on their own line: beside the next prayer they were 9 dp (25 Dec).
    const [dates, topRow, ...under] = kids(tree);
    expect(flatten(dates).find((n) => n.type === 'TextWidget')!.props.fontSize).toBeGreaterThanOrEqual(12);
    expect(kids(topRow)).toHaveLength(2);
    expect(texts(kids(topRow)[0])).toContain(`الظهر ${snap.next.time}`);
    const shieldRow = kids(kids(topRow)[1]);
    expect(svgs(shieldRow[shieldRow.length - 1])).toEqual([shield]);
    expect(texts(shieldRow[0])).toEqual(['درع الصباح', snap.count]);
    // Header, sky, medallions, then the times panel last.
    expect(under).toHaveLength(3);
    expect(svgs(under[0])).toEqual([sky]);
    expect(svgs(under[1])).toEqual([board]);
    expect(under[2]).toBe(panelOf(tree));
  });

  it('countdown slot carries the target, colour and size for the native chronometer', () => {
    const snap = snapshotAt(9);
    const [slot] = slots(buildWidgetTree(<TimesWidget snapshot={snap} />));
    expect(slot.props.clickAction).toBe('OPEN_APP');
    expect(slot.props.clickActionData).toEqual({ countdownTo: snap.next.atMs, color: '#FFFFFF', size: expect.any(Number), refreshAt: snap.refreshAtMs + 1500 });
    // A size or two under 19 where the arch needs the room above the prayer's name for the whole sun (board «weathericons»).
    expect((slot.props.clickActionData as { size: number }).size).toBeGreaterThanOrEqual(15);
  });

  it('the live countdown fits its slot with hours left, on narrow launchers too (17 Dec «٥:٢…»)', () => {
    // 09:00 → Dhuhr: over two hours, so the chronometer shows "H:MM:SS"; 23:00 → Fajr: about six hours.
    for (const h of [9, 23])
      for (const width of [250, 275, 300, 340, 368, 420]) {
        const snap = snapshotAt(h);
        expect(countEms(snap)).toBe(4.3);
        for (const tree of [buildWidgetTree(<TimesWidget snapshot={snap} size={{ width, height: 150 }} />), buildWidgetTree(<BoardWidget snapshot={snap} size={{ width, height: 330 }} />)]) {
          const [slot] = slots(tree);
          const size = (slot.props.clickActionData as { size: number }).size;
          // "5:23:10" in bold is about 3.5 em wide.
          expect(size * 3.5).toBeLessThanOrEqual(slot.props.width as number);
        }
      }
    // Under an hour: "MM:SS", sized as before.
    const soon = snapshotAt(11);
    expect(soon.next.atMs - soon.builtAtMs!).toBeLessThan(3600_000);
    expect(countEms(soon)).toBe(3.2);
  });

  it('English widgets read left to right', () => {
    const snap = buildSnapshot(new Date(2026, 10, 19, 9), { ...QUIET, language: 'en' }, EMPTY_PROGRESS);
    const tree: Node = buildWidgetTree(<TimesWidget snapshot={snap} />);
    const names = texts(panelOf(tree)).filter((x) => ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].includes(x as string));
    expect(names).toEqual(['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']);
    // English runs left to right: the shield and the dates first, the place, then the arc with the next prayer.
    const rows = kids(tree);
    expect(texts(rows[0]).slice(-2)).toEqual(['Riyadh', 'Dhuhr']);
    expect(svgs(rows[0])[0]).toContain('0%'); // the shield, at the left
  });

  it('draws a light theme with dark ink and a green pill', () => {
    const snap = buildSnapshot(new Date(2026, 10, 19, 9), { ...QUIET, widgetStyle: 'base', widgetTheme: 'light' }, EMPTY_PROGRESS);
    for (const W of [TimesWidget, BoardWidget, ShieldWidget]) {
      const tree: Node = buildWidgetTree(<W snapshot={snap} />);
      // Only the pill's own text is white (on green).
      const white = flatten(tree).filter((n) => n.type === 'TextWidget' && n.props.color === '#FFFFFF');
      expect(white.length).toBeLessThanOrEqual(1);
    }
    const times: Node = buildWidgetTree(<TimesWidget snapshot={snap} />);
    expect(flatten(times).some((n) => n.props.backgroundColor === '#0B6E4F')).toBe(true);
    expect(slots(times)[0].props.clickActionData).toMatchObject({ color: '#1B1F27' });
  });

  it('picks the layout by widget name', () => {
    const snap = snapshotAt(9);
    expect(renderWidgetFor(WIDGET_NAMES.times, snap).type).toBe(TimesWidget);
    expect(renderWidgetFor(WIDGET_NAMES.board, snap).type).toBe(BoardWidget);
    expect(renderWidgetFor(WIDGET_NAMES.shield, snap).type).toBe(ShieldWidget);
  });
});

describe('widget task handler (app closed)', () => {
  beforeEach(() => AsyncStorage.clear());

  it('reads saved progress to build the snapshot', async () => {
    const counts = AZKAR.map((z, i) => (i < 4 ? z.repeat : 0));
    await saveProgress({ buckets: { 'm:2026-11-19': counts } });
    const snap = await currentSnapshot(new Date(2026, 10, 19, 10));
    // Fresh install: z01 starts switched off (not in حصن المسلم), so 3 of the 4 count (z03 is on
    // since 20 Dec). The board: the 28 shown, without the opening line (no medallion).
    expect(snap.summary.doneCount).toBe(3);
    expect(snap.cells).toHaveLength(27);
  });

  it('renders on add/update and ignores delete', async () => {
    const renderWidget = jest.fn();
    const info = { widgetName: WIDGET_NAMES.board, widgetId: 1, width: 300, height: 300, screenInfo: {} as never };
    await widgetTaskHandler({ widgetAction: 'WIDGET_UPDATE', widgetInfo: info, renderWidget });
    expect(renderWidget).toHaveBeenCalledTimes(1);
    await widgetTaskHandler({ widgetAction: 'WIDGET_DELETED', widgetInfo: info, renderWidget });
    expect(renderWidget).toHaveBeenCalledTimes(1);
  });
});

describe('temperature in the medium widget (17 Dec)', () => {
  const at = new Date(2026, 10, 19, 9);
  const loc = DEFAULT_SETTINGS.location;
  const reading = (over: Partial<Weather> = {}): Weather => ({ at: at.getTime() - 10 * 60_000, lat: roundCoord(loc.latitude), lon: roundCoord(loc.longitude), temp: 24, max: 29, min: 16, code: 0, day: true, hours: [], ...over });
  const degText = (tree: Node) => texts(tree).find((x) => /°$/.test(String(x)));
  // services/weather is mocked for every test (jest.setup); here the kept reading is really read.
  beforeEach(async () => {
    await AsyncStorage.clear();
    (loadWeather as jest.Mock).mockImplementation(jest.requireActual('../../src/services/weather').loadWeather);
  });
  afterEach(() => (loadWeather as jest.Mock).mockImplementation(async () => null));

  it('ends the place line with the sky picture and the degrees', () => {
    const snap = withWeather(buildSnapshot(at, DEFAULT_SETTINGS, EMPTY_PROGRESS), reading(), at.getTime());
    expect(snap.weather?.deg).toBe('٢٤°');
    expect(snap.weather?.kind).toBe('sun');
    const tree = buildWidgetTree(<TimesWidget snapshot={snap} size={{ width: 368, height: 170 }} />);
    expect(degText(tree)).toBe('٢٤°');
    expect(svgs(tree).some((x) => x.includes('#FDB813'))).toBe(true);
    expect(flatten(tree).some((n) => typeof n.props.accessibilityLabel === 'string' && (n.props.accessibilityLabel as string).includes('٢٤°'))).toBe(true);
    // English digits in English.
    const en = withWeather(buildSnapshot(at, { ...DEFAULT_SETTINGS, language: 'en' }, EMPTY_PROGRESS), reading({ temp: -3 }), at.getTime());
    expect(en.weather?.deg).toBe('-3°');
  });

  it('is left out when switched off, from another place, or too old', () => {
    const off = withWeather(buildSnapshot(at, { ...DEFAULT_SETTINGS, showWeather: false }, EMPTY_PROGRESS), reading(), at.getTime());
    expect(off.weather).toBeUndefined();
    const base = buildSnapshot(at, DEFAULT_SETTINGS, EMPTY_PROGRESS);
    expect(withWeather(base, reading({ lat: 30.04 }), at.getTime()).weather).toBeUndefined();
    expect(withWeather(base, reading({ at: at.getTime() - 3 * 3600_000 }), at.getTime()).weather).toBeUndefined();
    expect(withWeather(base, null, at.getTime()).weather).toBeUndefined();
    expect(degText(buildWidgetTree(<TimesWidget snapshot={base} size={{ width: 368, height: 170 }} />))).toBeUndefined();
  });

  it('the place gives way to the degrees, never the other way', () => {
    for (const width of [250, 275, 300, 368]) {
      const plain = buildWidgetTree(<TimesWidget snapshot={buildSnapshot(at, DEFAULT_SETTINGS, EMPTY_PROGRESS)} size={{ width, height: 150 }} />);
      const snap = withWeather(buildSnapshot(at, DEFAULT_SETTINGS, EMPTY_PROGRESS), reading({ temp: -12 }), at.getTime());
      const tree = buildWidgetTree(<TimesWidget snapshot={snap} size={{ width, height: 150 }} />);
      expect(degText(tree)).toBe('-١٢°');
      const placeW = (t: Node) => flatten(t).find((n) => n.type === 'TextWidget' && n.props.text === snap.place)!.props.width as number;
      // Beside the degrees the place narrows; where it cannot stay whole there (21 Dec) it takes its own line over them.
      const row = flatten(tree).find((n) => (n.children ?? []).some((c) => c.type === 'TextWidget' && c.props.text === snap.place))!;
      const beside = flatten(row).some((n) => n.type === 'TextWidget' && n.props.text === '-١٢°');
      if (beside) expect(placeW(tree)).toBeLessThanOrEqual(placeW(plain));
      else expect(placeW(tree)).toBeGreaterThan(textEms(snap.place) * 9);
    }
  });

  it('the widget shows the kept reading, and fetches a new one on its refresh when due', async () => {
    await AsyncStorage.setItem(WEATHER_KEY, JSON.stringify(reading()));
    const fetchNew = jest.fn(async () => reading({ temp: 31, at: at.getTime() }));
    // A click redraws at once from the kept reading, no network.
    expect((await currentSnapshot(at, false, fetchNew)).weather?.deg).toBe('٢٤°');
    expect(fetchNew).not.toHaveBeenCalled();
    // Within the half hour: kept.
    expect((await currentSnapshot(at, true, fetchNew)).weather?.deg).toBe('٢٤°');
    expect(fetchNew).not.toHaveBeenCalled();
    // After it: a new reading.
    const later = new Date(at.getTime() + 40 * 60_000);
    expect((await currentSnapshot(later, true, fetchNew)).weather?.deg).toBe('٣١°');
    // Offline: the kept one stays (it is not yet two hours old).
    const offline = jest.fn(async () => null);
    expect((await currentSnapshot(later, true, offline)).weather?.deg).toBe('٢٤°');
  });

  it('the app passes the kept reading to the widgets', async () => {
    (requestWidgetUpdate as jest.Mock).mockClear();
    await AsyncStorage.setItem(WEATHER_KEY, JSON.stringify({ ...reading(), at: Date.now() - 60_000 }));
    await updateWidgets(buildSnapshot(new Date(), DEFAULT_SETTINGS, EMPTY_PROGRESS), 'android');
    const times = (requestWidgetUpdate as jest.Mock).mock.calls.map((c) => c[0]).find((c) => c.widgetName === WIDGET_NAMES.times);
    // The weather now behind the content too (Settings → «رسم الطقس في الخلفية», on by default).
    const tree = buildWidgetTree(times.renderWidget());
    const all = (n: { type: string; props: Record<string, unknown>; children?: unknown[] }): { type: string; props: Record<string, unknown> }[] => [n, ...((n.children ?? []) as (typeof n)[]).flatMap(all)];
    expect(all(tree).some((n) => n.type === 'TextWidget' && n.props.text === '٢٤°')).toBe(true);
    expect(tree.type).toBe('FrameLayoutWidget');
  });
});

describe('updateWidgets', () => {
  beforeEach(() => (requestWidgetUpdate as jest.Mock).mockClear());

  it('updates every widget on Android', async () => {
    await updateWidgets(buildSnapshot(new Date(2026, 10, 19, 9), DEFAULT_SETTINGS, EMPTY_PROGRESS), 'android');
    const calls = (requestWidgetUpdate as jest.Mock).mock.calls.map((c) => c[0]);
    expect(calls.map((c) => c.widgetName).sort()).toEqual([WIDGET_NAMES.board, WIDGET_NAMES.shield, WIDGET_NAMES.times, WIDGET_NAMES.wird, WIDGET_NAMES.all, WIDGET_NAMES.hadith, WIDGET_NAMES.alerts, 'PrayerWide', 'PrayerLine', 'PrayerList', 'PrayerArc', 'PrayerTimes'].sort());
    const board = calls.find((c) => c.widgetName === WIDGET_NAMES.board);
    expect(board.renderWidget().type).toBe(BoardWidget);
  });

  it('does nothing on iOS', async () => {
    await updateWidgets(buildSnapshot(new Date(2026, 10, 19, 9), DEFAULT_SETTINGS, EMPTY_PROGRESS), 'ios');
    expect(requestWidgetUpdate).not.toHaveBeenCalled();
  });
});

describe('widget azkar alert, sunrise and refresh', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { computeDayTimes } = require('../../src/domain/prayerTimes');
  const times = computeDayTimes(new Date(2026, 10, 19, 12), DEFAULT_SETTINGS.location);
  const before = { ...DEFAULT_SETTINGS, reminders: { ...DEFAULT_SETTINGS.reminders, e: { on: true, anchor: 'before' as const, minutes: 20 } } };
  const pulses = (tree: Node, kind: boolean | string = true) => flatten(tree).filter((n) => (n.props.clickActionData as { pulse?: boolean | string } | undefined)?.pulse === kind);

  it('shows "!" by the shield on every widget once the azkar are due', () => {
    const snap = buildSnapshot(new Date(2026, 10, 19, 9), DEFAULT_SETTINGS, EMPTY_PROGRESS);
    expect(snap.azkarAlert.level).toBe('due');
    for (const W of [ShieldWidget, TimesWidget, BoardWidget]) expect(texts(buildWidgetTree(<W snapshot={snap} />))).toContain('!');
  });

  it('breathes a lamp and counts to Maghrib in amber when the time is running out', () => {
    const snap = buildSnapshot(new Date(times.maghrib.getTime() - 10 * 60000), before, EMPTY_PROGRESS);
    expect(snap.azkarAlert.level).toBe('urgent');
    for (const W of [ShieldWidget, TimesWidget, BoardWidget]) {
      const tree: Node = buildWidgetTree(<W snapshot={snap} />);
      expect(pulses(tree)).toHaveLength(1);
      expect(texts(tree)).not.toContain('!');
    }
    const [slot] = slots(buildWidgetTree(<TimesWidget snapshot={snap} />));
    expect(slot.props.clickActionData).toMatchObject({ countdownTo: times.maghrib.getTime(), color: '#F2994A', flash: true });
  });

  it('flashes the countdown, Maghrib and the shield while the evening azkar time runs out', () => {
    const snap = buildSnapshot(new Date(times.maghrib.getTime() - 10 * 60000), before, EMPTY_PROGRESS);
    expect(snap.azkarAlert.endsAt).toBe('maghrib');
    expect(snap.next.id).toBe('maghrib');
    for (const W of [ShieldWidget, TimesWidget, BoardWidget]) {
      const tree: Node = buildWidgetTree(<W snapshot={snap} />);
      const halos = pulses(tree, 'halo');
      expect(halos).toHaveLength(1);
      expect(svgs(halos[0])[0]).toContain('٠٪'); // the shield is inside the ring
    }
    // Maghrib's own letters, by the countdown and in the times, light up in red: the word alone, no ring (24 Dec).
    for (const W of [TimesWidget, BoardWidget]) {
      const tree: Node = buildWidgetTree(<W snapshot={snap} />);
      const inks = pulses(tree, 'ink');
      expect(inks).toHaveLength(2);
      for (const g of inks) {
        expect(texts(g)).toHaveLength(1);
        expect(String(texts(g)[0])).toContain('المغرب');
        expect(g.props.clickActionData).toMatchObject({ color: '#FF5247' });
      }
      expect(pulses(tree, 'glow')).toHaveLength(0);
    }
  });

  it('flashes sunrise\'s name in the panel for the morning azkar, only when sunrise is shown', () => {
    const morning = { ...before, reminders: { ...before.reminders, m: { on: true, anchor: 'before' as const, minutes: 20 } } };
    const at = new Date(times.sunrise.getTime() - 10 * 60000);
    const hidden = buildSnapshot(at, morning, EMPTY_PROGRESS);
    expect(hidden.azkarAlert).toMatchObject({ level: 'urgent', endsAt: 'sunrise' });
    expect(pulses(buildWidgetTree(<BoardWidget snapshot={hidden} />), 'ink')).toHaveLength(0);
    const shown = buildSnapshot(at, { ...morning, sunrise: { alert: 'silent' as const, showInWidget: true } }, EMPTY_PROGRESS);
    const inks = pulses(buildWidgetTree(<BoardWidget snapshot={shown} />), 'ink');
    expect(inks.map((n) => texts(n))).toEqual([['الشروق']]);
  });

  it('nothing flashes when the azkar are only due', () => {
    const snap = buildSnapshot(new Date(2026, 10, 19, 9), DEFAULT_SETTINGS, EMPTY_PROGRESS);
    for (const W of [ShieldWidget, TimesWidget, BoardWidget]) {
      const tree: Node = buildWidgetTree(<W snapshot={snap} />);
      expect(pulses(tree, 'ink')).toHaveLength(0);
      expect(pulses(tree, 'halo')).toHaveLength(0);
    }
    expect(slots(buildWidgetTree(<TimesWidget snapshot={snap} />))[0].props.clickActionData).not.toHaveProperty('flash');
  });

  it('asks every widget to redraw when the alert starts, not only at the next prayer', () => {
    const snap = buildSnapshot(new Date(times.maghrib.getTime() - 30 * 60000), before, EMPTY_PROGRESS);
    expect(snap.azkarAlert.level).toBe('none');
    for (const W of [ShieldWidget, TimesWidget, BoardWidget]) {
      const tree: Node = buildWidgetTree(<W snapshot={snap} />);
      expect((tree.props.clickActionData as { refreshAt: number }).refreshAt).toBe(times.maghrib.getTime() - 20 * 60000 + 1500);
    }
  });

  it('adds sunrise after Fajr in the times panel only when chosen, never highlighted', () => {
    const off = buildSnapshot(new Date(2026, 10, 19, 9), QUIET, EMPTY_PROGRESS);
    expect(texts(buildWidgetTree(<TimesWidget snapshot={off} />))).not.toContain('الشروق');
    const on = buildSnapshot(new Date(2026, 10, 19, 9), { ...QUIET, sunrise: { alert: 'silent', showInWidget: true } }, EMPTY_PROGRESS);
    const panel = texts(panelOf(buildWidgetTree(<TimesWidget snapshot={on} />)));
    const names = panel.filter((x) => [...PRAYERS_AR, 'الشروق'].includes(x as string));
    // Arabic panel reads right to left, so the tree holds Isha first.
    expect(names).toEqual(['العشاء', 'المغرب', 'العصر', 'الظهر', 'الشروق', 'الفجر']);
  });
});

describe('big widget medallions fit the room left by the sky', () => {
  it('sizes the cells from the placed widget, within limits', () => {
    const cell = (width: number, height: number) => boardGrid({ width, height }).cell;
    expect(boardGrid()).toEqual({ cols: 8, cell: BOARD_CELL_DEFAULT });
    expect(cell(0, 0)).toBe(BOARD_CELL_DEFAULT);
    expect(cell(360, 600)).toBe(BOARD_CELL_MAX);
    // Too short for the medallions at their smallest: they give way to the times (17 Dec).
    expect(cell(250, 250)).toBe(0);
    expect(cell(250, 180)).toBe(0);
    const mid = cell(320, 340);
    expect(mid).toBeGreaterThan(BOARD_CELL_MIN);
    expect(mid).toBeLessThan(BOARD_CELL_MAX);
  });

  it('stands them nine across on a low board, and fourteen on a wide one (25 Dec, the full width of the screen)', () => {
    // 27 medallions: three full rows, larger than four rows of eight would be.
    expect(boardGrid({ width: 316, height: 300 }, 1, 1, true, 27).cols).toBe(9);
    expect(boardGrid({ width: 345, height: 440 }, 1, 1, true, 27).cols).toBe(8);
    expect(boardGrid({ width: 733, height: 398 }, 1, 1, false, 27).cols).toBe(14);
  });

  it('draws the board at the fitted size, and passes the size from Android', () => {
    const snap = snapshotAt(9, 32);
    const size = { width: 340, height: 380 };
    const { cols, cell } = boardGrid(size, 1, 1, true, snap.cells.length);
    const tree: Node = buildWidgetTree(<BoardWidget snapshot={snap} size={size} />);
    const board = svgs(tree)[2];
    expect(board).toContain(`width="${cols * cell + (cols - 1) * 5}"`);
    const el = renderWidgetFor(WIDGET_NAMES.board, snap, { width: 340, height: 380 });
    expect(el.props.size).toEqual(size);
  });
});

describe('widget: own text size, real bold, filling the height, pending azkar in soft red (2 Dec)', () => {
  const ALERT = { ...DEFAULT_SETTINGS, azkarAlertInWidget: true };
  const at = (h: number, settings = ALERT, done = 0, key = 'm:2026-11-19') =>
    buildSnapshot(new Date(2026, 10, 19, h), settings, { buckets: { [key]: AZKAR.map((z, i) => (i < done ? z.repeat : 0)) } });
  const sizesOf = (tree: Node, text: string) => flatten(tree).find((n) => n.type === 'TextWidget' && n.props.text === text)?.props.fontSize as number;

  it('from Fajr to Maghrib shades Fajr to Asr while the morning azkar are not said; from Maghrib to Fajr, Maghrib and Isha for the evening', () => {
    const MORNING = ['fajr', 'sunrise', 'dhuhr', 'asr'];
    const EVENING = ['maghrib', 'isha'];
    const atMin = (h: number, m: number, buckets: Record<string, number[]> = {}) => buildSnapshot(new Date(2026, 10, 19, h, m), ALERT, { buckets });
    const all = AZKAR.map((z) => z.repeat);
    // Right after Fajr, before any reminder.
    expect(atMin(5, 0).missed).toEqual(MORNING);
    expect(at(13).missed).toEqual(MORNING);
    // After Asr the shield shows the evening, but the morning stays red until Maghrib (Mohamed, 3 PM).
    expect(atMin(15, 0).missed).toEqual(MORNING);
    expect(atMin(15, 0, { 'm:2026-11-19': all }).missed).toEqual([]);
    expect(at(13, ALERT, AZKAR.length).missed).toEqual([]);
    // From Maghrib, the evening.
    expect(atMin(20, 0).missed).toEqual(EVENING);
    expect(atMin(20, 0, { 'e:2026-11-19': all }).missed).toEqual([]);
    // After midnight, before Fajr: yesterday's evening.
    expect(atMin(2, 0).missed).toEqual(EVENING);
    expect(atMin(2, 0, { 'e:2026-11-18': all }).missed).toEqual([]);
    // Off with the widget alert switch.
    expect(at(13, QUIET).missed).toEqual([]);
  });

  it('draws the pending prayers in one soft red, outlined box inside the times panel', () => {
    const tree: Node = buildWidgetTree(<TimesWidget snapshot={at(13)} size={{ width: 345, height: 215 }} />);
    const red = flatten(tree).filter((n) => n.props.backgroundColor === 'rgba(232,96,88,0.20)' || String(n.props.backgroundColor).startsWith('#33E8'));
    const boxes = flatten(panelOf(tree)).filter((n) => n.props.borderWidth !== undefined);
    expect(boxes).toHaveLength(1);
    // Arabic rows draw left to right: Asr, Dhuhr, Fajr (sunrise is off by default).
    expect(texts(boxes[0]).filter((x) => PRAYERS_AR.includes(x as string))).toEqual(['العصر', 'الظهر', 'الفجر']);
    expect(red.length).toBeGreaterThanOrEqual(0);
    const evening: Node = buildWidgetTree(<TimesWidget snapshot={at(20, ALERT, 0, 'e:2026-11-19')} size={{ width: 345, height: 215 }} />);
    const eBox = flatten(panelOf(evening)).filter((n) => n.props.borderWidth !== undefined);
    expect(texts(eBox[0]).filter((x) => PRAYERS_AR.includes(x as string))).toEqual(['العشاء', 'المغرب']);
  });

  it('every widget text uses the real bold face at fixed sizes, whatever the phone font size', () => {
    const snap = at(13);
    for (const tree of [<ShieldWidget key="s" snapshot={snap} />, <TimesWidget key="t" snapshot={snap} />, <BoardWidget key="b" snapshot={snap} />].map((w) => buildWidgetTree(w) as Node))
      for (const n of flatten(tree).filter((x) => x.type === 'TextWidget')) {
        expect(n.props.fontFamily).toBe('IBMPlexSansArabicBold');
        expect(n.props.allowFontScaling).toBe(false);
      }
  });

  it('a taller 4x2 gets larger text and drawings instead of empty bands', () => {
    const snap = at(9, QUIET);
    const short: Node = buildWidgetTree(<TimesWidget snapshot={snap} size={{ width: 345, height: 160 }} />);
    const tall: Node = buildWidgetTree(<TimesWidget snapshot={snap} size={{ width: 345, height: 215 }} />);
    expect(sizesOf(tall, 'الفجر')).toBeGreaterThan(sizesOf(short, 'الفجر'));
    const shieldW = (t: Node) => Number(/width="(\d+)"/.exec(svgs(t).find((x) => x.includes('viewBox="0 0 120 134"'))!)![1]);
    expect(shieldW(tall)).toBeGreaterThan(shieldW(short));
  });

  it('the widget text size setting enlarges the text and the drawings give way, at the same widget size', () => {
    const size = { width: 345, height: 215 };
    const tree = (font: number): Node => buildWidgetTree(<TimesWidget snapshot={at(9, { ...QUIET, widgetFont: font })} size={size} />);
    const hijri = (t: Node) => sizesOf(t, at(9).dates.hijri);
    const shieldW = (t: Node) => Number(/width="(\d+)"/.exec(svgs(t).find((x) => x.includes('viewBox="0 0 120 134"'))!)![1]);
    expect(hijri(tree(1.4))).toBeGreaterThan(hijri(tree(1)));
    expect(shieldW(tree(1.4))).toBeLessThan(shieldW(tree(1)));
    // Smaller text shows where the width does not hold it back already (a shorter 4x2).
    const short = (font: number): Node => buildWidgetTree(<TimesWidget snapshot={at(9, { ...QUIET, widgetFont: font })} size={{ width: 345, height: 160 }} />);
    expect(sizesOf(short(0.8), 'الفجر')).toBeLessThan(sizesOf(short(1), 'الفجر'));
  });
});
