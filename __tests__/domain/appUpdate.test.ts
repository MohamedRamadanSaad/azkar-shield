import { readFileSync } from 'fs';
import { join } from 'path';
import { cleanUpdateConfig, isTestBuild, mustUpdate } from '../../src/domain/appUpdate';

describe('the forced update', () => {
  it('reads minBuild and the optional messages', () => {
    expect(cleanUpdateConfig({ minBuild: 103, message: { ar: ' حدِّث ', en: '', xx: 'no' } })).toEqual({ minBuild: 103, message: { ar: 'حدِّث' }, productionBuild: 0 });
  });

  it('forces nobody when the file is malformed', () => {
    for (const raw of [null, 'x', {}, { minBuild: '103' }, { minBuild: 0 }, { minBuild: 1.5 }]) expect(cleanUpdateConfig(raw)).toBeNull();
    expect(mustUpdate(50, null)).toBe(false);
  });

  it('holds back only installs older than minBuild', () => {
    const config = { minBuild: 105, message: {}, productionBuild: 0 };
    expect(mustUpdate(104, config)).toBe(true);
    expect(mustUpdate(105, config)).toBe(false);
    expect(mustUpdate(200, config)).toBe(false);
    // Unknown build (no native module): never held back.
    expect(mustUpdate(null, config)).toBe(false);
  });

  it('ships a file that forces nobody yet, and names the build in production', () => {
    const file = cleanUpdateConfig(JSON.parse(readFileSync(join(__dirname, '../../update.json'), 'utf8')));
    expect(file?.minBuild).toBe(1);
    expect(file?.productionBuild).toBe(152);
  });
});

describe('«أدوات التجربة» only on test builds (Mohamed, 16 Dec)', () => {
  const config = { minBuild: 1, message: {}, productionBuild: 136 };
  it('shows them on a build newer than production, and never otherwise', () => {
    expect(isTestBuild(142, config)).toBe(true);
    expect(isTestBuild(136, config)).toBe(false);
    expect(isTestBuild(120, config)).toBe(false);
    expect(isTestBuild(null, config)).toBe(false);
    expect(isTestBuild(142, null)).toBe(false);
    expect(isTestBuild(142, { ...config, productionBuild: 0 })).toBe(false);
    expect(cleanUpdateConfig({ minBuild: 1, productionBuild: 142 })?.productionBuild).toBe(142);
    expect(cleanUpdateConfig({ minBuild: 1, productionBuild: '142' })?.productionBuild).toBe(0);
  });
});
