/**
 * Reward icons: one 24x24 stroke path per reward (ثواب), drawn inside an
 * eight-point star medallion. "dawn" switches between sunrise and moonrise.
 * The blue sapphire marks the essential azkar.
 */
import type { IconKey, SessionKind } from '../domain/types';

/** Eight-point star medallion, viewBox 0 0 40 40. */
export const STAR_PATH =
  'M20 2 L25.2 7.4 L32.7 7.3 L32.6 14.8 L38 20 L32.6 25.2 L32.7 32.7 L25.2 32.6 L20 38 L14.8 32.6 L7.3 32.7 L7.4 25.2 L2 20 L7.4 14.8 L7.3 7.3 L14.8 7.4 Z';

/** Faceted sapphire, viewBox 0 0 24 24: outline, then the facet lines. */
export const GEM_OUTLINE = 'M12 21 3 8.5 7 3h10l4 5.5z';
export const GEM_FACETS = 'M3 8.5h18M8.5 3 12 8.5 15.5 3M7.5 8.5 12 21l4.5-12.5';
/** Short rays around the gem for the glow. */
export const GEM_RAYS = 'M12 0.5v1.5M3.2 2.6l1.1 1.1M20.8 2.6l-1.1 1.1M0.5 12h1.5M22 12h1.5';

export const SAPPHIRE = { light: '#BFDBFF', base: '#2F7BFF', deep: '#0B3FB3', glow: '#5AA2FF' } as const;

const DAWN_MORNING = 'M2 18h20M5 18a7 7 0 0 1 14 0M12 3v3M4.2 8.2l2 2M19.8 8.2l-2 2M8 22h8';
const DAWN_EVENING = 'M2 18h20M16 18a6 6 0 1 1-8.5-5.5A5 5 0 0 0 16 18zM18 4v3M16.5 5.5h3M8 22h8';

const PATHS: Record<Exclude<IconKey, 'dawn'>, string> = {
  // A house under protection: no devil comes near it.
  house: 'M3 11 12 3l9 8M5 9.5V21h14V9.5M10 21v-5a2 2 0 0 1 4 0v5M12 9.5l.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2-1.4-1.4 2-.3z',
  // A guardian from Allah: shield with a star.
  guardian: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM12 7.5l1.3 2.7 3 .4-2.2 2.1.5 3-2.6-1.4-2.6 1.4.5-3-2.2-2.1 3-.4z',
  // A treasure beneath the Throne.
  treasure: 'M3 10h18v10H3zM3 10a9 5 0 0 1 18 0M3 14h18M11 13h2v3h-2zM8 4l1 2M16 4l-1 2M12 2.5v2',
  // A third of the Quran.
  third: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 12V3M12 12l7.8 4.5M12 12l-7.8 4.5',
  // Sufficient against everything: shield with a crescent.
  muawwidhat: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM14.5 8.5a4 4 0 1 0 0 6.5 3.2 3.2 0 0 1 0-6.5z',
  // Life and resurrection.
  hourglass: 'M6 2h12M6 22h12M7 2v3a5 5 0 0 0 10 0V2M7 22v-3a5 5 0 0 1 10 0v3M12 10v4',
  // The gate of Paradise.
  gate: 'M5 21V10a7 7 0 0 1 14 0v11M3 21h18M9 21v-6a3 3 0 0 1 6 0v6M12 5v2',
  // Freed from the Fire: a broken chain.
  chain: 'M9 15l-2 2a3 3 0 0 1-4-4l2-2M15 9l2-2a3 3 0 0 1 4 4l-2 2M8 8 6 5M16 16l2 3M10 6V3M14 18v3',
  // Gratitude for the day's blessings.
  gift: 'M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8S10.5 3 8 3.5 7 8 12 8zM12 8s1.5-5 4-4.5S17 8 12 8z',
  // Covering and well-being: a drawn curtain.
  curtain: 'M3 3h18M5 3v18M19 3v18M5 3c0 6 3 9 7 9M19 3c0 6-3 9-7 9M5 21h4M15 21h4',
  // Relief from worry: sun breaking through a cloud.
  relief: 'M12 2v2M5 5l1.4 1.4M19 5l-1.4 1.4M8 9a4 4 0 0 1 8 0M6.5 20h10a4 4 0 0 0 0-8 5 5 0 0 0-9.6 1.5A3.3 3.3 0 0 0 6.5 20z',
  // Reliance on Allah.
  anchor: 'M12 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 8v14M5 12H2a10 10 0 0 0 20 0h-3',
  // Health of body, hearing and sight.
  pulse: 'M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 12 5.5 5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7zM3.5 12h4l1.5-3 3 6 1.5-3h7',
  // Allah suffices for what worries you: a firm mountain.
  mountain: 'M2 20 9 7l4 6 3-4 6 11zM9 7l2 3M16 9l1.5 2',
  // Guarded from every side.
  umbrella: 'M12 3a10 10 0 0 1 10 9H2a10 10 0 0 1 10-9zM12 12v7a2 2 0 0 0 4 0M12 1v2',
  // Knower of the unseen and the seen.
  unseen: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 3v18M12 7.5h4.5M12 12h7M12 16.5h4.5',
  // Safe from sudden calamity: a blocked lightning bolt.
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7l1-8zM3 3l18 18',
  // Allah will please him on the Day of Judgement.
  crescent: 'M14 3.5A9 9 0 1 0 20.5 15 7 7 0 0 1 14 3.5zM18.5 5l.7 1.6 1.7.2-1.3 1.1.4 1.7-1.5-.9-1.5.9.4-1.7-1.3-1.1 1.7-.2z',
  // Seeking help: a lifebuoy.
  lifebuoy: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.9 4.9l4.3 4.3M14.8 14.8l4.3 4.3M14.8 9.2l4.3-4.3M4.9 19.1l4.3-4.3',
  // The natural disposition (fitra).
  seedling: 'M12 21v-9M12 12C12 7 8.5 5 4 5c0 5 3.5 7 8 7zM12 10c0-4 3-6 7-6 0 4-3 6-7 6zM7 21h10',
  // Opening and victory of the day.
  key: 'M8 15a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 11h10M18 11v4M21 11v3',
  // A fortress against every evil.
  fortress: 'M3 21h18M4 21V8h3v2h2V8h2v2h2V8h2v2h2V8h3v13M10 21v-4a2 2 0 0 1 4 0v4',
  // Safe from night terrors.
  nightshield: 'M20 14.5A8 8 0 1 1 9.5 4 6.5 6.5 0 0 0 20 14.5zM17 2.5v3M15.5 4h3M20.5 8v2M19.5 9h2',
  // Protection from the evil eye.
  eyeshield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM7.5 11s1.8-3 4.5-3 4.5 3 4.5 3-1.8 3-4.5 3-4.5-3-4.5-3zM12 10.2v1.6',
  // Beneficial knowledge and good provision.
  lamp: 'M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z',
  // A praise the recording angels could not write.
  quill: 'M20 4c-6 0-11 4-13 11l-2 5 5-2c7-2 11-7 11-13zM5 20l8-8M14 7l3 3',
  // Heavier on the scale than a morning of remembrance.
  scale: 'M12 3v18M8 21h8M5 7h14M5 7 2 13a3 3 0 0 0 6 0zM19 7l-3 6a3 3 0 0 0 6 0z',
  // The Prophet's intercession.
  dome: 'M4 21h16M5 21v-6M19 21v-6M5 15c0-5 3-8 7-9 4 1 7 4 7 9zM12 6V2.5M9 21v-3a3 3 0 0 1 6 0v3',
  // Sins wiped away even if like the foam of the sea.
  waves: 'M2 8c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 13c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 18c2-2 4-2 6 0s4 2 6 0 4-2 6 0',
  // Like freeing ten souls: Tawhid.
  // The opening: a mihrab arch, where the remembrance begins.
  opening: 'M6 21V11a6 6 0 0 1 12 0v10M3 21h18M9.5 21v-5.5a2.5 2.5 0 0 1 5 0V21M12 2.5v1.5',
  unity: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
};

/** The reward each icon stands for — shown under the zikr title. */
export const ICON_NAMES: Record<IconKey, string> = {
  house: 'بيت محفوظ',
  guardian: 'حافظ من الله',
  treasure: 'كنز تحت العرش',
  third: 'ثلث القرآن',
  muawwidhat: 'الكفاية من كل شيء',
  dawn: 'الإصباح والإمساء',
  hourglass: 'الحياة والنشور',
  gate: 'باب الجنة',
  chain: 'العتق من النار',
  gift: 'شكر النعمة',
  curtain: 'الستر والعافية',
  relief: 'تفريج الهم',
  anchor: 'التوكل',
  pulse: 'عافية البدن',
  mountain: 'كفاية الهم',
  umbrella: 'الحفظ من كل جهة',
  unseen: 'الغيب والشهادة',
  bolt: 'الأمان من فجأة البلاء',
  crescent: 'رضا الله',
  lifebuoy: 'الاستغاثة',
  seedling: 'الفطرة',
  key: 'الفتح والنصر',
  fortress: 'الحصن من كل شر',
  nightshield: 'الأمان من الفزع',
  eyeshield: 'الحماية من العين',
  lamp: 'العلم والرزق',
  quill: 'حمدٌ يحيّر الكتبة',
  scale: 'ثقل الميزان',
  dome: 'الشفاعة',
  waves: 'محو الخطايا',
  unity: 'عتق عشر رقاب',
  opening: 'حمد الله والصلاة على نبيه ﷺ',
};

export const ICON_KEYS = Object.keys(ICON_NAMES) as IconKey[];

export function iconPath(icon: IconKey, kind: SessionKind): string {
  if (icon === 'dawn') return kind === 'e' ? DAWN_EVENING : DAWN_MORNING;
  return PATHS[icon];
}
