/**
 * Dumps the widgets' native layout trees (what Android draws) at a few launcher
 * sizes, in every language and widget theme, and with long place names, for
 * render-widgets.py and the audit. Run through jest:
 *   (see scripts/screens/shoot.sh and audit.mjs for the command)
 */
import { writeFileSync } from 'node:fs';
import { AZKAR } from '../../src/data/azkar';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { buildSnapshot } from '../../src/domain/snapshot';
import type { Lang, WidgetTheme } from '../../src/domain/types';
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
const LANGS = (process.env.WIDGET_LANGS || 'ar en fr de pt').split(' ') as Lang[];
const THEMES: WidgetTheme[] = ['dark', 'light'];
// Place variants: a listed district, an Arabic GPS name with nothing listed nearby, the longest listed city.
const PLACES = {
  '': DEFAULT_SETTINGS.location,
  gps: { latitude: 21.49, longitude: 39.25, label: 'حي الأمير عبدالمجيد بن عبدالعزيز' },
  long: { latitude: 50.1109, longitude: 8.6821, label: 'فرانكفورت', placeId: 'frankfurt' },
};

it('dumps widget trees', () => {
  const out = [];
  for (const lang of LANGS)
    for (const theme of THEMES)
      for (const [variant, location] of Object.entries(PLACES)) {
        const s = { ...DEFAULT_SETTINGS, language: lang, widgetTheme: theme, location, azkarAlertInWidget: false };
        // 06:54: before sunrise, the morning session open, the longest next-prayer label in most languages.
        const snap = buildSnapshot(new Date(2026, 10, 28, 4, 54), s, { buckets: { 'e:2026-11-27': AZKAR.map((z, i) => (i < 20 ? z.repeat : 0)) } });
        for (const z of SIZES)
          out.push({
            ...z,
            lang,
            theme,
            variant,
            shield: buildWidgetTree(<ShieldWidget snapshot={snap} />),
            times: buildWidgetTree(<TimesWidget snapshot={snap} size={{ width: z.w, height: z.medium }} />),
            board: buildWidgetTree(<BoardWidget snapshot={snap} size={{ width: z.w, height: z.large }} />),
          });
      }
  writeFileSync(process.env.WIDGET_DUMP ?? '/tmp/widget-trees.json', JSON.stringify(out));
});
