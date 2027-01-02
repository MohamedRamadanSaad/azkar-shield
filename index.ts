import { registerRootComponent } from 'expo';
import { registerWidgetTaskHandler } from 'react-native-android-widget';

import * as TaskManager from 'expo-task-manager';
import { BackgroundTaskResult } from 'expo-background-task';

import App from './App';
import { ALERTS_TASK, checkAcademyAlerts } from './src/services/academyAlerts';
import { REPLAN_TASK } from './src/services/iphoneAlerts';
import { reschedule } from './src/services/notifications';
import { writeIphoneWidgets } from './src/services/iphoneWidgets';
import { loadSettings } from './src/services/storage';
import { IPHONE } from './src/phone';
import { widgetTaskHandler } from './src/widget/widgetTaskHandler';

registerRootComponent(App);
// Renders the home-screen widgets headlessly, even when the app is closed (Android).
if (!IPHONE) registerWidgetTaskHandler(widgetTaskHandler);
// What an academy tells its students while the app is closed (services/academyAlerts).
TaskManager.defineTask(ALERTS_TASK, async () => {
  await checkAcademyAlerts(false);
  return BackgroundTaskResult.Success;
});
// An iPhone's alerts for the coming days, written again while the app is closed (services/iphoneAlerts).
if (IPHONE)
  TaskManager.defineTask(REPLAN_TASK, async () => {
    const settings = await loadSettings();
    if (settings.onboarded) await reschedule(settings);
    await writeIphoneWidgets().catch(() => undefined);
    return BackgroundTaskResult.Success;
  });
