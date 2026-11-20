import AsyncStorage from '@react-native-async-storage/async-storage';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { AZKAR } from '../../src/data/azkar';
import { EMPTY_PROGRESS } from '../../src/domain/progress';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { buildSnapshot } from '../../src/domain/snapshot';
import { saveProgress } from '../../src/services/storage';
import { updateWidgets } from '../../src/services/widgetSync';
import { BoardWidget, ShieldWidget, WIDGET_NAMES } from '../../src/widget/ShieldWidgets';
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

  it('picks the layout by widget name', () => {
    const snap = snapshotAt(9);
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

  it('updates both widgets on Android', async () => {
    await updateWidgets(buildSnapshot(new Date(2026, 10, 19, 9), DEFAULT_SETTINGS, EMPTY_PROGRESS), 'android');
    const calls = (requestWidgetUpdate as jest.Mock).mock.calls.map((c) => c[0]);
    expect(calls.map((c) => c.widgetName).sort()).toEqual([WIDGET_NAMES.board, WIDGET_NAMES.shield].sort());
    const board = calls.find((c) => c.widgetName === WIDGET_NAMES.board);
    expect(board.renderWidget().type).toBe(BoardWidget);
  });

  it('does nothing on iOS', async () => {
    await updateWidgets(buildSnapshot(new Date(2026, 10, 19, 9), DEFAULT_SETTINGS, EMPTY_PROGRESS), 'ios');
    expect(requestWidgetUpdate).not.toHaveBeenCalled();
  });
});
