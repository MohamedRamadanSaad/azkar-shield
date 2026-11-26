/**
 * A surah recited from its start opens with the basmala. It is shown on its
 * own centred line above the surah, as in the mushaf.
 */
export const BASMALA = 'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ';

export function splitBasmala(text: string): { basmala: string | null; rest: string } {
  if (!text.startsWith(BASMALA)) return { basmala: null, rest: text };
  const rest = text.slice(BASMALA.length).replace(/^[\s۝]+/, '');
  return rest ? { basmala: BASMALA, rest } : { basmala: null, rest: text };
}
