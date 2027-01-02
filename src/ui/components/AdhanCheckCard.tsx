/**
 * «فحص الأذان» in Settings (Mohamed, 2 Dec): whether the next adhan will show, what on
 * the phone can stop it, a button to fix each, and a test that posts it in a few seconds.
 * Checked again whenever the app comes back to the front (after fixing something in the
 * system settings).
 */
import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { prayerVibration } from '../../../modules/prayer-vibration';
import type { Settings } from '../../domain/types';
import { adhanOk, checkAdhan, testAdhan, type AdhanCheck } from '../../services/adhanCheck';
import { askExactAlarms } from '../../services/notifications';
import { IPHONE } from '../../phone';
import { FONTS, MIN_TOUCH } from '../theme';
import { useOnForeground } from '../useOnForeground';
import { useUi } from '../useUi';
import { Icon } from './Icon';
import { KeepAliveTips, type KeepAliveDeps } from './KeepAliveTips';

export interface AdhanCheckDeps {
  readonly run: (s: Settings) => Promise<AdhanCheck>;
  readonly test: (s: Settings) => Promise<boolean>;
  readonly open: (page: 'notifications' | 'channel' | 'battery', channel: string | null) => void;
  readonly allowExact: () => Promise<unknown>;
}

const DEFAULT_DEPS: AdhanCheckDeps = {
  run: (s) => checkAdhan(s),
  test: (s) => testAdhan(s),
  open: (page, channel) => void (IPHONE ? Linking.openSettings().catch(() => undefined) : prayerVibration.openSystemPage(page, channel)),
  allowExact: () => askExactAlarms(),
};

interface Props {
  readonly settings: Settings;
  /** Plans every alert again (the settings re-saved). */
  readonly reschedule: () => void;
  readonly deps?: AdhanCheckDeps;
  readonly keepDeps?: KeepAliveDeps;
}

export function AdhanCheckCard({ settings, reschedule, deps = DEFAULT_DEPS, keepDeps }: Props) {
  const { t, f, tokens: c } = useUi();
  const s = t.settings.adhanCheck;
  const [check, setCheck] = useState<AdhanCheck | null>(null);
  const [tested, setTested] = useState(false);
  // Folded to one small row (Mohamed, 16 Dec: it took the top of the alerts with text he did not need).
  const [open, setOpen] = useState(false);

  const refresh = useCallback(() => {
    deps
      .run(settings)
      .then(setCheck)
      .catch(() => undefined);
  }, [deps, settings]);
  useEffect(refresh, [refresh]);
  useOnForeground(refresh);

  if (!check) return null;
  const ok = adhanOk(check);
  const problems: { key: string; text: string; fix: string; onFix: () => void }[] = [];
  if (!check.notifications) problems.push({ key: 'notifications', text: s.notificationsOff, fix: s.open, onFix: () => deps.open('notifications', null) });
  if (check.channel && !check.channel.ok) problems.push({ key: 'channel', text: s.channelOff, fix: s.open, onFix: () => deps.open('channel', check.channel?.id ?? null) });
  if (!check.exact) problems.push({ key: 'exact', text: s.exactOff, fix: s.allow, onFix: () => deps.allowExact().finally(refresh) });
  if (!check.battery) problems.push({ key: 'battery', text: s.batteryOn, fix: s.open, onFix: () => deps.open('battery', null) });
  if (check.next && !check.next.scheduled)
    problems.push({
      key: 'schedule',
      text: s.notScheduled,
      fix: s.reschedule,
      onFix: () => {
        reschedule();
        setTimeout(refresh, 800);
      },
    });

  return (
    <View testID="adhan-check" style={[styles.card, { backgroundColor: c.card, borderColor: ok ? c.line : '#E5A1A3' }]}>
      <Pressable
        testID="adhan-check-head"
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((x) => !x)}
        style={styles.head}
      >
        <View style={[styles.dot, { backgroundColor: ok ? '#16A34A' : '#E5484D' }]}>
          <Icon name={ok ? 'check' : 'close'} size={11} color="#FFFFFF" strokeWidth={2.8} />
        </View>
        <View style={styles.flex}>
          <Text testID="adhan-check-title" style={[styles.title, { color: c.ink }]}>
            {check.allSilent ? s.allSilent : ok ? s.ready : s.blocked}
          </Text>
          {check.next ? (
            <Text style={[styles.sub, { color: c.muted }]}>
              {s.next(t.prayers[check.next.prayer], f.clock(check.next.at))}
            </Text>
          ) : null}
          {check.next && check.until ? (
            <Text testID="adhan-check-until" style={[styles.sub, { color: c.muted }]}>{t.settings.adhanService.until(f.dayMonth(check.until))}</Text>
          ) : null}
        </View>
        <Icon name={open ? 'up' : 'down'} size={16} color={c.muted} />
      </Pressable>
      {open ? (
        <>
          {problems.map((p) => (
            <View key={p.key} testID={`adhan-check-${p.key}`} style={[styles.problem, { borderTopColor: c.line }]}>
              <Text style={[styles.problemText, { color: c.ink }]}>{p.text}</Text>
              <Pressable testID={`adhan-check-fix-${p.key}`} accessibilityRole="button" onPress={p.onFix} style={[styles.fix, { borderColor: c.accent }]}>
                <Text style={[styles.fixText, { color: c.accent }]}>{p.fix}</Text>
              </Pressable>
            </View>
          ))}
          {/* The maker's own settings that keep the adhan while the app is closed (8 Dec). */}
          {IPHONE ? null : (
            <View style={[styles.problem, { borderTopColor: c.line }]}>
              <KeepAliveTips deps={keepDeps} testID="adhan-check-keep" />
            </View>
          )}
          {check.next ? (
            <Pressable
              testID="adhan-check-test"
              accessibilityRole="button"
              onPress={() =>
                deps
                  .test(settings)
                  .then(setTested)
                  .catch(() => undefined)
              }
              style={[styles.test, { borderColor: c.accent }]}
            >
              <Text style={[styles.testText, { color: c.accent }]}>{tested ? s.testSent : s.test}</Text>
            </Pressable>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 4, gap: 8, marginTop: 8, marginBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TOUCH },
  dot: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  title: { fontFamily: FONTS.semibold, fontSize: 13.5, textAlign: 'justify', writingDirection: 'auto' },
  sub: { fontFamily: FONTS.regular, fontSize: 12, textAlign: 'justify', writingDirection: 'auto' },
  problem: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, gap: 8 },
  problemText: { fontFamily: FONTS.medium, fontSize: 13, lineHeight: 20, textAlign: 'justify', writingDirection: 'auto' },
  fix: { alignSelf: 'flex-start', minHeight: MIN_TOUCH, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1.5, justifyContent: 'center' },
  fixText: { fontFamily: FONTS.bold, fontSize: 14 },
  test: { minHeight: MIN_TOUCH, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  testText: { fontFamily: FONTS.bold, fontSize: 14 },
});
