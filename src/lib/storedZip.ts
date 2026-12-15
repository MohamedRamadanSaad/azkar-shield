/**
 * Reads a zip whose files are stored, not compressed — the form pack-riwayat.py
 * writes the riwaya packs in — so the app needs no unzip library. Anything else
 * (a compressed entry, a cut file) is refused, never guessed at.
 */
export function readStoredZip(zip: Uint8Array): Map<string, Uint8Array> {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const files = new Map<string, Uint8Array>();
  const utf8 = new TextDecoder('utf-8');
  let at = 0;
  while (at + 30 <= zip.length && view.getUint32(at, true) === 0x04034b50) {
    const flags = view.getUint16(at + 6, true);
    const method = view.getUint16(at + 8, true);
    const size = view.getUint32(at + 18, true);
    const stored = view.getUint32(at + 22, true);
    const nameLen = view.getUint16(at + 26, true);
    const extraLen = view.getUint16(at + 28, true);
    if (method !== 0 || size !== stored || flags & 0x08) throw new Error('riwaya pack: only stored files with their sizes are read');
    const name = utf8.decode(zip.subarray(at + 30, at + 30 + nameLen));
    const start = at + 30 + nameLen + extraLen;
    if (start + size > zip.length) throw new Error('riwaya pack: cut short');
    files.set(name, zip.slice(start, start + size));
    at = start + size;
  }
  if (!files.size) throw new Error('riwaya pack: not a zip');
  return files;
}
