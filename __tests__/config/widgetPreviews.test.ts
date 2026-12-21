/**
 * Every home-screen widget has a picture in the phone's widget picker (Mohamed, 20 Dec: the list showed
 * only the app icon). The widget plugin copies `previewImage` to res/drawable/<name>_preview.png and
 * writes android:previewImage into the widget's provider XML.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fingerprint, PREVIEW_KEYS, previewTrees } from '../tools/previewTrees';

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

  /*
   * The pictures are rendered from the widgets' own trees (npm run previews), and each tree's
   * fingerprint is kept beside them (21 Dec, board «azkartimesarc»: the list showed a round arc, the
   * widget added another). A change to what a widget draws without new pictures fails here.
   */
  it('keeps every picture the drawing of its widget as it is now (else: npm run previews)', () => {
    const kept = JSON.parse(readFileSync(join(ROOT, 'assets', 'widget-previews', 'fingerprints.json'), 'utf8')) as Record<string, string>;
    const { trees } = previewTrees();
    const names = plugin[1].widgets.map((w) => w.name).sort();
    expect(Object.keys(PREVIEW_KEYS).sort()).toEqual(names);
    for (const [name, key] of Object.entries(PREVIEW_KEYS)) expect(`${name} ${kept[name]}`).toBe(`${name} ${fingerprint(trees[key])}`);
  });
});
