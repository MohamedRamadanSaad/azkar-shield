/**
 * The widgets' colours (Mohamed, 20 Dec 23:14; /home/claude/board-widget-themes, «make.py» STYLES):
 *   - «الافتراضي» (23:24), the default for everyone: the dashboard (AzkarTimes) «الأساسي», the others «سماوي».
 *   - «الأساسي»: the dark (or light) look the widgets always had.
 *   - «كحلي» (Mohamed, 23:20, the colour of his phone's weather widget): navy, darker at the top.
 *   - «سماوي», «فجر», «زمردي»: a gradient from the top corner down, white text.
 *   - «تلقائي»: the sky's colour at the hour: «فجر» from Fajr until a little after sunrise and again
 *     from a little before Maghrib until Isha, «سماوي» by day, indigo at night. It is chosen at each
 *     redraw, and the snapshot asks for one at the next change.
 * Every text colour keeps at least 4.5:1 on the lighter end of its gradient (__tests__/domain/widgetLook).
 */
import type { DayTimes, WidgetStyle, WidgetTheme } from './types';

export type LookId = 'base-dark' | 'base-light' | 'navy' | 'sky' | 'dawn' | 'emerald' | 'night';

export interface WidgetLook {
  readonly id: LookId;
  /** The drawings' flavour (shield, medallions, weather icon): light only for «الأساسي» light. */
  readonly theme: WidgetTheme;
  /** The background from the top corner (the reading start) to the opposite one, with its opacity. */
  readonly from: string;
  readonly to: string;
  /** Top to bottom («كحلي»), or from the top corner to the opposite one. */
  readonly vertical: boolean;
  /** A hairline around the light card; none on the others. */
  readonly border: string | null;
  readonly text: string;
  readonly muted: string;
  readonly accent: string;
  /** The times panel and the chips. */
  readonly panel: string;
  /** The next prayer's pill, and the text on it. */
  readonly pill: string;
  readonly pillText: string;
  /** The live countdown (a native text: a hex colour). */
  readonly countdown: string;
  /** The arc: its line, and the ground band under the horizon. */
  readonly line: string;
  readonly ground: string;
}

type Colours = Omit<WidgetLook, 'id' | 'from' | 'to' | 'vertical'> & { readonly a: string; readonly b: string; readonly alpha: number; readonly vertical?: boolean };

const BASE_DARK: Colours = {
  theme: 'dark', a: '#262A32', b: '#262A32', alpha: 0.94, border: null,
  text: '#FFFFFF', muted: '#C9CED8', accent: '#F6DC8C', panel: 'rgba(74, 79, 90, 0.75)', pill: '#E3E8F7', pillText: '#14161C', countdown: '#FFFFFF',
  line: '#FFFFFF', ground: 'rgba(0, 0, 0, 0.22)',
};
const BASE_LIGHT: Colours = {
  theme: 'light', a: '#FAF8F2', b: '#FAF8F2', alpha: 0.97, border: '#E4DECF',
  text: '#1B1F27', muted: '#555C68', accent: '#8A5E0C', panel: '#ECE8DD', pill: '#0B6E4F', pillText: '#FFFFFF', countdown: '#1B1F27',
  line: '#1B1F27', ground: 'rgba(0, 0, 0, 0.07)',
};
const GRADIENTS: Record<'navy' | 'sky' | 'dawn' | 'emerald' | 'night', Colours> = {
  navy: {
    theme: 'dark', a: '#142A5C', b: '#173E7E', alpha: 1, border: null, vertical: true,
    text: '#FFFFFF', muted: '#C9D6EC', accent: '#F6DC8C', panel: 'rgba(255, 255, 255, 0.12)', pill: '#E3E8F7', pillText: '#142A5C', countdown: '#FFFFFF',
    line: '#FFFFFF', ground: 'rgba(0, 0, 0, 0.18)',
  },
  sky: {
    theme: 'dark', a: '#0F3D82', b: '#2563A0', alpha: 1, border: null,
    text: '#FFFFFF', muted: '#E4EEF9', accent: '#FFEDB5', panel: 'rgba(255, 255, 255, 0.14)', pill: '#FFFFFF', pillText: '#0F3D82', countdown: '#FFFFFF',
    line: '#FFFFFF', ground: 'rgba(0, 0, 0, 0.18)',
  },
  dawn: {
    theme: 'dark', a: '#26245E', b: '#7E4569', alpha: 1, border: null,
    text: '#FFFFFF', muted: '#EEE2F2', accent: '#FFD9A8', panel: 'rgba(255, 255, 255, 0.13)', pill: '#FFE2BC', pillText: '#26245E', countdown: '#FFFFFF',
    line: '#FFFFFF', ground: 'rgba(0, 0, 0, 0.18)',
  },
  emerald: {
    theme: 'dark', a: '#0A3F31', b: '#0F6B56', alpha: 1, border: null,
    text: '#FFFFFF', muted: '#DDF1EA', accent: '#FBE3A0', panel: 'rgba(255, 255, 255, 0.12)', pill: '#FBE3A0', pillText: '#0A3F31', countdown: '#FFFFFF',
    line: '#FFFFFF', ground: 'rgba(0, 0, 0, 0.18)',
  },
  // «تلقائي» at night: indigo, darker than «فجر».
  night: {
    theme: 'dark', a: '#121735', b: '#2A2A66', alpha: 1, border: null,
    text: '#FFFFFF', muted: '#E3E5F6', accent: '#FFE2A8', panel: 'rgba(255, 255, 255, 0.12)', pill: '#FFE2BC', pillText: '#121735', countdown: '#FFFFFF',
    line: '#FFFFFF', ground: 'rgba(0, 0, 0, 0.2)',
  },
};

/** The colours of each look, without the opacity (for the audit and the Settings chips). */
export const LOOK_COLOURS: Record<LookId, { readonly a: string; readonly b: string; readonly text: string; readonly muted: string; readonly accent: string; readonly pill: string; readonly pillText: string }> = {
  'base-dark': BASE_DARK,
  'base-light': BASE_LIGHT,
  ...GRADIENTS,
};

/** A hex colour at an opacity, as the widget library takes it. */
export function withAlpha(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${Math.round(Math.max(0, Math.min(1, alpha)) * 100) / 100})`;
}

/** Minutes after sunrise that «تلقائي» stays «فجر», and before Maghrib that it turns to it. */
export const AUTO_EDGE_MIN = 30;

/** The look «تلقائي» takes at `now`, and when it changes next. */
export function autoPhase(now: Date, today: DayTimes, tomorrowFajr: Date): { id: 'sky' | 'dawn' | 'night'; changesAt: Date } {
  const t = now.getTime();
  const edge = AUTO_EDGE_MIN * 60_000;
  const dawnEnd = today.sunrise.getTime() + edge;
  const duskStart = today.maghrib.getTime() - edge;
  if (t < today.fajr.getTime()) return { id: 'night', changesAt: today.fajr };
  if (t < dawnEnd) return { id: 'dawn', changesAt: new Date(dawnEnd) };
  if (t < duskStart) return { id: 'sky', changesAt: new Date(duskStart) };
  if (t < today.isha.getTime()) return { id: 'dawn', changesAt: today.isha };
  return { id: 'night', changesAt: tomorrowFajr };
}

/** The look for a style (and, for «الأساسي», the dark or light choice), at an opacity. */
export function widgetLook(style: Exclude<WidgetStyle, 'default'>, theme: WidgetTheme, opacity: number, auto: 'sky' | 'dawn' | 'night' = 'sky'): WidgetLook {
  const id: LookId = style === 'base' ? (theme === 'light' ? 'base-light' : 'base-dark') : style === 'auto' ? auto : style;
  const c = id === 'base-dark' ? BASE_DARK : id === 'base-light' ? BASE_LIGHT : GRADIENTS[id];
  const { a, b, alpha, vertical, ...rest } = c;
  return { id, ...rest, vertical: vertical === true, from: withAlpha(a, alpha * opacity), to: withAlpha(b, alpha * opacity) };
}

/** The style a widget takes: «الافتراضي» is «الأساسي» for the dashboard and «سماوي» for the others. */
export function styleFor(style: WidgetStyle, dashboard: boolean): Exclude<WidgetStyle, 'default'> {
  if (style !== 'default') return style;
  return dashboard ? 'base' : 'sky';
}
