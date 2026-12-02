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
import { buildSnapshot, type Snapshot } from '../domain/snapshot';
import { loadHijriStarts, refreshHijri } from '../services/hijriSync';
import { loadProgress, loadSettings } from '../services/storage';
import { BoardWidget, ShieldWidget, TimesWidget, WIDGET_NAMES, WirdWidget, type WidgetSize } from './ShieldWidgets';

export function renderWidgetFor(name: string, snapshot: Snapshot, size?: WidgetSize): React.JSX.Element {
  if (name === WIDGET_NAMES.board) return <BoardWidget snapshot={snapshot} size={size} />;
  if (name === WIDGET_NAMES.times) return <TimesWidget snapshot={snapshot} size={size} />;
  if (name === WIDGET_NAMES.wird) return <WirdWidget snapshot={snapshot} size={size} />;
  return <ShieldWidget snapshot={snapshot} size={size} />;
}

export async function currentSnapshot(now: Date = new Date()): Promise<Snapshot> {
  const [settings, progress] = await Promise.all([loadSettings(), loadProgress(), loadHijriStarts()]);
  return buildSnapshot(now, settings, progress);
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
    case 'WIDGET_CLICK': {
      if (props.widgetAction === 'WIDGET_UPDATE') await refreshHijri(new Date()).catch(() => false);
      const snapshot = await currentSnapshot();
      props.renderWidget(renderWidgetFor(props.widgetInfo.widgetName, snapshot, props.widgetInfo));
      break;
    }
    case 'WIDGET_DELETED':
    default:
      break;
  }
}
