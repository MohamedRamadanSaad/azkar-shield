/**
 * The wide widgets land at the full width of the home screen (Mohamed, 25 Dec: «تنزل بعرض الشاشه من
 * غير تكبير يدوي»). Their provider XML points at two resources that this plugin writes, one value per
 * width of screen:
 *
 *   android:targetCellWidth="@integer/widget_full_columns"   5 columns, 6 on tablets
 *   android:minWidth="@dimen/widget_full_width"              a little less than the whole grid
 *
 * How a launcher reads them (AOSP Launcher3, LauncherAppWidgetProviderInfo.initSpans):
 *   - Android 12 and later: targetCellWidth, but only when the grid has that many columns; on a grid of
 *     4 a target of 5 is ignored (the height's too), and minWidth/minHeight are used, never past the grid.
 *   - Android 11 and older: minWidth alone, rounded up to whole columns.
 * So minWidth has to be over (n − 1) columns and within n of them, for n = 4, 5 (and 6 on tablets), on
 * every screen: `sw − 68` dp is, for a grid as wide as the screen (Pixel) or 51 dp narrower (One UI).
 * It is by the smallest width (sw…dp), so turning the phone changes nothing.
 *
 * minResizeWidth must be given beside it: Android takes minWidth in its place when it is missing, and
 * then the widget could not be made narrower, and a small grid would leave it out of the widget list.
 */
const fs = require('node:fs');
const path = require('node:path');
const { withDangerousMod } = require('expo/config-plugins');

const WIDTH = 'widget_full_width';
const COLUMNS = 'widget_full_columns';
/** The widths of screen a value starts at; each holds up to the next. */
const STEPS = [330, 340, 350, 365, 385, 410, 430, 460, 500, 550, 600, 650, 710, 780, 860];
const TABLET = 600;

const fullWidth = (sw) => sw - 68;

/** Resource folder → its values: the narrowest screens in `values`, then one folder a step. */
function widgetSizes() {
  const out = { values: { width: fullWidth(320), columns: 5 } };
  for (const sw of STEPS) out[`values-sw${sw}dp`] = { width: fullWidth(sw), ...(sw === TABLET ? { columns: 6 } : {}) };
  return out;
}

const xmlOf = ({ width, columns }) =>
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n  <dimen name="${WIDTH}">${width}dp</dimen>\n${columns ? `  <integer name="${COLUMNS}">${columns}</integer>\n` : ''}</resources>\n`;

module.exports = (config) =>
  withDangerousMod(config, [
    'android',
    async (c) => {
      const res = path.join(c.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res');
      for (const [folder, sizes] of Object.entries(widgetSizes())) {
        fs.mkdirSync(path.join(res, folder), { recursive: true });
        fs.writeFileSync(path.join(res, folder, 'widget_sizes.xml'), xmlOf(sizes));
      }
      return c;
    },
  ]);
module.exports.widgetSizes = widgetSizes;
