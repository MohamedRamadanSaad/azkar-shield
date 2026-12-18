/**
 * The phrases the engine sets aside, said around a recitation and not counted as an addition
 * (Islamic review, 18 Dec): the engine's own (isti'adha, takbir, the prayer's words, amin) and
 * three more, set aside silently, with no word about them in the app:
 *   «صَدَقَ ٱللَّهُ ٱلْعَظِيمُ»;
 *   «أَعُوذُ بِٱللَّهِ ٱلسَّمِيعِ ٱلْعَلِيمِ مِنَ ٱلشَّيْطَـٰنِ ٱلرَّجِيمِ»;
 *   «لَآ إِلَـٰهَ إِلَّا ٱللَّهُ وَٱللَّهُ أَكْبَرُ».
 * Their sounds are written in the engine's own symbols (its reference inventory, kept as they are),
 * joined from its reference words: صَدَقَ ٱللَّهُ (3:95), ٱلْعَظِيمُ (2:255), ٱلسَّمِيعُ ٱلْعَلِيمُ
 * (2:127), لَآ إِلَـٰهَ إِلَّا ٱللَّهُ وَٱللَّهُ (47:19) and the engine's isti'adha and takbir. The
 * tests check each symbol against the inventory.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const BASE = require('@tilawa/core/assets/phrases-v1.json') as { version: string; phrases: { name: string; text: string; p: string }[] };

export const EXTRA_PHRASES: readonly { name: string; text: string; p: string }[] = [
  { name: 'sadaqa', text: 'صَدَقَ ٱللَّهُ ٱلْعَظِيمُ', p: 'صaدaقaلAهuلعaظIم' },
  { name: 'istiadha_samee', text: 'أَعُوذُ بِٱللَّهِ ٱلسَّمِيعِ ٱلْعَلِيمِ مِنَ ٱلشَّيْطَـٰنِ ٱلرَّجِيمِ', p: 'ءaعUذuبiلAهiسaمIعiلعaلIمiمiنaشaيطAنiرaجIم' },
  { name: 'tahlil_takbir', text: 'لَآ إِلَـٰهَ إِلَّا ٱللَّهُ وَٱللَّهُ أَكْبَرُ', p: 'لAءiلAهaءiلaلAهuوaلAهuءaكبaر' },
];

export const TASMEE_PHRASES = { version: `${BASE.version}+muslim-shield-1`, phrases: [...BASE.phrases, ...EXTRA_PHRASES] };
