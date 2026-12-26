/**
 * Settings: general (language, appearance, colour theme), prayer alerts, the
 * adhan voice, reminders, location and calculation, minute adjustments,
 * widget look and reading size.
 */
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import type { Place } from '../../data/places';
import { asrOf, computeDayTimes } from '../../domain/prayerTimes';
import { forgetSound, pickAudioFile, pickRingtone } from '../../services/soundPick';
import type { DeviceLocation, MuezzinId, PrayerId } from '../../domain/types';
import { useApp } from '../../state/AppState';
import { ExactAlarmWarning, type ExactAlarmControl } from '../components/ExactAlarmWarning';
import type { AdhanCheckDeps } from '../components/AdhanCheckCard';
import type { TestToolsDeps } from '../components/TestToolsCard';
import { AzkarSettingsPanel } from '../components/AzkarSettingsPanel';
import { MethodPicker } from '../components/MethodPicker';
import { PlacePicker } from '../components/PlacePicker';
import { PreAlarmSheet, type SoundPickers } from '../components/PreAlarmSheet';
import { PrayerAdhanSheet } from '../components/PrayerAdhanSheet';
import { Deferred, useStaged } from '../deferred';
import { useUi } from '../useUi';
import { GeneralSection } from './settings/GeneralSection';
import { AlertSoundsSection } from './settings/AlertSoundsSection';
import { AlertsSection } from './settings/AlertsSection';
import { MuezzinSection } from './settings/MuezzinSection';
import { LocationSection } from './settings/LocationSection';
import { OffsetsSection } from './settings/OffsetsSection';
import { WidgetSection } from './settings/WidgetSection';
import { SettingsFooter } from './settings/SettingsFooter';

/** Android exact-alarm permission: without it the adhan can ring minutes late. */
export type { ExactAlarmControl } from '../components/ExactAlarmWarning';

interface Props {
  onRequestLocation: () => Promise<DeviceLocation | null>;
  onPreviewAdhan: (id: MuezzinId) => void;
  onStopPreview: () => void;
  exactAlarms?: ExactAlarmControl;
  /** «فحص الأذان»'s checks and actions (tests pass their own). */
  adhanCheck?: AdhanCheckDeps;
  /** Tests: shows «أدوات التجربة» with these, whatever the build. */
  testTools?: TestToolsDeps;
  /** The ringtone and file pickers (tests pass their own). */
  pickers?: SoundPickers;
}

const DEFAULT_PICKERS: SoundPickers = { ringtone: pickRingtone, file: pickAudioFile };

export function SettingsScreen({ onRequestLocation, onPreviewAdhan, onStopPreview, exactAlarms, adhanCheck, testTools, pickers = DEFAULT_PICKERS }: Props) {
  const { settings, updateSettings } = useApp();
  const { t, lang, tokens: c } = useUi();
  const [playing, setPlaying] = useState<MuezzinId | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState(false);
  const [picking, setPicking] = useState(false);
  const [pickingMethod, setPickingMethod] = useState(false);
  const [alarmFor, setAlarmFor] = useState<PrayerId | null>(null);
  const [adhanFor, setAdhanFor] = useState<PrayerId | null>(null);
  const todayTimes = computeDayTimes(new Date(), settings.location, settings.offsets, settings.method, settings.asr);
  const pickAdhanFile = async () => {
    const picked = await pickers.file();
    if (!picked) return;
    forgetSound(settings.adhanFile);
    updateSettings((s) => ({ ...s, adhanSource: 'file', adhanFile: picked }));
  };

  useEffect(() => () => onStopPreview(), [onStopPreview]);

  const togglePreview = (id: MuezzinId) => {
    if (playing === id) {
      onStopPreview();
      setPlaying(null);
    } else {
      onPreviewAdhan(id);
      setPlaying(id);
    }
  };

  const refreshLocation = async () => {
    setPicking(false);
    setLocating(true);
    setLocError(false);
    const loc = await onRequestLocation();
    setLocating(false);
    if (!loc) {
      setLocError(true);
      return;
    }
    const { method, ...location } = loc;
    updateSettings((s) => ({ ...s, location, method: method ?? s.method, asr: method ? asrOf(method) : s.asr }));
  };

  const pickPlace = (p: Place) => {
    setPicking(false);
    setLocError(false);
    updateSettings((s) => ({ ...s, location: { latitude: p.latitude, longitude: p.longitude, label: p.name, placeId: p.id }, method: p.method, asr: asrOf(p.method) }));
  };

  const stage = useStaged(5);

  return (
    <ScrollView style={{ backgroundColor: 'transparent' }} contentContainerStyle={styles.content} testID="settings-screen">
      <ExactAlarmWarning control={exactAlarms} />

      <GeneralSection />

      <AlertsSection onAdhan={setAdhanFor} onAlarm={setAlarmFor} />
      <AlertSoundsSection />

      {/* What lies under the first screen comes in right after the tap, one part a frame (23 Dec). */}
      <Deferred ready={stage >= 1} height={220} testID="settings-loading-muezzin">
      <MuezzinSection playing={playing} onToggle={togglePreview} onPickFile={() => void pickAdhanFile()} />
      </Deferred>
      <PrayerAdhanSheet prayer={adhanFor} at={adhanFor ? todayTimes[adhanFor] : new Date()} onClose={() => setAdhanFor(null)} pickers={pickers} />
      <PreAlarmSheet prayer={alarmFor} at={alarmFor ? todayTimes[alarmFor] : new Date()} onClose={() => setAlarmFor(null)} pickers={pickers} />

      <Deferred ready={stage >= 2} height={300} testID="settings-loading-azkar">
        <AzkarSettingsPanel withKahf />
      </Deferred>

      <Deferred ready={stage >= 3} height={300} testID="settings-loading-place">
      <LocationSection locating={locating} locError={locError} onChoose={() => setPicking(true)} onGps={refreshLocation} onMethod={() => setPickingMethod(true)} />

      <OffsetsSection />
      </Deferred>

      <Deferred ready={stage >= 4} height={300} testID="settings-loading-widget">
        <WidgetSection />
      </Deferred>

      <MethodPicker
        visible={pickingMethod}
        value={settings.method}
        onPick={(m) => {
          updateSettings((s) => ({ ...s, method: m }));
          setPickingMethod(false);
        }}
        onClose={() => setPickingMethod(false)}
        tokens={c}
        t={t}
        lang={lang}
      />
      <PlacePicker visible={picking} selectedId={settings.location.placeId} onPick={pickPlace} onUseGps={refreshLocation} onClose={() => setPicking(false)} tokens={c} t={t} lang={lang} />

      <Deferred ready={stage >= 5} height={200} testID="settings-loading-footer">
        <SettingsFooter adhanCheck={adhanCheck} testTools={testTools} />
      </Deferred>
    </ScrollView>
  );
}

export { FACEBOOK_URL, PRIVACY_POLICY_URL, WEBSITE_URL } from '../links';

const styles = StyleSheet.create({
  content: { padding: 20, paddingTop: 8, paddingBottom: 40, gap: 10 },
});
