/** Colour themes proposed by the design review (contrast-checked to WCAG AA/AAA). */
import type { Appearance } from '../domain/types';

export interface ThemeColors {
  readonly bg: string;
  readonly card: string;
  readonly cardAlt: string;
  readonly ink: string;
  readonly muted: string;
  readonly line: string;
  readonly accent: string;
  readonly onAccent: string;
  readonly accentSoft: string;
  readonly tabActiveBg: string;
  readonly highlightRow: string;
}

export interface AppTheme {
  readonly id: string;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly swatch: readonly [string, string, string];
  readonly light: ThemeColors;
  readonly dark: ThemeColors;
}

export const THEMES: readonly AppTheme[] = [
  {
    id: "emerald",
    nameAr: "زمرّد",
    nameEn: "Emerald",
    swatch: [
      "#0B6E4F",
      "#C8B68A",
      "#EEF5F1"
    ],
    light: {
      bg: "#F4F8F5",
      card: "#FFFFFF",
      cardAlt: "#EAF2EC",
      ink: "#10241C",
      muted: "#4A5E55",
      line: "#D5E2DA",
      accent: "#0B6E4F",
      onAccent: "#FFFFFF",
      accentSoft: "#DCEFE5",
      tabActiveBg: "#D3EBDF",
      highlightRow: "#D9EEE2"
    },
    dark: {
      bg: "#0A1512",
      card: "#12211C",
      cardAlt: "#172A24",
      ink: "#E8F2EC",
      muted: "#A3B8AE",
      line: "#24372F",
      accent: "#3FBF8F",
      onAccent: "#04140E",
      accentSoft: "#173A2D",
      tabActiveBg: "#1D4636",
      highlightRow: "#1A3A2E"
    }
  },
  {
    id: "teal-sand",
    nameAr: "فيروز ورمل",
    nameEn: "Teal & Sand",
    swatch: [
      "#0E6670",
      "#CFB48A",
      "#F6F1E7"
    ],
    light: {
      bg: "#F8F4EC",
      card: "#FFFDF8",
      cardAlt: "#F1EADC",
      ink: "#13262A",
      muted: "#4D5F62",
      line: "#E2D8C6",
      accent: "#0E6670",
      onAccent: "#FFFFFF",
      accentSoft: "#DCEDEE",
      tabActiveBg: "#D5E9EA",
      highlightRow: "#E0EEEC"
    },
    dark: {
      bg: "#0B1517",
      card: "#132124",
      cardAlt: "#1A2A2C",
      ink: "#EAF1F0",
      muted: "#A6B9BA",
      line: "#26373A",
      accent: "#4CC2CC",
      onAccent: "#04191C",
      accentSoft: "#153A3E",
      tabActiveBg: "#1B464B",
      highlightRow: "#193C40"
    }
  },
  {
    id: "navy-ivory",
    nameAr: "كحلي وعاجي",
    nameEn: "Navy & Ivory",
    swatch: [
      "#1E3A66",
      "#B9A27A",
      "#F8F5EE"
    ],
    light: {
      bg: "#F8F6F0",
      card: "#FFFFFF",
      cardAlt: "#EFEDE5",
      ink: "#121C2E",
      muted: "#4B5568",
      line: "#DEDBD1",
      accent: "#1E3A66",
      onAccent: "#FFFFFF",
      accentSoft: "#E2E8F3",
      tabActiveBg: "#DAE2F0",
      highlightRow: "#E1E7F2"
    },
    dark: {
      bg: "#0A0F1A",
      card: "#121A2A",
      cardAlt: "#182133",
      ink: "#ECEFF5",
      muted: "#A7B0C2",
      line: "#253047",
      accent: "#8FB0E6",
      onAccent: "#0A1426",
      accentSoft: "#1B2A47",
      tabActiveBg: "#22345A",
      highlightRow: "#1E2F50"
    }
  },
  {
    id: "plum-rose",
    nameAr: "برقوقي ووردي",
    nameEn: "Plum & Rose Gold",
    swatch: [
      "#6A3558",
      "#C79B88",
      "#F9F2F2"
    ],
    light: {
      bg: "#FAF5F4",
      card: "#FFFFFF",
      cardAlt: "#F3EAEA",
      ink: "#24161F",
      muted: "#5E4D57",
      line: "#E8DADB",
      accent: "#6A3558",
      onAccent: "#FFFFFF",
      accentSoft: "#F1E2EA",
      tabActiveBg: "#EDDAE4",
      highlightRow: "#F2E1E8"
    },
    dark: {
      bg: "#150D12",
      card: "#20151C",
      cardAlt: "#281B23",
      ink: "#F4ECF0",
      muted: "#BBA9B3",
      line: "#382833",
      accent: "#D69BC0",
      onAccent: "#2A0E20",
      accentSoft: "#3A2232",
      tabActiveBg: "#46283B",
      highlightRow: "#3F2536"
    }
  },
  {
    id: "olive-cream",
    nameAr: "زيتوني وكريمي",
    nameEn: "Olive & Cream",
    swatch: [
      "#56652B",
      "#CDBF8F",
      "#F7F4E8"
    ],
    light: {
      bg: "#F8F6EC",
      card: "#FFFEF8",
      cardAlt: "#F0ECDC",
      ink: "#1C2112",
      muted: "#545A44",
      line: "#E0DBC6",
      accent: "#56652B",
      onAccent: "#FFFFFF",
      accentSoft: "#E8ECD6",
      tabActiveBg: "#E1E7CB",
      highlightRow: "#E6EBD3"
    },
    dark: {
      bg: "#10120B",
      card: "#191C12",
      cardAlt: "#202419",
      ink: "#EFF0E6",
      muted: "#B2B6A0",
      line: "#2D3222",
      accent: "#B3C47A",
      onAccent: "#171D06",
      accentSoft: "#2A3218",
      tabActiveBg: "#333D1D",
      highlightRow: "#2F381C"
    }
  },
  {
    id: "terracotta-desert",
    nameAr: "طين وصحراء",
    nameEn: "Terracotta & Desert",
    swatch: [
      "#9C4A2C",
      "#D9BC92",
      "#FAF3EA"
    ],
    light: {
      bg: "#FAF5EE",
      card: "#FFFFFF",
      cardAlt: "#F3EADF",
      ink: "#26170F",
      muted: "#5E4C40",
      line: "#E8DBCB",
      accent: "#9C4A2C",
      onAccent: "#FFFFFF",
      accentSoft: "#F5E3D8",
      tabActiveBg: "#F1DACB",
      highlightRow: "#F4E1D4"
    },
    dark: {
      bg: "#150E0A",
      card: "#211712",
      cardAlt: "#2A1E17",
      ink: "#F5EDE7",
      muted: "#BCAA9D",
      line: "#3A2B22",
      accent: "#E39470",
      onAccent: "#2A0F04",
      accentSoft: "#3C2418",
      tabActiveBg: "#4A2C1D",
      highlightRow: "#43291C"
    }
  }
] as const;

export function themeById(id: string): AppTheme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

export function themeColors(id: string, mode: Appearance): ThemeColors {
  const t = themeById(id);
  return mode === 'dark' ? t.dark : t.light;
}
