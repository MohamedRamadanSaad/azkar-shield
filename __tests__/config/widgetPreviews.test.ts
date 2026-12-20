/**
 * Every home-screen widget has a picture in the phone's widget picker (Mohamed, 20 Dec: the list showed
 * only the app icon). The widget plugin copies `previewImage` to res/drawable/<name>_preview.png and
 * writes android:previewImage into the widget's provider XML.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..', '..');
const app = JSON.parse(readFileSync(join(ROOT, 'app.json'), 'utf8')) as { expo: { plugins: unknown[] } };
const plugin = app.expo.plugins.find((p) => Array.isArray(p) && String(p[0]).includes('react-native-android-widget')) as [string, { widgets: { name: string; previewImage?: string }[] }];

describe('widget picker previews', () => {
  it('gives every widget a PNG preview that exists', () => {
    expect(plugin[1].widgets.length).toBeGreaterThanOrEqual(8);
    for (const w of plugin[1].widgets) {
      expect(w.previewImage).toBe(`./assets/widget-previews/${w.name.toLowerCase()}.png`);
      expect(existsSync(join(ROOT, w.previewImage!))).toBe(true);
    }
  });
});
