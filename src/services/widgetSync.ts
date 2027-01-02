/** Pushes the latest snapshot to every placed widget. */
import { Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { withWeather, type Snapshot } from '../domain/snapshot';
import { IPHONE } from '../phone';
import { writeIphoneWidgets } from './iphoneWidgets';
import { loadWeather } from './weather';
import { WIDGET_NAMES } from '../widget/ShieldWidgets';
import { PRAYER_WIDGET_NAMES } from '../widget/PrayerWidgets';
import { renderWidgetFor } from '../widget/widgetTaskHandler';

export async function updateWidgets(snapshot: Snapshot, os = Platform.OS): Promise<void> {
  if (IPHONE) return writeIphoneWidgets();
  if (os !== 'android') return;
  // The app's snapshot has no temperature: the kept reading (the home card refreshes it) is added here.
  const shown = withWeather(snapshot, await loadWeather(), Date.now());
  await Promise.all(
    [...Object.values(WIDGET_NAMES), ...Object.values(PRAYER_WIDGET_NAMES)].map((widgetName) =>
      requestWidgetUpdate({
        widgetName,
        renderWidget: (info) => renderWidgetFor(widgetName, shown, info),
      }).catch(() => undefined),
    ),
  );
}
