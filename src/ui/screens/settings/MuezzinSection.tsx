/** Settings, the adhan voice: the muezzins with a preview, an audio file of one's own, and how long the adhan plays. */
import { Pressable, Text, View } from 'react-native';
import { MUEZZINS } from '../../../data/muezzins';
import { ADHAN_SECONDS } from '../../../domain/settings';
import type { MuezzinId } from '../../../domain/types';
import { Segmented } from '../../components/Segmented';
import { styles, useSettingsLook } from './look';

export function MuezzinSection({ playing, onToggle, onPickFile }: { playing: MuezzinId | null; onToggle: (id: MuezzinId) => void; onPickFile: () => void }) {
  const { settings, updateSettings, t, lang, c, card, row, divider, title, hint, h2, seg } = useSettingsLook();
  return (
    <>
      <Text style={h2}>{t.settings.muezzin}</Text>
      <View style={card}>
        {MUEZZINS.map((m, i) => {
          const selected = settings.muezzin === m.id && settings.adhanSource !== 'file';
          const isPlaying = playing === m.id;
          return (
            <View key={m.id} style={[row, i < MUEZZINS.length - 1 && divider]}>
              <Pressable
                testID={`muezzin-${m.id}`}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${m.name[lang]}${t.common.comma}${m.place[lang]}`}
                onPress={() => updateSettings((s) => ({ ...s, muezzin: m.id, adhanSource: 'muezzin' }))}
                style={styles.muezzinPick}
              >
                <View style={[styles.radio, { borderColor: selected ? c.accent : c.muted }]}>{selected ? <View style={[styles.radioDot, { backgroundColor: c.accent }]} /> : null}</View>
                <View style={styles.grow}>
                  <Text style={title}>{m.name[lang]}</Text>
                  <Text style={hint}>{m.place[lang]}</Text>
                </View>
              </Pressable>
              <Pressable
                testID={`preview-${m.id}`}
                accessibilityRole="button"
                accessibilityLabel={isPlaying ? t.settings.stopA11y(m.name[lang]) : t.settings.previewA11y(m.name[lang])}
                onPress={() => onToggle(m.id)}
                style={[styles.previewBtn, { borderColor: c.accent }, isPlaying && { backgroundColor: c.accent }]}
              >
                <Text style={[styles.previewText, { color: isPlaying ? c.onAccent : c.accent }]}>{isPlaying ? t.settings.stop : t.settings.preview}</Text>
              </Pressable>
            </View>
          );
        })}
        <View style={row}>
          <Pressable
            testID="adhan-file"
            accessibilityRole="radio"
            accessibilityState={{ selected: settings.adhanSource === 'file' }}
            accessibilityLabel={t.settings.adhanFile}
            onPress={() => (settings.adhanFile ? updateSettings((s) => ({ ...s, adhanSource: 'file' })) : void onPickFile())}
            style={styles.muezzinPick}
          >
            <View style={[styles.radio, { borderColor: settings.adhanSource === 'file' ? c.accent : c.muted }]}>{settings.adhanSource === 'file' ? <View style={[styles.radioDot, { backgroundColor: c.accent }]} /> : null}</View>
            <View style={styles.grow}>
              <Text style={title}>{t.settings.adhanFile}</Text>
              <Text numberOfLines={1} ellipsizeMode="middle" adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1.1} style={hint}>
                {settings.adhanFile ? settings.adhanFile.name || t.settings.adhanFileHint : t.settings.preAlarm.notPicked}
              </Text>
            </View>
          </Pressable>
          <Pressable testID="adhan-file-pick" accessibilityRole="button" accessibilityLabel={t.settings.adhanFilePick} onPress={() => void onPickFile()} style={[styles.previewBtn, { borderColor: c.accent }]}>
            <Text style={[styles.previewText, { color: c.accent }]}>{t.settings.adhanFilePick}</Text>
          </Pressable>
        </View>
      </View>
      <View style={card}>
        <View style={[row, styles.rowStack]}>
          <View style={styles.durationHead}>
            <Text style={title}>{t.settings.adhanDuration}</Text>
            <Text style={hint}>{t.settings.adhanDurationHint}</Text>
          </View>
          <Segmented testID="adhan-seconds" label={t.settings.adhanDuration} value={String(settings.adhanSeconds)} onChange={(v) => updateSettings((s) => ({ ...s, adhanSeconds: Number(v) }))} options={ADHAN_SECONDS.map((n) => ({ value: String(n), label: t.settings.preAlarm.seconds(n) }))} colors={seg} fill />
        </View>
      </View>
    </>
  );
}
