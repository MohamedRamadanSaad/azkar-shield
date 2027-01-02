/**
 * The iPhone's home-screen widgets. An iPhone never runs the app for a widget, so each one is given its picture for every
 * moment it changes in the coming days: the same trees Android's are drawn from (src/widget), which
 * modules/home-widgets lays out and draws. Written again whenever something in them changes, and in the background
 * (index.ts) when the phone allows it.
 */
import type { ReactElement } from 'react';
import { buildWidgetTree } from 'react-native-android-widget/src/api/build-widget-tree';
import { homeWidgets, type HomeWidgets, type WidgetFamily } from '../../modules/home-widgets';
import { buildSnapshot, withWeather, type Snapshot } from '../domain/snapshot';
import type { Lang, ProgressState, Settings } from '../domain/types';
import type { Weather } from '../domain/weather';
import { PRAYER_WIDGET_NAMES } from '../widget/PrayerWidgets';
import { WIDGET_NAMES } from '../widget/ShieldWidgets';
import { renderWidgetFor } from '../widget/widgetTaskHandler';
import { loadHijriStarts } from './hijriSync';
import { loadProgress, loadSettings } from './storage';
import { loadWeather } from './weather';

/** Each widget, with the sizes of an iPhone it comes in (ios/Extension/HomeWidgets.swift offers the same). */
export const IPHONE_WIDGETS: Readonly<Record<string, readonly WidgetFamily[]>> = {
  [WIDGET_NAMES.times]: ['medium'],
  [WIDGET_NAMES.all]: ['medium'],
  [WIDGET_NAMES.hadith]: ['medium', 'large'],
  [WIDGET_NAMES.alerts]: ['medium'],
  [WIDGET_NAMES.shield]: ['small'],
  [WIDGET_NAMES.board]: ['large'],
  [WIDGET_NAMES.wird]: ['medium'],
  [PRAYER_WIDGET_NAMES.wide]: ['medium'],
  [PRAYER_WIDGET_NAMES.line]: ['medium'],
  [PRAYER_WIDGET_NAMES.list]: ['large'],
  [PRAYER_WIDGET_NAMES.arc]: ['large'],
  [PRAYER_WIDGET_NAMES.times]: ['small'],
};

/** Until a widget has said what this phone gives it: a middle one's sizes (Apple, Human Interface Guidelines, Widgets). */
export const IPHONE_SIZES: Readonly<Record<WidgetFamily, readonly [number, number]>> = { small: [158, 158], medium: [338, 158], large: [338, 354] };

/** The countdown's digits, as the app writes them in each language. */
const DIGITS: Partial<Record<Lang, string>> = { ar: 'ar_SA@numbers=arab', ur: 'ur_PK@numbers=arabext' };

const HOUR = 3_600_000;
/** Every change of the picture, the sun's place in the sky included, for a day and a half; then each prayer, for five days. */
const CLOSE = 36 * HOUR;
const FAR = 5 * 24 * HOUR;

export function widgetMoments(now: Date, settings: Settings, progress: ProgressState): Snapshot[] {
  const out: Snapshot[] = [];
  const end = now.getTime() + FAR;
  for (let t = now.getTime(); t < end; ) {
    const s = buildSnapshot(new Date(t), settings, progress);
    out.push({ ...s, builtAtMs: t });
    const next = t - now.getTime() < CLOSE ? Math.min(s.refreshAtMs, s.next.atMs) : s.next.atMs;
    t = Math.max(next, t + 60_000);
  }
  return out;
}

type Node = { type: string; props: Record<string, unknown>; children?: Node[] };

/** A widget's file: its trees, with every picture in them kept once. */
export function widgetFile(draw: (s: Snapshot) => ReactElement, moments: readonly Snapshot[], [w, h]: readonly [number, number]): string {
  const svgs: string[] = [];
  const at = new Map<string, number>();
  const slim = (n: Node): Node => {
    const { svgString, accessibilityLabel: _a, ...props } = n.props;
    if (typeof svgString === 'string') {
      if (!at.has(svgString)) at.set(svgString, svgs.push(svgString) - 1);
      props.svg = at.get(svgString);
    }
    return { type: n.type, props, ...(n.children?.length ? { children: n.children.map(slim) } : {}) };
  };
  const entries = moments.map((s) => ({ at: s.builtAtMs ?? 0, tree: slim(buildWidgetTree(draw(s)) as unknown as Node) }));
  return JSON.stringify({ w, h, svgs, digits: DIGITS[moments[0]?.lang] ?? 'en_US', entries });
}

const rest = () => new Promise<void>((done) => setTimeout(done, 0));
let turn = 0;

export async function writeIphoneWidgets(now: Date = new Date(), native: HomeWidgets | null = homeWidgets, load: () => Promise<readonly [Settings, ProgressState, Weather | null]> = loadAll): Promise<void> {
  if (!native) return;
  const mine = ++turn;
  const [settings, progress, weather] = await load();
  const placed = new Set(await native.placed().catch(() => []));
  const sizes = { ...IPHONE_SIZES, ...native.sizes() };
  const weathered = (s: Snapshot) => withWeather(s, weather, s.builtAtMs ?? now.getTime());
  let all: Snapshot[] | null = null;
  const first = [weathered({ ...buildSnapshot(now, settings, progress), builtAtMs: now.getTime() })];
  for (const [name, families] of Object.entries(IPHONE_WIDGETS)) {
    for (const family of families) {
      // Something changed again meanwhile: that writing has the newer picture.
      if (mine !== turn) return;
      const [width, height] = sizes[family];
      // The one on the home screen is given its days ahead; the others, a picture for the page they are chosen from.
      const moments = placed.has(`${name}-${family}`) ? (all ??= widgetMoments(now, settings, progress).map(weathered)) : first;
      await native.write(`${name}-${family}`, widgetFile((s) => renderWidgetFor(name, s, { width, height }), moments, [width, height]));
      await rest();
    }
  }
  if (mine === turn) native.reload();
}

async function loadAll(): Promise<readonly [Settings, ProgressState, Weather | null]> {
  const [settings, progress, weather] = await Promise.all([loadSettings(), loadProgress(), loadWeather(), loadHijriStarts()]);
  return [settings, progress, weather];
}
