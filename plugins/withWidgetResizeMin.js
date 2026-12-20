/**
 * The smallest size a widget may be resized to (Mohamed, 20 Dec 22:57: «لو موبايل شاشته صغيرة؟»).
 * react-native-android-widget writes minWidth/minHeight (which older launchers also take as the size
 * a new widget is placed at) but not minResizeWidth/minResizeHeight. A widget's entry in app.json may
 * carry "minResizeWidth"/"minResizeHeight"; this adds them to its provider XML, so the default size
 * stays as it is (targetCellWidth/Height, minWidth/minHeight) and the widget can be made smaller.
 *
 * Listed in app.json before react-native-android-widget: mods registered earlier run later, so the
 * XML is already written when this runs.
 */
const fs = require('node:fs');
const path = require('node:path');
const { withDangerousMod } = require('expo/config-plugins');

const WIDGET_PLUGIN = 'react-native-android-widget';

/** Adds (or replaces) android:minResizeWidth/Height on the provider element. */
function addResizeMin(xml, { minResizeWidth, minResizeHeight }) {
  let out = xml.replace(/\s*android:minResize(Width|Height)="[^"]*"/g, '');
  const attrs = [minResizeWidth && `android:minResizeWidth="${minResizeWidth}"`, minResizeHeight && `android:minResizeHeight="${minResizeHeight}"`].filter(Boolean);
  if (!attrs.length) return out;
  out = out.replace(/(android:minHeight="[^"]*")/, `$1\n    ${attrs.join('\n    ')}`);
  return out;
}

function widgetsOf(config) {
  const entry = (config.plugins ?? []).find((p) => Array.isArray(p) && p[0] === WIDGET_PLUGIN);
  return entry?.[1]?.widgets ?? [];
}

module.exports = (config) =>
  withDangerousMod(config, [
    'android',
    async (c) => {
      const folder = path.join(c.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'xml');
      for (const w of widgetsOf(c)) {
        if (!w.minResizeWidth && !w.minResizeHeight) continue;
        const file = path.join(folder, `widgetprovider_${w.name.toLowerCase()}.xml`);
        if (!fs.existsSync(file)) throw new Error(`withWidgetResizeMin: ${file} was not written; list this plugin before ${WIDGET_PLUGIN}`);
        fs.writeFileSync(file, addResizeMin(fs.readFileSync(file, 'utf8'), w));
      }
      return c;
    },
  ]);
module.exports.addResizeMin = addResizeMin;
module.exports.widgetsOf = widgetsOf;
