/** Design tokens taken from the approved prototype. */
import type { SessionKind } from '../domain/types';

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

export const PALETTES: Record<SessionKind, Palette> = {
  m: {
    bg: '#F3F6F4',
    card: '#FFFFFF',
    ink: '#10231D',
    muted: '#4A5B55',
    track: '#DFE7E3',
    accent: '#0B6E4F',
    onAccent: '#FFFFFF',
    chip: '#E3F1EB',
    chipInk: '#0B5A41',
    medalOff: { fill: '#E6ECE9', stroke: '#C3CEC9', ink: '#6F8079' },
  },
  e: {
    bg: '#0E1626',
    card: '#172236',
    ink: '#EEF1F6',
    muted: '#A9B4C6',
    track: '#24324B',
    accent: '#E0A93B',
    onAccent: '#1A1205',
    chip: '#24324B',
    chipInk: '#F0C873',
    medalOff: { fill: 'rgba(255,255,255,0.06)', stroke: 'rgba(255,255,255,0.24)', ink: 'rgba(255,255,255,0.5)' },
  },
};

export const RADIUS = { card: 24, control: 14, pill: 999 } as const;
export const MIN_TOUCH = 44;
