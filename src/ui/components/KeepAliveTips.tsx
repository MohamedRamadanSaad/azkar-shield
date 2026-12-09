/**
 * The phone's own settings that let the adhan sound while the app is closed (Mohamed, 8 Dec:
 * a user's adhan sounded only while the app was open in the background). The steps follow the
 * phone's maker; the buttons open the maker's «auto start» page and the battery list.
 * Shown in «فحص الأذان», in the home warning after a force stop, and in the first-launch tour.
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { prayerVibration } from '../../../modules/prayer-vibration';
import { hasAutostart, makerGroup } from '../../domain/keepAlive';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';

export interface KeepAliveDeps {
  readonly maker: () => string;
  readonly openAutostart: () => boolean;
  readonly openBattery: () => boolean;
}

export const KEEP_ALIVE_DEPS: KeepAliveDeps = {
  maker: () => prayerVibration.deviceMaker(),
  openAutostart: () => prayerVibration.openAutostart(),
  openBattery: () => prayerVibration.openBatteryList(),
};

interface Props {
  readonly deps?: KeepAliveDeps;
  /** Shows the section title (the check card); the home warning has its own. */
  readonly withTitle?: boolean;
  readonly testID?: string;
}

export function KeepAliveTips({ deps = KEEP_ALIVE_DEPS, withTitle = true, testID = 'keep-alive' }: Props) {
  const { t, tokens: c } = useUi();
  const k = t.settings.adhanCheck.keep;
  const group = makerGroup(deps.maker());
  const btn = [styles.btn, { borderColor: c.accent }];
  return (
    <View testID={testID} style={styles.box}>
      {withTitle ? <Text style={[styles.title, { color: c.ink }]}>{k.title}</Text> : null}
      <Text testID={`${testID}-steps`} style={[styles.text, { color: c.ink }]}>{k.steps[group]}</Text>
      <View style={styles.row}>
        {hasAutostart(group) ? (
          <Pressable testID={`${testID}-autostart`} accessibilityRole="button" onPress={() => deps.openAutostart() || deps.openBattery()} style={btn}>
            <Text style={[styles.btnText, { color: c.accent }]}>{k.autostart}</Text>
          </Pressable>
        ) : null}
        <Pressable testID={`${testID}-battery`} accessibilityRole="button" onPress={() => deps.openBattery()} style={btn}>
          <Text style={[styles.btnText, { color: c.accent }]}>{k.battery}</Text>
        </Pressable>
      </View>
      <Text testID={`${testID}-hint`} style={[styles.hint, { color: c.muted }]}>{k.batteryHint}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8 },
  title: { fontFamily: FONTS.bold, fontSize: 14.5 },
  text: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 22, writingDirection: 'auto' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  btn: { minHeight: MIN_TOUCH, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1.5, justifyContent: 'center' },
  hint: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 20, writingDirection: 'auto' },
  btnText: { fontFamily: FONTS.bold, fontSize: 14 },
});
