/**
 * Design tokens. Screens read colours from `useTokens()` (theme + light/dark),
 * never from hard-coded values, so every theme and dark mode apply everywhere.
 * Gold (the shield) and sapphire (the gems) are brand colours and never change.
 */
import type { Appearance, SessionKind } from '../domain/types';
import { themeColors } from './themes';

export const FONTS = {
  regular: 'IBMPlexSansArabic_400Regular',
  medium: 'IBMPlexSansArabic_500Medium',
  semibold: 'IBMPlexSansArabic_600SemiBold',
  bold: 'IBMPlexSansArabic_700Bold',
  quran: 'Amiri_400Regular',
  quranBold: 'Amiri_700Bold',
} as const;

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
}

export const SESSION_FILL = {
  light: { m: '#E9C35A', e: '#1E2330', onM: '#2E2106', onE: '#FFFFFF' },
  dark: { m: '#E9C35A', e: '#C9D2E3', onM: '#2E2106', onE: '#141B2B' },
} as const;

const MEDAL_OFF_LIGHT = { fill: '#E6ECE9', stroke: '#C3CEC9', ink: '#6F8079' };
const MEDAL_OFF_DARK = { fill: 'rgba(255,255,255,0.06)', stroke: 'rgba(255,255,255,0.24)', ink: 'rgba(255,255,255,0.5)' };

export function tokensFor(themeId: string, mode: Appearance): Tokens {
  const c = themeColors(themeId, mode);
  const dark = mode === 'dark';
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
 * evening only swaps the accent to its gold so the session is still
 * recognisable. The light gold is deep enough for gold text on white.
 */
export const EVENING_ACCENT = {
  light: { accent: '#B7801A', onAccent: '#1A1205', chip: '#F7EDD5', chipInk: '#7A5410' },
  dark: { accent: '#E0A93B', onAccent: '#1A1205', chip: '#3A3220', chipInk: '#F0C873' },
} as const;

export function sessionPalette(kind: SessionKind, tokens: Tokens): Palette {
  return kind === 'e' ? { ...tokens, ...EVENING_ACCENT[tokens.mode] } : tokens;
}

/** Kept for components that render on the dark showcase (home shield card, widgets). */
export const SHOWCASE: Palette = NIGHT;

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

export const RADIUS = { card: 24, control: 14, pill: 999 } as const;
export const MIN_TOUCH = 44;

/** Soft elevated card: rounded, a faint shadow, no hard border. */
export function softCard(t: Tokens, radius: number = RADIUS.card) {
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
