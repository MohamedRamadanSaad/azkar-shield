/** «مكتبة المواقع الإسلامية»: finding a site and keeping the saved ones. Pure. */
import { KUNUZ, type KunuzSection, type KunuzSite } from '../data/kunuz';

export interface KunuzHit extends KunuzSite {
  readonly section: KunuzSection;
}

/** Every site with its section, in the page's order. */
export const KUNUZ_ALL: readonly KunuzHit[] = KUNUZ.flatMap((section) => section.sites.map((s) => ({ ...s, section })));
const BY_AT = new Map(KUNUZ_ALL.map((s) => [s.at, s]));

export const kunuzUrl = (site: KunuzSite): string => `https://${site.at}`;
/** The host alone, as shown under the name. */
export const kunuzHost = (site: KunuzSite): string => site.at.split(/[/?#]/)[0].replace(/^www\./, '');

/** Letters written the same way whatever the hamza, the taa marbuta or the vowel marks. */
export const foldArabic = (s: string): string =>
  s
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .toLowerCase()
    .trim();

/** The sites whose name, address or section has every word typed. */
export function searchKunuz(query: string, sectionName: (s: KunuzSection) => string): KunuzHit[] {
  const words = foldArabic(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return KUNUZ_ALL.filter((s) => {
    const text = foldArabic(`${s.name} ${s.at} ${sectionName(s.section)}`);
    return words.every((w) => text.includes(w));
  });
}

/** Saved sites as stored: known addresses only, each once, oldest first. */
export function cleanKunuz(raw: unknown): string[] {
  return Array.isArray(raw) ? [...new Set(raw.filter((x): x is string => typeof x === 'string' && BY_AT.has(x)))] : [];
}
export const savedKunuz = (saved: readonly string[]): KunuzHit[] => saved.map((x) => BY_AT.get(x)).filter((x): x is KunuzHit => !!x);
