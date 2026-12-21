/**
 * Renders the widget picker's pictures from the widgets' own code (`npm run previews`): writes the
 * eight trees for scripts/screens/widget-previews.py, and each tree's fingerprint beside the PNGs,
 * which __tests__/config/widgetPreviews.test.ts holds the widgets to.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fingerprint, PREVIEW_CELL, PREVIEW_KEYS, previewTrees } from './previewTrees';

it('dumps the widget picker trees', () => {
  const { trees, count } = previewTrees();
  const out = process.env.WIDGET_DUMP ?? '/tmp/wprev/trees.json';
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify([{ name: 'phone', lang: 'ar', theme: 'dark', variant: 'pwday', ...PREVIEW_CELL, count, ...trees }]));
  const prints = Object.fromEntries(Object.entries(PREVIEW_KEYS).map(([name, key]) => [name, fingerprint(trees[key])]));
  writeFileSync(join(__dirname, '..', '..', 'assets', 'widget-previews', 'fingerprints.json'), `${JSON.stringify(prints, null, 2)}\n`);
});
