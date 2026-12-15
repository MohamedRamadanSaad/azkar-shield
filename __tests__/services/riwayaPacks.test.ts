/**
 * A downloaded pack is used only when it is exactly the pack that was built: the
 * whole zip against the app's list, then every file against the pack's manifest.
 */
import { sha256Hex } from '../../src/lib/sha256';

const files: Record<string, Uint8Array> = {};
function storedZip(entries: Record<string, Uint8Array>): Uint8Array {
  const parts: Uint8Array[] = [];
  for (const [name, data] of Object.entries(entries)) {
    const n = new TextEncoder().encode(name);
    const h = new Uint8Array(30);
    const v = new DataView(h.buffer);
    v.setUint32(0, 0x04034b50, true);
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
const enc = (s: string) => new TextEncoder().encode(s);
files['mushaf.json'] = enc('[{"page":1,"lines":[]}]');
files['suras.json'] = enc('[7]');
files['KFGQPC Warsh V30.ttf'] = new Uint8Array([0, 1, 0, 0, 9, 9]);
const manifest = (over: object = {}) =>
  enc(JSON.stringify({ id: 'warsh', version: 1, font: 'KFGQPC Warsh V30.ttf', files: Object.fromEntries(Object.entries(files).map(([k, b]) => [k, sha256Hex(b)])), ...over }));
const good = storedZip({ ...files, 'manifest.json': manifest() });

jest.mock('../../src/data/riwayatPacks', () => ({ RIWAYA_PACKS: [] as unknown[] }));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const packs = require('../../src/data/riwayatPacks').RIWAYA_PACKS as { id: string; version: number; file: string; bytes: number; sha256: string }[];
import { unpack } from '../../src/services/riwayaPacks';

const ship = (zip: Uint8Array) => {
  packs.length = 0;
  packs.push({ id: 'warsh', version: 1, file: 'riwaya-warsh-v1.zip', bytes: zip.length, sha256: sha256Hex(zip) });
};

describe('checking a riwaya pack', () => {
  it('unpacks the pack the app expects', () => {
    ship(good);
    const out = unpack('warsh', good);
    expect([...out.keys()].sort()).toEqual(['KFGQPC Warsh V30.ttf', 'manifest.json', 'mushaf.json', 'suras.json']);
  });

  it('refuses a pack whose bytes differ from the list the app ships', () => {
    ship(good);
    const changed = good.slice();
    changed[changed.length - 1] ^= 1;
    expect(() => unpack('warsh', changed)).toThrow('checksum');
  });

  it('refuses a file that differs from the manifest, even inside a listed pack', () => {
    const tampered = storedZip({ ...files, 'mushaf.json': enc('[]'), 'manifest.json': manifest() });
    ship(tampered);
    expect(() => unpack('warsh', tampered)).toThrow('checksum');
  });

  it('refuses a pack made for another riwaya or another font', () => {
    const other = storedZip({ ...files, 'manifest.json': manifest({ id: 'qalun' }) });
    ship(other);
    expect(() => unpack('warsh', other)).toThrow('broken');
    const font = storedZip({ ...files, 'manifest.json': manifest({ font: 'Other.ttf' }) });
    ship(font);
    expect(() => unpack('warsh', font)).toThrow('broken');
  });
});
