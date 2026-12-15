import { createHash } from 'crypto';
import { cleanRiwayat, DEFAULT_RIWAYAT, packOf, RIWAYAT, riwayaPage, withRiwayaPage, type RiwayatSettings } from '../../src/domain/riwayat';
import { RIWAYA_PACKS } from '../../src/data/riwayatPacks';
import { sha256Hex } from '../../src/lib/sha256';
import { readStoredZip } from '../../src/lib/storedZip';

/** A stored (uncompressed) zip, written the way pack-riwayat.py writes them. */
function storedZip(files: Record<string, Uint8Array>, method = 0): Uint8Array {
  const parts: Uint8Array[] = [];
  for (const [name, data] of Object.entries(files)) {
    const n = new TextEncoder().encode(name);
    const h = new Uint8Array(30);
    const v = new DataView(h.buffer);
    v.setUint32(0, 0x04034b50, true);
    v.setUint16(8, method, true);
    v.setUint32(18, data.length, true);
    v.setUint32(22, data.length, true);
    v.setUint16(26, n.length, true);
    parts.push(h, n, data);
  }
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}
const bytes = (s: string) => new TextEncoder().encode(s);

describe('SHA-256 for the riwaya packs', () => {
  it('matches Node for empty, short, block-edge and larger inputs', () => {
    for (const n of [0, 3, 55, 56, 63, 64, 65, 1000, 200_003]) {
      const data = new Uint8Array(n).map((_, i) => (i * 31 + 7) & 0xff);
      expect(sha256Hex(data)).toBe(createHash('sha256').update(data).digest('hex'));
    }
  });
});

describe('the stored zip reader', () => {
  it('reads each file whole', () => {
    const z = storedZip({ 'a.json': bytes('{"x":1}'), 'سورة.txt': bytes('بِسۡمِ') });
    const files = readStoredZip(z);
    expect(new TextDecoder().decode(files.get('a.json'))).toBe('{"x":1}');
    expect(new TextDecoder().decode(files.get('سورة.txt'))).toBe('بِسۡمِ');
  });
  it('refuses compressed entries and cut files instead of guessing', () => {
    expect(() => readStoredZip(storedZip({ 'a': bytes('x') }, 8))).toThrow();
    const z = storedZip({ 'a': bytes('hello world') });
    expect(() => readStoredZip(z.slice(0, z.length - 3))).toThrow();
    expect(() => readStoredZip(bytes('not a zip at all, just text'))).toThrow();
  });
});

describe('the riwayat (Mohamed, 15 Dec: «المصحف بروايات متعددة»)', () => {
  it('has six riwayat of four imams, and a pack for each but Hafs', () => {
    expect(RIWAYAT.map((r) => r.id)).toEqual(['hafs', 'shubah', 'warsh', 'qalun', 'duri', 'bazzi']);
    expect(new Set(RIWAYAT.map((r) => r.imam)).size).toBe(4);
    expect(packOf('hafs')).toBeNull();
    for (const r of RIWAYAT.slice(1)) expect(packOf(r.id)).toMatchObject({ id: r.id, sha256: expect.stringMatching(/^[0-9a-f]{64}$/) });
    expect(RIWAYA_PACKS).toHaveLength(5);
    // al-Susi is held back until the Complex answers about al-Mulk 9 (Mohamed, 15 Dec).
    expect(RIWAYA_PACKS.some((p) => p.id === 'susi')).toBe(false);
  });

  it('keeps the place in each riwaya apart, and Hafs on its own page', () => {
    let s: RiwayatSettings = { ...DEFAULT_RIWAYAT, current: 'warsh' };
    s = withRiwayaPage(s, 77);
    expect(riwayaPage(s, 'warsh', 300)).toBe(77);
    expect(riwayaPage(s, 'qalun', 300)).toBe(1);
    expect(riwayaPage(s, 'hafs', 300)).toBe(300);
    expect(withRiwayaPage({ ...s, current: 'hafs' }, 5)).toEqual({ ...s, current: 'hafs' });
  });

  it('cleans saved settings', () => {
    expect(cleanRiwayat({ current: 'duri', pages: { duri: 562, warsh: 0, hafs: 3, nobody: 4, qalun: 2.5 } })).toEqual({ current: 'duri', pages: { duri: 562 } });
    expect(cleanRiwayat({ current: 'susi' }).current).toBe('hafs');
    expect(cleanRiwayat(undefined)).toEqual(DEFAULT_RIWAYAT);
    expect(cleanRiwayat({ current: 'qunbul' }).current).toBe('hafs');
  });
});
