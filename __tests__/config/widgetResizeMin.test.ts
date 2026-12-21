/**
 * The prayer widgets may be made smaller than the size they are placed at (Mohamed, 20 Dec 22:57:
 * «لو موبايل شاشته صغيرة؟ لازم الودجت تكون أصغر»): plugins/withWidgetResizeMin adds
 * android:minResizeWidth/Height to the provider XML that react-native-android-widget writes.
 */
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { compileModsAsync, withDangerousMod, withPlugins, type ExportedConfig } from 'expo/config-plugins';
import app from '../../app.json';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const withWidgetResizeMin = require('../../plugins/withWidgetResizeMin');

const XML = '<?xml version="1.0" encoding="utf-8"?>\n<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"\n    android:minWidth="110dp"\n    android:minHeight="180dp"\n    android:targetCellWidth="2"\n/>\n';

describe('withWidgetResizeMin', () => {
  it('adds the resize minimum after minHeight, once, and leaves a widget without one as it is', () => {
    const once = withWidgetResizeMin.addResizeMin(XML, { minResizeWidth: '110dp', minResizeHeight: '110dp' });
    expect(once).toContain('android:minHeight="180dp"\n    android:minResizeWidth="110dp"\n    android:minResizeHeight="110dp"');
    expect(withWidgetResizeMin.addResizeMin(once, { minResizeWidth: '110dp', minResizeHeight: '110dp' })).toBe(once);
    expect(withWidgetResizeMin.addResizeMin(XML, {})).toBe(XML);
  });

  it('runs after the widget plugin has written the XML when listed before it (as in app.json)', async () => {
    const root = mkdtempSync(path.join(tmpdir(), 'wrm-'));
    const folder = path.join(root, 'android', 'app', 'src', 'main', 'res', 'xml');
    mkdirSync(folder, { recursive: true });
    const widgets = [{ name: 'PrayerTimes', minWidth: '110dp', minHeight: '180dp', minResizeWidth: '110dp', minResizeHeight: '110dp' }];
    // A stand-in for react-native-android-widget, which writes the XML in a dangerous mod of its own.
    const writer = (c: ExportedConfig) => withDangerousMod(c, ['android', async (cc) => (writeFileSync(path.join(folder, 'widgetprovider_prayertimes.xml'), XML), cc)]);
    const base = { name: 'x', slug: 'x', _internal: { projectRoot: root }, android: { package: 'x.y' }, plugins: ['./plugins/withWidgetResizeMin', ['react-native-android-widget', { widgets }]] } as unknown as ExportedConfig;
    const config = withPlugins(base, [withWidgetResizeMin, writer]);
    await compileModsAsync(config, { projectRoot: root, platforms: ['android'], assertMissingModProviders: false });
    expect(readFileSync(path.join(folder, 'widgetprovider_prayertimes.xml'), 'utf8')).toContain('android:minResizeWidth="110dp"');
  });

  it('is listed before the widget plugin, and the prayer widgets go down to 2×2, 3×2 and 4×2', () => {
    const plugins = app.expo.plugins as unknown[];
    const mine = plugins.indexOf('./plugins/withWidgetResizeMin');
    const widget = plugins.findIndex((p) => Array.isArray(p) && p[0] === 'react-native-android-widget');
    expect(mine).toBeGreaterThanOrEqual(0);
    expect(mine).toBeLessThan(widget);
    const min = Object.fromEntries(withWidgetResizeMin.widgetsOf(app.expo).map((w: { name: string; minResizeWidth?: string; minResizeHeight?: string }) => [w.name, `${w.minResizeWidth}×${w.minResizeHeight}`]));
    expect(min).toMatchObject({ PrayerTimes: '110dp×110dp', PrayerWide: '180dp×110dp', PrayerLine: '180dp×110dp', PrayerList: '250dp×110dp', PrayerArc: '250dp×110dp' });
  });
});
