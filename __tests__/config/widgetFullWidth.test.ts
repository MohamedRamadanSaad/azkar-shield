/**
 * The wide widgets land at the full width of the home screen, with no resizing by hand (Mohamed,
 * 25 Dec). The launcher's own arithmetic (AOSP Launcher3, LauncherAppWidgetProviderInfo.initSpans and
 * WidgetsModel's filter) is written out here and run over every width of phone, on grids of 4, 5 and
 * 6 columns, as Android 12 and later do it and as Android 11 and older do.
 */
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { compileModsAsync, withPlugins, type ExportedConfig } from 'expo/config-plugins';
import app from '../../app.json';
/* eslint-disable @typescript-eslint/no-require-imports */
const withWidgetFullWidth = require('../../plugins/withWidgetFullWidth');
const withWidgetResizeMin = require('../../plugins/withWidgetResizeMin');
const withWidgets = require('react-native-android-widget/app.plugin.js').default;
/* eslint-enable @typescript-eslint/no-require-imports */

type Widget = { name: string; minWidth: string; minHeight: string; minResizeWidth?: string; minResizeHeight?: string; targetCellWidth: number | string; targetCellHeight: number; maxResizeWidth: string };
const widgets = withWidgetResizeMin.widgetsOf(app.expo) as Widget[];
const WIDE = ['AzkarTimes', 'AzkarBoard', 'AzkarWird', 'AzkarAll', 'AzkarHadith', 'AzkarAlerts', 'PrayerWide', 'PrayerLine', 'PrayerList', 'PrayerArc'];
const SMALL = { AzkarShield: '110dp 2×2', PrayerTimes: '110dp 2×3' };

const sizes = withWidgetFullWidth.widgetSizes() as Record<string, { width: number; columns?: number }>;
/** What Android reads from the resources on a phone `sw` dp wide: the last folder that is not wider than it. */
function resolved(sw: number) {
  const steps = Object.entries(sizes)
    .map(([folder, v]) => ({ at: Number(/sw(\d+)dp/.exec(folder)?.[1] ?? 0), ...v }))
    .filter((s) => s.at <= sw)
    .sort((a, b) => a.at - b.at);
  return { minWidth: steps[steps.length - 1].width, target: steps.filter((s) => s.columns).pop()!.columns! };
}

/** The columns a wide widget lands on; null when the launcher would leave it out of its list. */
function landsOn(sw: number, cols: number, margins: number, pad: number, android: 11 | 12, minResize: number) {
  const { minWidth, target } = resolved(sw);
  const cell = (sw - margins) / cols;
  const span = (dp: number) => Math.max(1, Math.ceil((dp + pad) / cell));
  const minSpan = span(minResize);
  const asked = android >= 12 && target >= minSpan && target <= cols ? target : span(minWidth);
  // Shown when its smallest size fits the grid; a wider one is dropped at the grid's width (12: initSpans; 11: findReorderSolution).
  return { listed: Math.min(asked, minSpan) <= cols, cols: Math.min(asked, cols), asked };
}

describe('the wide widgets\' first width', () => {
  it('is asked for by every wide widget, and the small ones keep theirs', () => {
    expect(widgets.map((w) => w.name).sort()).toEqual([...WIDE, ...Object.keys(SMALL)].sort());
    for (const w of widgets) {
      if (WIDE.includes(w.name)) {
        expect([w.name, w.minWidth, w.targetCellWidth]).toEqual([w.name, '@dimen/widget_full_width', '@integer/widget_full_columns']);
        // Without these Android takes minWidth/minHeight in their place: it could not be made narrower, and a small grid would not list it.
        expect(parseInt(w.minResizeWidth!, 10)).toBeLessThanOrEqual(250);
        expect(parseInt(w.minResizeHeight!, 10)).toBeLessThanOrEqual(parseInt(w.minHeight, 10));
      } else expect(`${w.minWidth} ${w.targetCellWidth}×${w.targetCellHeight}`).toBe(SMALL[w.name as keyof typeof SMALL]);
    }
  });

  it('is every column, on phones from 320 to 599 dp with 4 or 5 columns, on new Android and old', () => {
    const short: string[] = [];
    for (let sw = 320; sw < 600; sw += 1)
      for (const cols of [4, 5])
        // Margins from Pixel's 28 dp to One UI's 51; the launcher's own padding round a widget or none.
        for (const margins of [16, 28, 51])
          for (const pad of [0, 16])
            for (const android of [11, 12] as const) {
              const r = landsOn(sw, cols, margins, pad, android, 250);
              if (!r.listed || r.cols !== cols) short.push(`${sw} dp, ${cols} columns, margins ${margins}, Android ${android}: ${JSON.stringify(r)}`);
            }
    expect(short).toEqual([]);
  });

  it('is every column on a tablet\'s 6 too', () => {
    for (let sw = 600; sw <= 900; sw += 10)
      for (const cols of [4, 5, 6]) for (const android of [11, 12] as const) expect(`${sw} ${cols} ${landsOn(sw, cols, 51, 16, android, 250).cols}`).toBe(`${sw} ${cols} ${cols}`);
  });

  it('never asks a common phone for more columns than it has, so a launcher that does not hold it to the grid has nothing to refuse', () => {
    for (const sw of [360, 384, 393, 411, 412, 432]) for (const cols of [4, 5]) expect(`${sw} ${landsOn(sw, cols, 51, 16, 11, 250).asked}`).toBe(`${sw} ${cols}`);
  });
});

it('writes the sizes beside the provider XML the widget plugin writes', async () => {
  const root = process.env.WIDGET_RES_OUT ?? mkdtempSync(path.join(tmpdir(), 'wfw-'));
  const main = path.join(root, 'android', 'app', 'src', 'main');
  mkdirSync(path.join(main, 'res', 'values'), { recursive: true });
  writeFileSync(path.join(main, 'AndroidManifest.xml'), '<manifest xmlns:android="http://schemas.android.com/apk/res/android"><application android:name=".MainApplication"/></manifest>');
  writeFileSync(path.join(main, 'res', 'values', 'strings.xml'), '<resources><string name="app_name">x</string></resources>');
  for (const w of widgets) {
    const picture = `assets/widget-previews/${w.name.toLowerCase()}.png`;
    mkdirSync(path.dirname(path.join(root, picture)), { recursive: true });
    copyFileSync(path.join(__dirname, '..', '..', picture), path.join(root, picture));
  }
  const entry = (app.expo.plugins as unknown[]).find((p) => Array.isArray(p) && p[0] === 'react-native-android-widget') as [string, object];
  const base = { name: 'x', slug: 'x', _internal: { projectRoot: root }, android: { package: 'x.y' }, plugins: app.expo.plugins } as unknown as ExportedConfig;
  const config = withPlugins(base, [withWidgetResizeMin, withWidgetFullWidth, [withWidgets, { ...entry[1], fonts: [] }]]);
  // The widget plugin writes to the folder the build runs in.
  const from = process.cwd();
  process.chdir(root);
  try {
    await compileModsAsync(config, { projectRoot: root, platforms: ['android'], assertMissingModProviders: false });
  } finally {
    process.chdir(from);
  }
  const read = (f: string) => readFileSync(path.join(main, 'res', f), 'utf8');
  for (const name of WIDE) {
    const xml = read(`xml/widgetprovider_${name.toLowerCase()}.xml`);
    expect(xml).toContain('android:minWidth="@dimen/widget_full_width"');
    expect(xml).toContain('android:targetCellWidth="@integer/widget_full_columns"');
    expect(xml).toMatch(/android:minResizeWidth="(250|180)dp"/);
  }
  expect(read('values/widget_sizes.xml')).toContain('<dimen name="widget_full_width">252dp</dimen>');
  expect(read('values/widget_sizes.xml')).toContain('<integer name="widget_full_columns">5</integer>');
  expect(read('values-sw385dp/widget_sizes.xml')).toContain('<dimen name="widget_full_width">317dp</dimen>');
  expect(read('values-sw600dp/widget_sizes.xml')).toContain('<integer name="widget_full_columns">6</integer>');
});
