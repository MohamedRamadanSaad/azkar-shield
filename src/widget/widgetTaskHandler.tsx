/**
 * Headless handler: Android calls it when a widget is added, resized or needs
 * a periodic refresh (hourly), and right after each prayer time (scheduled by the countdown overlay). It reads the
 * saved progress and settings, so the shield resets at Fajr and Maghrib even
 * when the app is closed.
 */
import React from 'react';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { buildSnapshot, type Snapshot } from '../domain/snapshot';
import { loadProgress, loadSettings } from '../services/storage';
import { BoardWidget, ShieldWidget, TimesWidget, WIDGET_NAMES } from './ShieldWidgets';

export function renderWidgetFor(name: string, snapshot: Snapshot): React.JSX.Element {
  if (name === WIDGET_NAMES.board) return <BoardWidget snapshot={snapshot} />;
  if (name === WIDGET_NAMES.times) return <TimesWidget snapshot={snapshot} />;
  return <ShieldWidget snapshot={snapshot} />;
}

export async function currentSnapshot(now: Date = new Date()): Promise<Snapshot> {
  const [settings, progress] = await Promise.all([loadSettings(), loadProgress()]);
  return buildSnapshot(now, settings, progress);
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
    case 'WIDGET_CLICK': {
      const snapshot = await currentSnapshot();
      props.renderWidget(renderWidgetFor(props.widgetInfo.widgetName, snapshot));
      break;
    }
    case 'WIDGET_DELETED':
    default:
      break;
  }
}
