import { registerRootComponent } from 'expo';
import { registerWidgetTaskHandler } from 'react-native-android-widget';

import * as TaskManager from 'expo-task-manager';
import { BackgroundTaskResult } from 'expo-background-task';

import App from './App';
import { ALERTS_TASK, checkAcademyAlerts } from './src/services/academyAlerts';
import { widgetTaskHandler } from './src/widget/widgetTaskHandler';

registerRootComponent(App);
// Renders the home-screen widgets headlessly, even when the app is closed (Android).
registerWidgetTaskHandler(widgetTaskHandler);
// What an academy tells its students while the app is closed (services/academyAlerts).
TaskManager.defineTask(ALERTS_TASK, async () => {
  await checkAcademyAlerts(false);
  return BackgroundTaskResult.Success;
});
