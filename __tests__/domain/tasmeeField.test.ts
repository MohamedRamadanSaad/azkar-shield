import { gOf, type TasmeeEvent, type WordAt } from '../../src/domain/tasmee';
import { replayStep, startReplay } from '../../src/domain/tasmeeReplay';
import field from './fixtures/tasmee-field-baqara-1-5.json';

/**
 * A real tasmee from the phone (Mohamed, 20 Dec 23:04, build 234): al-Baqara 1–5, the engine's events as
 * it gave them, by the recording's time. He wrote «يوقنون ويؤمنون برضو لسه مظبطتش»; on this recording
 * both listeners (lite and full) hear 2:4's last word as «يُوقِنُونَ» (a qaf, with its closure), not
 * «يُؤْمِنُونَ», so the page is right to follow it with no note. Kept so a rule for near words never
 * turns a rightly read «يوقنون» into «كلمة مختلفة».
 */
const BAQARA = gOf(2, 1);
const texts = field.baqara as Record<string, string[]>;
const wordsOf = (g: number) => (g >= BAQARA && g <= BAQARA + 4 ? texts[String(g - BAQARA + 1)].length : 10);
const textOf = (w: WordAt) => (w.g >= BAQARA && w.g <= BAQARA + 4 ? texts[String(w.g - BAQARA + 1)][w.w] : undefined);

describe('a real recitation of al-Baqara 1–5 (20 Dec)', () => {
  it('follows to the last word with no note and no stop, «يُوقِنُونَ» included', () => {
    let s = startReplay(BAQARA, BAQARA + 4);
    let stopped = false;
    for (const [ms, events] of field.batches as [number, TasmeeEvent[]][]) {
      s = replayStep(s, events, ms, wordsOf, false, textOf).state;
      if (s.live.hold) stopped = true;
    }
    expect(stopped).toBe(false);
    expect([...s.live.notes.values()]).toEqual([]);
    expect(s.live.furthest).toEqual({ g: BAQARA + 4, w: 7 });
    // «يُوقِنُونَ» (2:4, the page's word 11) was reached in its place, before 2:5.
    expect(s.timeline.some(([, g, w]) => g === BAQARA + 3 && w === 11)).toBe(true);
  });
});
