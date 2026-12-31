/**
 * The vowels of a dhikr the user typed plain, from the site's own service (an open model, CATT, on the server of
 * «سبيل المؤمنين»). The words go there only when he asks, and are not kept. The model may be wrong in a word, so what
 * comes back is always shown to him to read and correct.
 */
export const TASHKEEL_URL = 'https://sabil-elmomneen.org/api/tashkeel';
const WAIT_MS = 15000;
export const TASHKEEL_MAX = 600;

const letters = (s: string): string => s.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u0640]/g, '').replace(/\s+/g, ' ').trim();

/** Long texts go in pieces of whole words, one after another. */
const pieces = (plain: string): string[] => {
  const out: string[] = [];
  for (const word of plain.split(' ')) {
    const last = out[out.length - 1];
    if (last !== undefined && last.length + 1 + word.length <= TASHKEEL_MAX) out[out.length - 1] = `${last} ${word}`;
    else out.push(word);
  }
  return out;
};

/** The same words with their vowels, or null: no answer, or words that are not the ones sent. */
export async function vowelled(text: string, get: typeof fetch = fetch): Promise<string | null> {
  const plain = letters(text);
  if (!plain) return null;
  const stop = new AbortController();
  const clock = setTimeout(() => stop.abort(), WAIT_MS);
  try {
    const got: string[] = [];
    for (const part of pieces(plain)) {
      const r = await get(TASHKEEL_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: part }), signal: stop.signal });
      if (!r.ok) return null;
      const said = ((await r.json()) as { text?: unknown }).text;
      if (typeof said !== 'string' || letters(said) !== part) return null;
      got.push(said.trim());
    }
    return got.join(' ');
  } catch {
    return null;
  } finally {
    clearTimeout(clock);
  }
}
