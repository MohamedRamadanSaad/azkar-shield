/**
 * The home-screen widgets on a simulator, drawn by the widgets' own code (modules/home-widgets), for the pictures:
 * -shot widgets-a … widgets-d, with -light, -en …, -night (both azkar read, late) and -alert (azkar waiting).
 */
import { registerRootComponent } from 'expo';
import { Text, useWindowDimensions, View } from 'react-native';
import { HomeWidgetView } from '../../modules/home-widgets';
import { AZKAR } from '../../src/data/azkar';
import { HADITHS } from '../../src/data/hadeethenc';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { buildSnapshot, withWeather } from '../../src/domain/snapshot';
import { matnOf } from '../../src/domain/talib';
import type { Lang, Settings } from '../../src/domain/types';
import { roundCoord } from '../../src/domain/weather';
import { newPlan, todayOf } from '../../src/domain/wird';
import { widgetFile } from '../../src/services/iphoneWidgets';
import { PRAYER_WIDGET_NAMES as P } from '../../src/widget/PrayerWidgets';
import { WIDGET_NAMES as W } from '../../src/widget/ShieldWidgets';
import { renderWidgetFor } from '../../src/widget/widgetTaskHandler';

const parts = String(globalThis.location?.hash ?? '').slice(1).split('-');
const has = (x: string) => parts.includes(x);
const lang = (['en', 'fr', 'de', 'pt', 'ur'] as const).find(has) ?? ('ar' as Lang);
const PAGES: Record<string, [string, 'small' | 'medium' | 'large'][]> = {
  a: [[W.shield, 'small'], [P.times, 'small'], [W.times, 'medium'], [P.wide, 'medium']],
  b: [[P.line, 'medium'], [W.all, 'medium'], [W.hadith, 'medium'], [W.alerts, 'medium']],
  c: [[W.wird, 'medium'], [P.list, 'large']],
  d: [[P.arc, 'large']],
  e: [[W.board, 'large']],
};

const at = has('night') ? new Date(2026, 10, 28, 22, 47) : has('alert') ? new Date(2026, 10, 28, 13, 0) : new Date(2026, 10, 28, 16, 17);
const plan = newPlan({ startDate: '2026-11-27', startAyah: 0, mode: { kind: 'days', days: 30 }, now: 1 });
const settings: Settings = {
  ...DEFAULT_SETTINGS,
  onboarded: true,
  language: lang,
  ...(has('light') ? { widgetStyle: 'base' as const, widgetTheme: 'light' as const } : {}),
  azkarAlertInWidget: has('alert'),
  wird: { ...DEFAULT_SETTINGS.wird, plan: { ...plan, read: todayOf(plan, '2026-11-27').portion.to } },
};
const full = AZKAR.map((z) => z.repeat);
const reading = { at: at.getTime() - 60_000, lat: roundCoord(settings.location.latitude), lon: roundCoord(settings.location.longitude), temp: 24, max: 28, min: 15, code: 2, day: !has('night') };
const buckets = has('alert') ? { 'm:2026-11-28': full.map((n, i) => (i < 9 ? n : 0)) } : { 'm:2026-11-28': full, ...(has('night') ? { 'e:2026-11-28': full } : {}) };
const h = HADITHS.filter((x) => (matnOf(x)?.length ?? 0) >= 90).sort((a, b) => matnOf(a)!.length - matnOf(b)!.length)[0];
const snap = {
  ...withWeather(buildSnapshot(at, settings, { buckets }), reading, at.getTime()),
  hadith: { state: 'today' as const, programme: 'main', id: h.id, lead: h.text.slice(0, h.text.indexOf('«')).trim(), matn: matnOf(h)!, source: `${h.attribution} (${h.grade})` },
  builtAtMs: at.getTime(),
};
// The countdown runs from now, so that it shows an hour and some minutes as at that time of day.
const SOON = Date.now() + 65 * 60_000;
const live = (json: string) => json.replace(/"countdownTo":\d+/g, `"countdownTo":${SOON}`);

function Page() {
  const { width } = useWindowDimensions();
  const k = (width - 48) / 338;
  const size = { small: [158 * k, 158 * k], medium: [338 * k, 158 * k], large: [338 * k, 354 * k] } as const;
  return (
    <View style={{ flex: 1, backgroundColor: '#35604A', paddingTop: 70, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: width - 40, justifyContent: 'center', gap: 14 }}>
        {HomeWidgetView ? null : <Text>no widgets in this build</Text>}
        {(PAGES[parts[1]] ?? PAGES.a).map(([name, family]) => {
          const [w, hh] = size[family].map(Math.round);
          return HomeWidgetView ? <HomeWidgetView key={name} json={live(widgetFile((s) => renderWidgetFor(name, s, { width: w, height: hh }), [snap], [w, hh]))} style={{ width: w, height: hh }} /> : null;
        })}
      </View>
    </View>
  );
}
registerRootComponent(Page);
