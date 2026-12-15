/**
 * The riwayat ship inside the app (Mohamed, 15 Dec: «داخل التطبيق»): each pack in the list must be
 * in assets/riwayat with exactly the SHA-256 the app checks, and the service must require it.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RIWAYA_PACKS } from '../../src/data/riwayatPacks';

const root = join(__dirname, '../..');
const service = readFileSync(join(root, 'src/services/riwayaPacks.ts'), 'utf8');

describe('riwayat in the app', () => {
  it('ships every listed pack, byte for byte as built', () => {
    expect(RIWAYA_PACKS.map((p) => p.id).sort()).toEqual(['bazzi', 'duri', 'qalun', 'shubah', 'warsh']);
    for (const p of RIWAYA_PACKS) {
      const bytes = readFileSync(join(root, 'assets/riwayat', p.file));
      expect([p.id, bytes.length]).toEqual([p.id, p.bytes]);
      expect([p.id, createHash('sha256').update(bytes).digest('hex')]).toEqual([p.id, p.sha256]);
      expect(service).toContain(`${p.id}: require('../../assets/riwayat/${p.file}')`);
    }
  });

  it('needs no server: no download address is left in the service', () => {
    expect(service).not.toMatch(/https?:\/\//);
    expect(service).not.toContain('downloadFileAsync');
  });
});
