/**
 * Dumps the widgets' native layout trees (what Android draws) at a few launcher
 * sizes, for render-widgets.py. Run through jest:
 *   (see scripts/screens/shoot.sh for the command)
 */
import { writeFileSync } from 'node:fs';
import { AZKAR } from '../../src/data/azkar';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { buildSnapshot } from '../../src/domain/snapshot';
import { BoardWidget, ShieldWidget, TimesWidget } from '../../src/widget/ShieldWidgets';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

// Medium (4x2) and large (4x4) cells differ by launcher and phone width.
const SIZES = [
  { name: 'small-phone', w: 300, medium: 150, large: 300 },
  { name: 'phone', w: 340, medium: 170, large: 330 },
  { name: 'large-phone', w: 368, medium: 183, large: 300 },
  { name: 'tall', w: 368, medium: 200, large: 420 },
];

it('dumps widget trees', () => {
  const s = { ...DEFAULT_SETTINGS, azkarAlertInWidget: false };
  const snap = buildSnapshot(new Date(2026, 10, 28, 4, 54), s, { buckets: { 'e:2026-11-27': AZKAR.map((z, i) => (i < 20 ? z.repeat : 0)) } });
  const out = SIZES.map((z) => ({
    ...z,
    shield: buildWidgetTree(<ShieldWidget snapshot={snap} />),
    times: buildWidgetTree(<TimesWidget snapshot={snap} size={{ width: z.w, height: z.medium }} />),
    board: buildWidgetTree(<BoardWidget snapshot={snap} size={{ width: z.w, height: z.large }} />),
  }));
  writeFileSync(process.env.WIDGET_DUMP ?? '/tmp/widget-trees.json', JSON.stringify(out));
});
