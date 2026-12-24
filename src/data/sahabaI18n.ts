/**
 * The companions' stories (sahaba.ts) in the app's language. The Arabic name stays the key the
 * server keeps; what is shown comes from here. A source is put together from its known parts.
 */
import { toWesternDigits } from '../domain/arabic';
import type { Lang } from '../domain/types';
import { SAHABA, type Sahabi } from './sahaba';
import { SAHABA_DE } from './sahaba.de';
import { SAHABA_EN } from './sahaba.en';
import { SAHABA_FR } from './sahaba.fr';
import { SAHABA_PT } from './sahaba.pt';

export type SahabiText = Pick<Sahabi, 'name' | 'title' | 'story' | 'source'>;
type Other = Exclude<Lang, 'ar'>;

const STORIES = { en: SAHABA_EN, fr: SAHABA_FR, de: SAHABA_DE, pt: SAHABA_PT };

/** Longer parts first: a part may hold a shorter one. */
const PARTS: readonly (readonly [ar: string, words: Record<Other, string>])[] = [
  ['رواه البخاري معلّقًا', { en: 'Narrated by al-Bukhari without its full chain', fr: 'Rapporté par al-Bukhari sans chaîne complète', de: 'Überliefert von al-Bukhari ohne volle Kette', pt: 'Relatado por al-Bukhari sem a cadeia completa' }],
  ['رواه أبو داود والنسائي، وهو صحيح', { en: 'Narrated by Abu Dawud and an-Nasa’i, authentic', fr: 'Rapporté par Abu Dawud et an-Nasa’i, authentique', de: 'Überliefert von Abu Dawud und an-Nasa’i, authentisch', pt: 'Relatado por Abu Dawud e an-Nasa’i, autêntico' }],
  ['رواه الترمذي، وصححه الألباني', { en: 'Narrated by at-Tirmidhi, graded authentic by al-Albani', fr: 'Rapporté par at-Tirmidhi, jugé authentique par al-Albani', de: 'Überliefert von at-Tirmidhi, von al-Albani als authentisch eingestuft', pt: 'Relatado por at-Tirmidhi, considerado autêntico por al-Albani' }],
  ['السلسلة الصحيحة للألباني', { en: 'As-Silsilah as-Sahihah by al-Albani', fr: 'As-Silsila as-Sahiha d’al-Albani', de: 'As-Silsila as-Sahiha von al-Albani', pt: 'As-Silsila as-Sahiha de al-Albani' }],
  ['وأصله في صحيح مسلم', { en: 'its basis is in Sahih Muslim', fr: 'son fondement est dans Sahih Muslim', de: 'im Kern in Sahih Muslim', pt: 'a sua base está em Sahih Muslim' }],
  ['وقال: حسن صحيح', { en: 'who graded it good and authentic', fr: 'qui l’a jugé bon et authentique', de: 'von ihm als gut und authentisch eingestuft', pt: 'que o considerou bom e autêntico' }],
  ['سنن أبي داود', { en: 'Sunan Abi Dawud', fr: 'Sunan Abi Dawud', de: 'Sunan Abi Dawud', pt: 'Sunan Abi Dawud' }],
  ['سنن الترمذي', { en: 'Sunan at-Tirmidhi', fr: 'Sunan at-Tirmidhi', de: 'Sunan at-Tirmidhi', pt: 'Sunan at-Tirmidhi' }],
  ['صحيح البخاري', { en: 'Sahih al-Bukhari', fr: 'Sahih al-Bukhari', de: 'Sahih al-Bukhari', pt: 'Sahih al-Bukhari' }],
  ['صحيح مسلم', { en: 'Sahih Muslim', fr: 'Sahih Muslim', de: 'Sahih Muslim', pt: 'Sahih Muslim' }],
  ['رواه البخاري', { en: 'Narrated by al-Bukhari', fr: 'Rapporté par al-Bukhari', de: 'Überliefert von al-Bukhari', pt: 'Relatado por al-Bukhari' }],
  ['متفق عليه', { en: 'Al-Bukhari and Muslim', fr: 'Al-Bukhari et Muslim', de: 'Al-Bukhari und Muslim', pt: 'Al-Bukhari e Muslim' }],
];

export function sahabiIn(x: Sahabi, lang: Lang): SahabiText {
  if (lang === 'ar') return x;
  const [name, title, story] = STORIES[lang][SAHABA.indexOf(x)];
  const source = PARTS.reduce((s, [ar, words]) => s.replace(ar, words[lang]), x.source);
  return { name, title, story, source: toWesternDigits(source).replace(/،/g, ',') };
}

/** «أبو بكر الصديق رضي الله عنه», and “Abu Bakr as-Siddiq, may Allah be pleased with him”. */
export const withRad = (name: string, rad: string, lang: Lang): string => `${name}${lang === 'ar' ? ' ' : ', '}${rad}`;

/** The companion the server names, in the app's language; a name we do not know stays as it is. */
export function sahabiName(name: string, lang: Lang): string {
  const x = SAHABA.find((s) => s.name === name);
  return x ? sahabiIn(x, lang).name : name;
}
