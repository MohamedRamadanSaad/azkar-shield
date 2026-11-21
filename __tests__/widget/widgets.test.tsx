import AsyncStorage from '@react-native-async-storage/async-storage';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { AZKAR } from '../../src/data/azkar';
import { EMPTY_PROGRESS } from '../../src/domain/progress';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { buildSnapshot } from '../../src/domain/snapshot';
import { saveProgress } from '../../src/services/storage';
import { updateWidgets } from '../../src/services/widgetSync';
import { BoardWidget, ShieldWidget, TimesWidget, WIDGET_NAMES } from '../../src/widget/ShieldWidgets';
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

const snapshotAt = (h: number, done = 0) => {
  const counts = AZKAR.map((z, i) => (i < done ? z.repeat : 0));
  return buildSnapshot(new Date(2026, 10, 19, h), DEFAULT_SETTINGS, { buckets: { 'm:2026-11-19': counts } });
};

describe('widget layouts', () => {
  it('small widget shows the shield, the title and the count', () => {
    const tree: Node = buildWidgetTree(<ShieldWidget snapshot={snapshotAt(9, 8)} />);
    expect(tree.props.clickAction).toBe('OPEN_APP');
    expect(texts(tree)).toEqual(['درع الصباح', '٨ من ٣٢ ذكرًا']);
    expect(svgs(tree)[0]).toContain('٢٥٪');
  });

  it('large widget shows times, cheer and the 32-medallion board', () => {
    const tree: Node = buildWidgetTree(<BoardWidget snapshot={snapshotAt(9, 32)} />);
    const t = texts(tree);
    expect(t).toContain('درع الصباح');
    expect(t).toContain('اكتمل درعك، حفظك الله');
    expect(t).toEqual(expect.arrayContaining(['الفجر', 'الظهر', 'العصر', 'المغرب', 'العشاء']));
    const [shield, board] = svgs(tree);
    expect(shield).toContain('١٠٠٪');
    expect(board.match(/fill="#E9C35A" fill-opacity="1"/g)).toHaveLength(32);
  });

  it('wide 4x2 widget shows dates, the next prayer in white bold, the shield and one times panel', () => {
    const snap = snapshotAt(9, 8);
    const tree: Node = buildWidgetTree(<TimesWidget snapshot={snap} />);
    expect(tree.props.clickAction).toBe('OPEN_APP');
    const t = texts(tree);
    expect(t).toContain('الخميس، ١٩ نوفمبر');
    expect(t).toContain(snap.dates.hijri);
    expect(t).toContain('الرياض');
    expect(t).toContain('٨/٣٢');
    expect(t).toContain('الظهر');
    const nextLine = flatten(tree).find((n) => n.type === 'TextWidget' && n.props.text === snap.next.time && n.props.fontSize === 28)!;
    expect(nextLine.props).toMatchObject({ color: '#FFFFFF', fontWeight: 'bold' });
    expect(svgs(tree)[0]).toContain('٢٥٪');
    // Next prayer's time sits in a light pill; the others have no box.
    const timeNodes = flatten(tree.children![tree.children!.length - 1]).filter((n) => n.type === 'TextWidget' && snap.prayers.some((p) => p.time === n.props.text));
    expect(timeNodes).toHaveLength(5);
    const bold = timeNodes.filter((n) => n.props.fontWeight === 'bold');
    expect(bold.map((n) => n.props.text)).toEqual([snap.prayers.find((p) => p.isNext)!.time]);
    const pills = flatten(tree).filter((n) => n.type === 'LinearLayoutWidget' && n.props.backgroundColor === '#E9EAEE');
    expect(pills).toHaveLength(1);
  });

  it('lists the prayers right-to-left starting with Fajr on the right', () => {
    const tree: Node = buildWidgetTree(<TimesWidget snapshot={snapshotAt(9)} />);
    const names = texts(tree.children![tree.children!.length - 1]).filter((x) => ['الفجر', 'الظهر', 'العصر', 'المغرب', 'العشاء'].includes(x as string));
    // Drawn left-to-right, so the last one drawn (rightmost) is Fajr.
    expect(names).toEqual(['العشاء', 'المغرب', 'العصر', 'الظهر', 'الفجر']);
  });

  it('puts the dates right next to the shield', () => {
    const tree: Node = buildWidgetTree(<TimesWidget snapshot={snapshotAt(9)} />);
    const topRow = tree.children![0];
    const kinds = topRow.children!.map((c) => c.type);
    expect(kinds[kinds.length - 1]).toBe('SvgWidget');
    expect(texts(topRow.children![kinds.length - 2])).toContain('الخميس، ١٩ نوفمبر');
  });

  it('draws a light theme with dark ink and a green pill', () => {
    const snap = buildSnapshot(new Date(2026, 10, 19, 9), { ...DEFAULT_SETTINGS, widgetTheme: 'light' }, EMPTY_PROGRESS);
    for (const W of [TimesWidget, BoardWidget, ShieldWidget]) {
      const tree: Node = buildWidgetTree(<W snapshot={snap} />);
      // Only the pill's own text is white (on green).
      const white = flatten(tree).filter((n) => n.type === 'TextWidget' && n.props.color === '#FFFFFF');
      expect(white.every((n) => n.props.fontWeight === 'bold' && n.props.fontSize === 16)).toBe(true);
      expect(svgs(tree)[0]).toContain('#1B1F27');
    }
    const times: Node = buildWidgetTree(<TimesWidget snapshot={snap} />);
    expect(flatten(times).some((n) => n.props.backgroundColor === '#0B6E4F')).toBe(true);
    expect(flatten(times).some((n) => n.props.backgroundColor === '#FAF8F2')).toBe(true);
  });

  it('large widget uses the same panel, not a box per prayer', () => {
    const tree: Node = buildWidgetTree(<BoardWidget snapshot={snapshotAt(9)} />);
    const boxes = flatten(tree).filter((n) => n.type === 'LinearLayoutWidget' && n.props.backgroundColor === '#262F44');
    expect(boxes).toHaveLength(0);
    expect(flatten(tree).filter((n) => n.props.backgroundColor === '#E9EAEE')).toHaveLength(1);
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
    expect(snap.summary.doneCount).toBe(4);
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

describe('updateWidgets', () => {
  beforeEach(() => (requestWidgetUpdate as jest.Mock).mockClear());

  it('updates all three widgets on Android', async () => {
    await updateWidgets(buildSnapshot(new Date(2026, 10, 19, 9), DEFAULT_SETTINGS, EMPTY_PROGRESS), 'android');
    const calls = (requestWidgetUpdate as jest.Mock).mock.calls.map((c) => c[0]);
    expect(calls.map((c) => c.widgetName).sort()).toEqual([WIDGET_NAMES.board, WIDGET_NAMES.shield, WIDGET_NAMES.times].sort());
    const board = calls.find((c) => c.widgetName === WIDGET_NAMES.board);
    expect(board.renderWidget().type).toBe(BoardWidget);
  });

  it('does nothing on iOS', async () => {
    await updateWidgets(buildSnapshot(new Date(2026, 10, 19, 9), DEFAULT_SETTINGS, EMPTY_PROGRESS), 'ios');
    expect(requestWidgetUpdate).not.toHaveBeenCalled();
  });
});
