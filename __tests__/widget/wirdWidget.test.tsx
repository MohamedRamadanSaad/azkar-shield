import { EMPTY_PROGRESS } from '../../src/domain/progress';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { buildSnapshot } from '../../src/domain/snapshot';
import type { Settings } from '../../src/domain/types';
import { applyRead, newPlan, todayOf, type WirdPlan } from '../../src/domain/wird';
import { WIDGET_NAMES, WIRD_URI } from '../../src/widget/ShieldWidgets';
import { renderWidgetFor } from '../../src/widget/widgetTaskHandler';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

type Node = { type: string; props: Record<string, unknown>; children?: Node[] };
const flatten = (n: Node): Node[] => [n, ...(n.children ?? []).flatMap(flatten)];
const texts = (tree: Node) => flatten(tree).filter((n) => n.type === 'TextWidget').map((n) => n.props.text);

const NOW = new Date(2026, 10, 19, 13);
const plan: WirdPlan = newPlan({ startDate: '2026-11-19', startAyah: 0, mode: { kind: 'days', days: 30 }, now: 1 });
const settings = (p: WirdPlan | null, lang: Settings['language'] = 'ar'): Settings => ({ ...DEFAULT_SETTINGS, language: lang, wird: { ...DEFAULT_SETTINGS.wird, plan: p } });
const DATE = (lang: Settings['language'] = 'ar') => buildSnapshot(NOW, settings(null, lang), EMPTY_PROGRESS).dates.line;
const tree = (s: Settings): Node => buildWidgetTree(renderWidgetFor(WIDGET_NAMES.wird, buildSnapshot(NOW, s, EMPTY_PROGRESS), { width: 320, height: 150 }));

describe('wird widget', () => {
  it('shows today\'s portion and progress, and opens the wird', () => {
    const t = tree(settings(plan));
    // The date on top (Mohamed, 20 Dec 23:14).
    expect(texts(t)).toEqual([DATE(), '٠٪', 'ورد اليوم', 'الفاتحة ١ – البقرة ١٤١', 'الصفحات ١–٢١']);
    expect(t.props.clickAction).toBe('OPEN_URI');
    expect(t.props.clickActionData).toEqual({ uri: WIRD_URI });
    expect(t).toMatchSnapshot();
  });

  it('says today is read, with tomorrow\'s pages', () => {
    const w = applyRead(settings(plan).wird, todayOf(plan, '2026-11-19').portion, '2026-11-19');
    expect(texts(tree({ ...settings(plan), wird: w }))).toEqual([DATE(), '٢٪', 'تمّ ورد اليوم', 'غدًا: الصفحات ٢٢–٤١', '٢٪ من الختمة']);
  });

  it('invites to start a khatma without a plan, in English too', () => {
    expect(texts(tree(settings(null)))).toEqual([DATE(), '', 'ورد الختمة', 'ابدأ ختمة']);
    expect(texts(tree(settings(plan, 'en')))).toEqual([DATE('en'), "Today's portion", '0%', 'Al-Faatiha 1 – Al-Baqara 141', 'Pages 1–21']);
  });
});
