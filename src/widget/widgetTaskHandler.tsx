/**
 * Headless handler: Android calls it when a widget is added, resized or needs
 * a periodic refresh (hourly), and at each moment the picture changes (next
 * prayer, azkar alert; scheduled by the native overlay). It reads the saved
 * progress, settings and confirmed Hijri month starts, so the shield turns at
 * Fajr and Asr even when the app is closed. The hourly refresh also checks for
 * a newly announced moon sighting (services/hijriSync).
 */
import React from 'react';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { buildSnapshot, withWeather, type Snapshot } from '../domain/snapshot';
import { weatherDue } from '../domain/weather';
import { fetchWeather, loadWeather } from '../services/weather';
import { loadHijriStarts, refreshHijri } from '../services/hijriSync';
import { loadProgress, loadSettings } from '../services/storage';
import { BoardWidget, ShieldWidget, TimesWidget, WIDGET_NAMES, WirdWidget, type WidgetSize } from './ShieldWidgets';
import { PRAYER_WIDGET_NAMES, PrayerArc, PrayerLine, PrayerList, PrayerTimes, PrayerWide } from './PrayerWidgets';
import { AlertsWidget } from './AlertsWidget';
import { AllWidget } from './AllWidget';
import { HadithWidget } from './HadithWidget';
import { withWeatherMark } from './weatherMark';
import type { MarkStyle } from '../art/weatherMark';

/** The size each widget draws at when the launcher gives none. */
const DESIGN: Record<string, { width: number; height: number }> = {
  [WIDGET_NAMES.board]: { width: 368, height: 340 },
  [WIDGET_NAMES.times]: { width: 368, height: 183 },
  [WIDGET_NAMES.wird]: { width: 368, height: 183 },
  [WIDGET_NAMES.all]: { width: 368, height: 183 },
  [WIDGET_NAMES.hadith]: { width: 368, height: 183 },
  [WIDGET_NAMES.alerts]: { width: 368, height: 183 },
  [PRAYER_WIDGET_NAMES.wide]: { width: 368, height: 183 },
  [PRAYER_WIDGET_NAMES.line]: { width: 368, height: 183 },
  [PRAYER_WIDGET_NAMES.list]: { width: 368, height: 262 },
  [PRAYER_WIDGET_NAMES.arc]: { width: 368, height: 262 },
  [PRAYER_WIDGET_NAMES.times]: { width: 176, height: 262 },
  [WIDGET_NAMES.shield]: { width: 170, height: 170 },
};

function widgetFor(name: string, snapshot: Snapshot, size?: WidgetSize): React.JSX.Element {
  if (name === WIDGET_NAMES.board) return <BoardWidget snapshot={snapshot} size={size} />;
  if (name === WIDGET_NAMES.times) return <TimesWidget snapshot={snapshot} size={size} />;
  if (name === WIDGET_NAMES.wird) return <WirdWidget snapshot={snapshot} size={size} />;
  if (name === WIDGET_NAMES.alerts) return <AlertsWidget snapshot={snapshot} size={size} />;
  if (name === PRAYER_WIDGET_NAMES.wide) return <PrayerWide snapshot={snapshot} size={size} />;
  if (name === PRAYER_WIDGET_NAMES.list) return <PrayerList snapshot={snapshot} size={size} />;
  if (name === PRAYER_WIDGET_NAMES.arc) return <PrayerArc snapshot={snapshot} size={size} />;
  if (name === PRAYER_WIDGET_NAMES.line) return <PrayerLine snapshot={snapshot} size={size} />;
  if (name === PRAYER_WIDGET_NAMES.times) return <PrayerTimes snapshot={snapshot} size={size} />;
  return <ShieldWidget snapshot={snapshot} size={size} />;
}

/** The widget `name` for the snapshot, with the weather faintly behind it when that is on (widget/weatherMark). */
export function renderWidgetFor(name: string, snapshot: Snapshot, size?: WidgetSize, markStyle?: MarkStyle): React.JSX.Element {
  // «الكل في واحد» draws the weather behind each of its cards itself.
  if (name === WIDGET_NAMES.all) return <AllWidget snapshot={snapshot} size={size} markStyle={markStyle} />;
  if (name === WIDGET_NAMES.hadith) return <HadithWidget snapshot={snapshot} size={size} markStyle={markStyle} />;
  const el = widgetFor(name, snapshot, size);
  if (!snapshot.wxMark) return el;
  return withWeatherMark(el, snapshot, size, DESIGN[name] ?? DESIGN[WIDGET_NAMES.shield], markStyle);
}

/**
 * The snapshot with the temperature (Mohamed, 17 Dec). The kept reading is shown at once; on
 * the periodic refresh a new one is fetched when the half hour is up, so the widget's degrees
 * stay fresh with the app closed (Open-Meteo, the same request the home card makes).
 */
export async function currentSnapshot(now: Date = new Date(), refresh = false, fetchNew = fetchWeather): Promise<Snapshot> {
  const [settings, progress] = await Promise.all([loadSettings(), loadProgress(), loadHijriStarts()]);
  const snapshot = buildSnapshot(now, settings, progress);
  let kept = await loadWeather();
  const spot = snapshot.weatherSpot;
  if (refresh && spot && weatherDue(kept, now.getTime(), spot.lat, spot.lon)) kept = (await fetchNew(spot.lat, spot.lon, now.getTime()).catch(() => null)) ?? kept;
  return withWeather(snapshot, kept, now.getTime());
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
    case 'WIDGET_CLICK': {
      if (props.widgetAction === 'WIDGET_UPDATE') await refreshHijri(new Date()).catch(() => false);
      const snapshot = await currentSnapshot(new Date(), props.widgetAction !== 'WIDGET_CLICK');
      props.renderWidget(renderWidgetFor(props.widgetInfo.widgetName, snapshot, props.widgetInfo));
      break;
    }
    case 'WIDGET_DELETED':
    default:
      break;
  }
}
