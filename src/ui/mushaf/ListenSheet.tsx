/** «الاستماع»: the reciter, the range, repeats and pauses. */
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SURAS } from '../../data/quranMeta';
import { chooseReciter, PAUSE_STEPS, reciterOrder, reciterStyle, type ListenSettings } from '../../domain/quranSettings';
import { onPreview, stopPreview, togglePreview } from '../../services/reciterPreview';
import { refOf } from '../../domain/wird';
import { clearSaved, savedBytes } from '../../services/recitationCache';
import { BottomSheet } from '../components/BottomSheet';
import { Icon } from '../components/Icon';
import type { MushafColors } from './mushafArt';
import { FONTS } from '../theme';
import { useUi } from '../useUi';

import { styles } from './mushafStyles';
import { MushafSegmented, MushafStepper, ToggleRow } from './MushafControls';

/** Reciters shown before «عرض كل القرّاء» (Mohamed, 15 Dec: the last ones he listened to). */
/** The last ayah of the sura an ayah is in. */
export const lastOfSura = (g: number) => {
  const s = SURAS[refOf(g).sura - 1];
  return s.start + s.ayas - 1;
};

const RECITERS_SHOWN = 4;

export function ListenSheet(p: {
  c: MushafColors;
  from: number | null;
  /** The last ayah of a range (picked on the page, or the end of the sura). */
  to: number | null;
  /** Close the sheet and pick the ayahs on the page. */
  onPick: () => void;
  /** Save these settings and ayahs as a recitation. */
  onSave: (from: number, to: number) => void;
  settings: ListenSettings;
  onChange: (patch: Partial<ListenSettings>) => void;
  onClose: () => void;
  onStart: (from: number, to: number | null) => void;
  onStop: () => void;
  ayahLabel: (g: number) => string;
  active: boolean;
}) {
  const { t, rtl, f } = useUi();
  const { c, settings: l } = p;
  const [saved, setSaved] = useState(0);
  useEffect(() => {
    if (p.from !== null) setSaved(savedBytes());
  }, [p.from]);
  const from = p.from ?? 0;
  const end = Math.max(from, p.to ?? from);
  const pauseIdx = Math.max(0, PAUSE_STEPS.indexOf(l.pause));
  // The reciters as a list (Mohamed, 15 Dec, design ب): the last chosen first, then the ones
  // chosen before it, four shown and the rest a tap away. The order is taken when the sheet
  // opens, so a name does not jump from under the finger while choosing.
  const open = p.from !== null;
  const [order, setOrder] = useState(() => reciterOrder(l));
  const [allReciters, setAllReciters] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (open) {
      setOrder(reciterOrder(l));
      setAllReciters(false);
    } else stopPreview();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    onPreview(setPreview);
    return () => {
      onPreview(null);
      stopPreview();
    };
  }, []);
  const shownReciters = allReciters ? order : order.slice(0, RECITERS_SHOWN);
  return (
    <BottomSheet visible={p.from !== null} onClose={p.onClose} background={c.card} rtl={rtl} testID="listen-sheet">
      <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.listenBody}>
        <Text style={[styles.sheetTitle, { color: c.ink }]}>{t.quran.listen.title}</Text>

        <Text style={[styles.section, { color: c.green }]}>{t.quran.listen.reciter}</Text>
        <View testID="reciter-list">
          {shownReciters.map((id) => {
            const on = id === l.reciter;
            const style = reciterStyle(id);
            const name = t.quran.listen.reciterShort[id];
            const hearing = preview === id;
            return (
              <View key={id} style={[styles.reciterItem, { borderBottomColor: c.line }]}>
                <Pressable
                  testID={`reciter-${id}`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={t.quran.listen.reciters[id]}
                  onPress={() => {
                    stopPreview();
                    p.onChange(chooseReciter(l, id));
                  }}
                  style={styles.reciterMain}
                >
                  <View style={[styles.reciterRadio, { borderColor: on ? c.green : c.muted, borderWidth: on ? 6 : 2 }]} />
                  {/* The style under the name, and «al-» kept with the name after it (a word joiner: the font has no U+2011). */}
                  <View style={styles.reciterText}>
                    <Text style={[styles.reciterName, { color: c.ink, fontFamily: on ? FONTS.bold : FONTS.regular }]}>{name.replace(/-/g, '-\u2060')}</Text>
                    {style ? (
                      <Text style={[styles.reciterTag, { color: c.muted, borderColor: c.line }]}>{t.quran.listen.reciterStyles[style]}</Text>
                    ) : null}
                  </View>
                </Pressable>
                {p.active ? null : (
                  <Pressable
                    testID={`reciter-preview-${id}`}
                    accessibilityRole="button"
                    accessibilityLabel={hearing ? t.quran.listen.stopPreviewA11y : t.quran.listen.previewA11y(name)}
                    onPress={() => togglePreview(id, from)}
                    style={styles.previewHit}
                  >
                    <View style={[styles.previewBtn, { borderColor: c.green, backgroundColor: hearing ? c.green : 'transparent' }]}>
                      <Icon name={hearing ? 'close' : 'play'} size={14} color={hearing ? c.onGreen : c.green} />
                    </View>
                  </Pressable>
                )}
              </View>
            );
          })}
          <Pressable
            testID="reciters-all"
            accessibilityRole="button"
            accessibilityState={{ expanded: allReciters }}
            onPress={() => setAllReciters(!allReciters)}
            style={styles.reciterMore}
          >
            <Text style={[styles.reciterMoreText, { color: c.green }]}>
              {allReciters ? t.quran.listen.fewerReciters : t.quran.listen.allReciters(f.num(order.length))}
            </Text>
            <Icon name={allReciters ? 'up' : 'down'} size={16} color={c.green} />
          </Pressable>
        </View>

        <Text style={[styles.section, { color: c.green }]}>{t.quran.listen.what}</Text>
        <MushafSegmented
          c={c}
          value={l.scope}
          items={[
            { value: 'one', label: t.quran.listen.one, testID: 'scope-one' },
            {
              value: 'range',
              label: t.quran.listen.range,
              testID: 'scope-range',
            },
            { value: 'open', label: t.quran.listen.open, testID: 'scope-open' },
          ]}
          // «إلى آية محددة» is chosen on the page: first ayah, then last (tap it again to choose again).
          // Tapping «آية» again picks another single ayah.
          onChange={(v) => {
            p.onChange({ scope: v });
            if (v === 'range' || (v === 'one' && l.scope === 'one')) p.onPick();
          }}
        />
        <View style={styles.pickRow}>
          <View style={styles.flex1}>
            <Text testID="listen-from" style={[styles.refLine, { color: c.ink }]}>{`${t.quran.listen.from}: ${p.from === null ? '' : p.ayahLabel(from)}`}</Text>
            {l.scope === 'range' ? <Text testID="listen-to" style={[styles.refLine, { color: c.ink }]}>{`${t.quran.listen.to}: ${p.ayahLabel(end)}`}</Text> : null}
          </View>
        </View>

        <Text style={[styles.section, { color: c.green }]}>{t.quran.listen.learn}</Text>
        <MushafStepper
          c={c}
          label={t.quran.listen.repeatAyah}
          value={t.quran.listen.times(l.repeatAyah)}
          testID="repeat-ayah"
          onMinus={() => p.onChange({ repeatAyah: Math.max(1, l.repeatAyah - 1) })}
          onPlus={() => p.onChange({ repeatAyah: Math.min(10, l.repeatAyah + 1) })}
        />
        {l.scope !== 'open' ? (
          <MushafStepper
            c={c}
            label={t.quran.listen.repeatRange}
            value={t.quran.listen.times(l.repeatRange)}
            testID="repeat-range"
            // 1 … 10, then 0 (without end)
            onMinus={() =>
              p.onChange({
                repeatRange: l.repeatRange === 0 ? 10 : Math.max(1, l.repeatRange - 1),
              })
            }
            onPlus={() =>
              p.onChange({
                repeatRange: l.repeatRange === 0 ? 0 : l.repeatRange >= 10 ? 0 : l.repeatRange + 1,
              })
            }
          />
        ) : null}
        <MushafStepper
          c={c}
          label={t.quran.listen.pause}
          value={t.quran.listen.pauseValue(l.pause)}
          testID="pause"
          onMinus={() => p.onChange({ pause: PAUSE_STEPS[Math.max(0, pauseIdx - 1)] })}
          onPlus={() =>
            p.onChange({
              pause: PAUSE_STEPS[Math.min(PAUSE_STEPS.length - 1, pauseIdx + 1)],
            })
          }
        />
        <Text style={[styles.hint, { color: c.muted }]}>{t.quran.listen.pauseHint}</Text>
        <ToggleRow c={c} label={t.quran.listen.follow} value={l.follow} testID="listen-follow" onChange={(v) => p.onChange({ follow: v })} />
        <ToggleRow c={c} label={t.quran.listen.background} value={l.background} testID="listen-background" onChange={(v) => p.onChange({ background: v })} />
        <ToggleRow c={c} label={t.quran.listen.keep} value={l.keep} testID="listen-keep" onChange={(v) => p.onChange({ keep: v })} />
        {saved > 0 ? (
          <View style={styles.toggleRow}>
            <Text testID="listen-saved" style={[styles.rowLabel, { color: c.muted }]}>
              {t.quran.listen.saved(f.num(Math.round((saved / 1048576) * 10) / 10))}
            </Text>
            <Pressable
              testID="listen-clear"
              accessibilityRole="button"
              onPress={() => {
                clearSaved();
                setSaved(savedBytes());
              }}
              style={[styles.chip, { backgroundColor: c.chip }]}
            >
              <Text style={[styles.chipText, { color: c.ink }]}>{t.quran.listen.clearSaved}</Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable testID="listen-start" accessibilityRole="button" onPress={() => p.onStart(from, l.scope === 'range' ? end : null)} style={[styles.markBtn, { backgroundColor: c.green }]}>
          <Text style={[styles.markText, { color: c.onGreen }]}>{t.quran.listen.start}</Text>
        </Pressable>
        <Pressable
          testID="listen-save"
          accessibilityRole="button"
          onPress={() => p.onSave(from, l.scope === 'range' ? end : l.scope === 'one' ? from : lastOfSura(from))}
          style={[styles.markBtn, { borderWidth: 1.5, borderColor: c.green }]}
        >
          <Text style={[styles.markText, { color: c.green }]}>{t.quran.listen.saveAs}</Text>
        </Pressable>
        {p.active ? (
          <Pressable testID="listen-stop" accessibilityRole="button" onPress={p.onStop} style={[styles.markBtn, { backgroundColor: c.chip }]}>
            <Text style={[styles.markText, { color: c.ink }]}>{t.quran.listen.stop}</Text>
          </Pressable>
        ) : null}
        <Text style={[styles.hint, { color: c.muted }]}>{t.quran.listen.online}</Text>
      </ScrollView>
    </BottomSheet>
  );
}

