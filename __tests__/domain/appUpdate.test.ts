import { readFileSync } from 'fs';
import { join } from 'path';
import { cleanUpdateConfig, mustUpdate } from '../../src/domain/appUpdate';

describe('the forced update', () => {
  it('reads minBuild and the optional messages', () => {
    expect(cleanUpdateConfig({ minBuild: 103, message: { ar: ' حدِّث ', en: '', xx: 'no' } })).toEqual({ minBuild: 103, message: { ar: 'حدِّث' } });
  });

  it('forces nobody when the file is malformed', () => {
    for (const raw of [null, 'x', {}, { minBuild: '103' }, { minBuild: 0 }, { minBuild: 1.5 }]) expect(cleanUpdateConfig(raw)).toBeNull();
    expect(mustUpdate(50, null)).toBe(false);
  });

  it('holds back only installs older than minBuild', () => {
    const config = { minBuild: 105, message: {} };
    expect(mustUpdate(104, config)).toBe(true);
    expect(mustUpdate(105, config)).toBe(false);
    expect(mustUpdate(200, config)).toBe(false);
    // Unknown build (no native module): never held back.
    expect(mustUpdate(null, config)).toBe(false);
  });

  it('ships a file that forces nobody yet', () => {
    const file = cleanUpdateConfig(JSON.parse(readFileSync(join(__dirname, '../../update.json'), 'utf8')));
    expect(file?.minBuild).toBe(1);
  });
});
