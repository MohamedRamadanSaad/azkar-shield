/**
 * Design tokens. Screens read colours from `useTokens()` (theme + light/dark),
 * never from hard-coded values, so every theme and dark mode apply everywhere.
 * Gold (the shield) and sapphire (the gems) are brand colours and never change.
 */
import { StyleSheet } from 'react-native';
import { DESIGN } from '../domain/design';
import type { Appearance, SessionKind } from '../domain/types';
import { themeById, type AccentSet } from './themes';

export const FONTS = {
  regular: 'IBMPlexSansArabic_400Regular',
  medium: 'IBMPlexSansArabic_500Medium',
  semibold: 'IBMPlexSansArabic_600SemiBold',
  bold: 'IBMPlexSansArabic_700Bold',
  quran: 'Amiri_400Regular',
  quranBold: 'Amiri_700Bold',
  /** The King Fahd Complex's Hafs font: the mushaf pages and the ayah text. */
  mushaf: 'KFGQPCHafs',
  /** Urdu reading texts (meanings, hadith, adhkar): the script Urdu readers know. The interface keeps the Naskh font. */
  nastaliq: 'NotoNastaliqUrdu_400Regular',
} as const;

/**
 * Lays an Urdu reading text in Nastaliq: its words slope down, so a line needs about twice its size.
 * Spread after a text's own style; for the other languages it changes nothing.
 */
export const nastaliq = (lang: string, size = 15) => (lang === 'ur' ? ({ fontFamily: FONTS.nastaliq, fontSize: size, lineHeight: Math.round(size * 2.15), writingDirection: 'rtl' } as const) : null);

export const GOLD = {
  light: '#F6DC8C',
  base: '#E9C35A',
  deep: '#C8941E',
  ink: '#2E2106',
} as const;

/** Colours a component needs; built from the active theme. */
export interface Palette {
  bg: string;
  card: string;
  ink: string;
  muted: string;
  track: string;
  accent: string;
  onAccent: string;
  chip: string;
  chipInk: string;
  medalOff: { fill: string; stroke: string; ink: string };
}

export interface Tokens extends Palette {
  mode: Appearance;
  cardAlt: string;
  /** The Hijri year wherever a date is shown: green in every theme. */
  hijriYear: string;
  line: string;
  accentSoft: string;
  tabActiveBg: string;
  highlightRow: string;
  /** Card shadow colour (soft cards). */
  shadow: string;
  /** Background behind the shield/medallion showcase. */
  showcase: string;
  /**
   * Colours that stand for each session in the stats: morning is gold like the
   * shield, evening is night black, which turns moon silver in dark mode so it
   * still shows on a dark background. `on*` is text drawn over that colour.
   */
  sessionFill: { m: string; e: string; onM: string; onE: string };
  /** The theme's second colour for this appearance, used by the evening azkar. */
  evening: AccentSet;
}

export const SESSION_FILL = {
  light: { m: '#E9C35A', e: '#1E2330', onM: '#2E2106', onE: '#FFFFFF' },
  dark: { m: '#E9C35A', e: '#C9D2E3', onM: '#2E2106', onE: '#141B2B' },
} as const;

const MEDAL_OFF_LIGHT = { fill: '#E6ECE9', stroke: '#C3CEC9', ink: '#6F8079' };
const MEDAL_OFF_DARK = { fill: 'rgba(255,255,255,0.06)', stroke: 'rgba(255,255,255,0.24)', ink: 'rgba(255,255,255,0.5)' };

/**
 * The Hijri year stands out in green in every theme (Mohamed, from 1.0.45: «السنة الهجرية
 * بالأخضر»). It was the theme's accent, which in the navy default is almost the ink colour.
 */
export const HIJRI_YEAR: Record<Appearance, string> = { light: '#0B6E4F', dark: '#3FBF8F' };

export function tokensFor(themeId: string, mode: Appearance): Tokens {
  const theme = themeById(themeId);
  const dark = mode === 'dark';
  const c = dark ? theme.dark : theme.light;
  return {
    mode,
    bg: c.bg,
    card: c.card,
    cardAlt: c.cardAlt,
    ink: c.ink,
    muted: c.muted,
    track: c.line,
    line: c.line,
    accent: c.accent,
    onAccent: c.onAccent,
    accentSoft: c.accentSoft,
    chip: c.accentSoft,
    chipInk: dark ? c.ink : c.accent,
    tabActiveBg: c.tabActiveBg,
    highlightRow: c.highlightRow,
    medalOff: dark ? MEDAL_OFF_DARK : MEDAL_OFF_LIGHT,
    shadow: dark ? '#000000' : '#0B1F17',
    showcase: '#141B2B',
    sessionFill: SESSION_FILL[mode],
    evening: theme.evening[mode],
    hijriYear: HIJRI_YEAR[mode],
  };
}

/** The evening azkar keep their night look (navy and gold) in every theme. */
export const NIGHT: Palette = {
  bg: '#0E1626',
  card: '#172236',
  ink: '#EEF1F6',
  muted: '#A9B4C6',
  track: '#24324B',
  accent: '#E0A93B',
  onAccent: '#1A1205',
  chip: '#24324B',
  chipInk: '#F0C873',
  medalOff: MEDAL_OFF_DARK,
};

/**
 * Palette for an azkar session. Surfaces always follow the app's appearance
 * (the dark-mode switch changes every screen, the tab bar included); the
 * evening swaps the accent for the theme's second colour (lavender in the
 * default emerald theme) so the session is still recognisable.
 */
export function sessionPalette(kind: SessionKind, tokens: Tokens): Palette {
  return kind === 'e' ? { ...tokens, ...tokens.evening } : tokens;
}

/**
 * Blend two `#RRGGBB` colours: `t` = 0 gives `a`, 1 gives `b`. Used for quiet
 * in-between tones (outlines, faded text) that follow every theme.
 */
export function mix(a: string, b: string, t: number): string {
  const ch = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  let out = '#';
  for (let i = 0; i < 3; i += 1) out += Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t).toString(16).padStart(2, '0');
  return out.toUpperCase();
}

/** WCAG 2.x relative luminance of a `#RRGGBB` colour (0 = black, 1 = white). */
export function luminance(hex: string): number {
  const lin = (i: number) => {
    const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(0) + 0.7152 * lin(1) + 0.0722 * lin(2);
}

/** WCAG contrast ratio between two `#RRGGBB` colours, from 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** The two inks allowed on a coloured button: plain white and near-black. */
export const INK = { white: '#FFFFFF', black: '#121212' } as const;

/**
 * Text colour for a coloured fill: white or near-black, whichever has the
 * higher contrast. Every theme's `onAccent` is exactly this value.
 */
/**
 * Text colour for a coloured surface. The owner's rule: white on any dark or
 * mid-tone colour; near-black only on light colours. White is used whenever it
 * reaches 3:1 (the level for large/bold text and UI); otherwise near-black.
 */
export const WHITE_TEXT_MIN = 3;
export function readableOn(bg: string): string {
  return contrastRatio(INK.white, bg) >= WHITE_TEXT_MIN ? INK.white : INK.black;
}

export const RADIUS = { card: DESIGN.radius.card, control: DESIGN.radius.control, pill: 999 } as const;
export const MIN_TOUCH = 44;

/** Soft elevated card: rounded, a faint shadow, no hard border. */
export function softCard(t: Tokens, radius: number = RADIUS.card) {
  if (DESIGN.flat)
    return {
      backgroundColor: t.card,
      borderRadius: radius,
      borderWidth: DESIGN.cardBorder ? 1 : StyleSheet.hairlineWidth,
      borderColor: t.line,
    } as const;
  return {
    backgroundColor: t.card,
    borderRadius: radius,
    shadowColor: t.shadow,
    shadowOpacity: t.mode === 'dark' ? 0.35 : 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: t.mode === 'dark' ? 2 : 3,
  } as const;
}
