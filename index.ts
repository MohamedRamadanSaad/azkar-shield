import { registerRootComponent } from 'expo';
import { registerWidgetTaskHandler } from 'react-native-android-widget';

import App from './App';
import { widgetTaskHandler } from './src/widget/widgetTaskHandler';

registerRootComponent(App);
// Renders the home-screen widgets headlessly, even when the app is closed (Android).
registerWidgetTaskHandler(widgetTaskHandler);
