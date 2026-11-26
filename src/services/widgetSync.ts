/** Pushes the latest snapshot to every placed widget (Android only). */
import { Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import type { Snapshot } from '../domain/snapshot';
import { WIDGET_NAMES } from '../widget/ShieldWidgets';
import { renderWidgetFor } from '../widget/widgetTaskHandler';

export async function updateWidgets(snapshot: Snapshot, os = Platform.OS): Promise<void> {
  if (os !== 'android') return;
  await Promise.all(
    Object.values(WIDGET_NAMES).map((widgetName) =>
      requestWidgetUpdate({
        widgetName,
        renderWidget: (info) => renderWidgetFor(widgetName, snapshot, info),
      }).catch(() => undefined),
    ),
  );
}
