/**
 * On Android, inside a right-to-left layout (direction: 'rtl'), React Native
 * swaps textAlign 'left' and 'right': 'right' draws text on the LEFT. Arabic
 * then sits at the wrong edge (seen in the misbaha list, 1.0.41). Text must
 * use the default ('auto', which follows the layout) or 'center'/'justify'.
 */
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : [];
  });
}

it('no screen or component sets textAlign to left or right', () => {
  const root = join(__dirname, '../../src/ui');
  const bad = files(root).flatMap((f) =>
    readFileSync(f, 'utf8')
      .split('\n')
      .map((line, i) => ({ line, at: `${f.slice(root.length + 1)}:${i + 1}` }))
      .filter(({ line }) => /textAlign\s*:[^,}]*['"](left|right)['"]/.test(line)),
  );
  expect(bad.map((b) => `${b.at}  ${b.line.trim()}`)).toEqual([]);
});
