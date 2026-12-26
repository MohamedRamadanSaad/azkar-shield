/**
 * «اختبار حرّ» (Mohamed, 21 Dec, design ب «اختيارات جاهزة أولًا»): one-tap presets, or suras /
 * chapters picked by hand; a bar shows how the questions spread over the choice; the questions come
 * from what is memorised only, spread over the choice and asked in its order.
 */
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SURAS } from '../../../data/quranMeta';
import { NAWAWI } from '../../../data/nawawi';
import { FREE_COUNTS, freePick, freePool, lastStageIds, learnedOn, missedIds, spreadOf, suraOfLesson, type FreePreset, type FreeSide } from '../../../domain/talibFree';
import { allPrograms } from '../../../domain/talib';
import { kindOf } from '../../../domain/talibSources';
import { useApp } from '../../../state/AppState';
import { BottomSheet } from '../../components/BottomSheet';
import { Icon } from '../../components/Icon';
import { hadithData } from '../../hadithData';
import { FONTS, MIN_TOUCH } from '../../theme';
import { useUi } from '../../useUi';
import { styles as shared } from './shared';
import { isRtl } from '../../../domain/types';

const NAWAWI_IDS = NAWAWI.map((n) => n.id);
/** A hadith's group for «أبواب أختارها بنفسي»: the Forty, Riyadh, or the programme's topic it came from. */
const FORTY = -1;
const RIYADH = -2;

export function TalibFree({ onStart }: { onStart: (ids: number[]) => void }) {
  const { t, f, tokens: c, lang } = useUi();
  const { settings, now } = useApp();
  const programs = useMemo(() => allPrograms(settings.talib, settings.talibPrograms), [settings.talib, settings.talibPrograms]);
  const [side, setSide] = useState<FreeSide>(() => (learnedOn(programs, 'quran', NAWAWI_IDS).length || !learnedOn(programs, 'hadith', NAWAWI_IDS).length ? 'quran' : 'hadith'));
  const [preset, setPreset] = useState<FreePreset>('all');
  const [picked, setPicked] = useState<ReadonlySet<number>>(new Set());
  const [picking, setPicking] = useState(false);
  const [count, setCount] = useState<number>(10);
  const data = hadithData(lang);

  const learned = useMemo(() => learnedOn(programs, side, NAWAWI_IDS), [programs, side]);
  // The topic each learned hadith came from: the first programme topic holding it.
  const topicOf = useMemo(() => {
    const m = new Map<number, number>();
    for (const p of programs)
      for (const ch of p.chapters) for (const h of data.index.inCategory(ch)) if (!m.has(h.id)) m.set(h.id, ch);
    return m;
  }, [programs, data]);
  const groupOf = (id: number) => (side === 'quran' ? suraOfLesson(id) : NAWAWI_IDS.includes(id) ? FORTY : kindOf(id) === 'riyadh' ? RIYADH : (topicOf.get(id) ?? 0));
  const groupName = (g: number) =>
    side === 'quran' ? (isRtl(lang) ? SURAS[g - 1].name : SURAS[g - 1].tname) : g === FORTY ? t.talib.presetForty : g === RIYADH ? t.talib.groupRiyadh : (data.index.category.get(g)?.title ?? '');
  const opts = { stage: lastStageIds(settings.talib), missed: missedIds(programs), nawawi: NAWAWI_IDS, picked, groupOf };
  const poolOf = (p: FreePreset) => freePool(learned, p, opts);
  const presets: FreePreset[] = side === 'quran' ? ['all', 'juz30', 'stage', 'missed'] : ['all', 'forty', 'stage', 'missed'];
  const presetName = (p: FreePreset) =>
    ({ all: t.talib.presetAll, juz30: t.talib.presetJuz30, forty: t.talib.presetForty, stage: t.talib.presetStage, missed: t.talib.presetMissed, custom: side === 'quran' ? t.talib.customQuran : t.talib.customHadith })[p];
  const pool = poolOf(preset);
  const seed = Math.floor(now.getTime() / 60_000);
  const chosen = useMemo(() => freePick(pool, count, seed), [pool.join(','), count, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const marks = spreadOf(pool, chosen);
  const groups = useMemo(() => [...new Set(learned.map(groupOf))], [learned, side, topicOf]); // eslint-disable-line react-hooks/exhaustive-deps

  const chip = (key: string, on: boolean, label: string, sub: string | null, onPress: () => void, disabled = false) => (
    <Pressable
      key={key}
      testID={`talib-free-${key}`}
      accessibilityRole="radio"
      accessibilityState={{ checked: on, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[ui.preset, { backgroundColor: on ? c.accentSoft : c.card, borderColor: on ? c.accent : c.line, opacity: disabled ? 0.5 : 1 }]}
    >
      <Text style={[ui.presetText, { color: on ? c.accent : c.ink }]}>{label}</Text>
      {sub ? <Text style={[shared.small, { color: c.muted }]}>{sub}</Text> : null}
    </Pressable>
  );

  return (
    <ScrollView testID="talib-free" contentContainerStyle={shared.page}>
      <View style={[ui.tabs, { backgroundColor: c.chip }]}>
        {(['quran', 'hadith'] as const).map((k) => (
          <Pressable
            key={k}
            testID={`talib-free-side-${k}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: side === k }}
            onPress={() => {
              setSide(k);
              setPreset('all');
              setPicked(new Set());
            }}
            style={[ui.tab, side === k ? { backgroundColor: c.card } : null]}
          >
            <Text style={[ui.tabText, { color: side === k ? c.ink : c.muted }]}>{k === 'quran' ? t.talib.freeQuran : t.talib.freeHadith}</Text>
          </Pressable>
        ))}
      </View>
      <Text accessibilityRole="header" style={[shared.label, { color: c.ink }]}>{t.talib.freeFrom}</Text>
      <View style={ui.grid}>
        {presets.map((p) => {
          const n = poolOf(p).length;
          return chip(p, preset === p, presetName(p), t.talib.fromMine(f.num(n)), () => setPreset(p), n === 0);
        })}
      </View>
      <Pressable
        testID="talib-free-custom"
        accessibilityRole="button"
        onPress={() => setPicking(true)}
        style={[ui.custom, { borderColor: preset === 'custom' ? c.accent : c.line, backgroundColor: preset === 'custom' ? c.accentSoft : 'transparent' }]}
      >
        <Icon name="plus" size={16} color={c.accent} />
        <Text style={[ui.presetText, shared.grow, { color: c.accent }]}>{presetName('custom')}</Text>
        {preset === 'custom' && picked.size ? <Text style={[shared.small, { color: c.muted }]}>{[...picked].map(groupName).join(t.common.comma)}</Text> : null}
      </Pressable>

      {pool.length ? (
        <View testID="talib-free-spread" style={[shared.card, { backgroundColor: c.card, borderColor: c.line }]}>
          <Text style={[shared.small, { color: c.muted }]}>{t.talib.spreadTitle}</Text>
          <View style={[ui.bar, { backgroundColor: c.chip }]}>
            {marks.map((m, i) => (
              <View key={i} style={[ui.tick, { backgroundColor: c.accent, start: `${m * 100}%` }]} />
            ))}
          </View>
          <View style={shared.row}>
            <Text style={[shared.small, shared.grow, { color: c.muted }]}>{t.talib.spreadStart}</Text>
            <Text style={[shared.small, { color: c.muted }]}>{t.talib.spreadEnd}</Text>
          </View>
        </View>
      ) : (
        <Text testID="talib-free-none" style={[shared.body, { color: c.muted }]}>{t.talib.freeNone}</Text>
      )}

      <Text accessibilityRole="header" style={[shared.label, { color: c.ink }]}>{t.talib.countTitle}</Text>
      <View style={shared.row}>
        {FREE_COUNTS.map((n) => chip(`count-${n}`, count === n, f.num(n), null, () => setCount(n)))}
      </View>
      <Text style={[shared.hint, { color: c.muted }]}>{side === 'quran' ? t.talib.spreadHintQuran : t.talib.spreadHintHadith}</Text>
      <Text style={[shared.hint, { color: c.muted }]}>{t.talib.freeNote}</Text>
      <Pressable
        testID="talib-free-start"
        accessibilityRole="button"
        accessibilityState={{ disabled: !chosen.length }}
        disabled={!chosen.length}
        onPress={() => onStart(chosen)}
        style={[ui.start, { backgroundColor: chosen.length ? c.accent : c.chip }]}
      >
        <Text style={[ui.startText, { color: chosen.length ? c.onAccent : c.muted }]}>{t.talib.freeStart(f.num(chosen.length))}</Text>
      </Pressable>

      {picking ? (
        <BottomSheet visible onClose={() => setPicking(false)} background={c.card} rtl={isRtl(lang)} testID="talib-free-picker">
          <Text accessibilityRole="header" style={[shared.label, { color: c.ink }]}>{presetName('custom')}</Text>
          {groups.length ? (
            <ScrollView style={ui.pickList} contentContainerStyle={ui.pickBody}>
              {groups.map((g) => {
                const on = picked.has(g);
                const n = learned.filter((id) => groupOf(id) === g).length;
                return (
                  <Pressable
                    key={g}
                    testID={`talib-free-group-${g}`}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    onPress={() => {
                      const next = new Set(picked);
                      if (on) next.delete(g);
                      else next.add(g);
                      setPicked(next);
                    }}
                    style={[ui.pickRow, { borderColor: on ? c.accent : c.line, backgroundColor: on ? c.accentSoft : c.card }]}
                  >
                    <View style={[shared.check, { borderColor: on ? c.accent : c.muted, backgroundColor: on ? c.accent : 'transparent' }]}>
                      {on ? <Icon name="check" size={13} color={c.onAccent} strokeWidth={3} /> : null}
                    </View>
                    <Text style={[ui.presetText, shared.grow, { color: c.ink }]}>{groupName(g)}</Text>
                    <Text style={[shared.small, { color: c.muted }]}>{t.talib.fromMine(f.num(n))}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : (
            <Text style={[shared.body, { color: c.muted }]}>{t.talib.freeNone}</Text>
          )}
          <Pressable
            testID="talib-free-picked"
            accessibilityRole="button"
            onPress={() => {
              setPicking(false);
              if (picked.size) setPreset('custom');
            }}
            style={[ui.start, { backgroundColor: c.accent }]}
          >
            <Text style={[ui.startText, { color: c.onAccent }]}>{picked.size ? t.talib.pickDone : t.talib.cancel}</Text>
          </Pressable>
        </BottomSheet>
      ) : null}
    </ScrollView>
  );
}

const ui = StyleSheet.create({
  tabs: { flexDirection: 'row', borderRadius: 14, padding: 4, gap: 4 },
  tab: { flex: 1, minHeight: MIN_TOUCH - 6, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontFamily: FONTS.bold, fontSize: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  preset: { flexGrow: 1, flexBasis: '45%', minHeight: MIN_TOUCH + 8, borderRadius: 14, borderWidth: 1.5, paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center', gap: 2 },
  presetText: { fontFamily: FONTS.bold, fontSize: 14, lineHeight: 21 },
  custom: { minHeight: MIN_TOUCH, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  bar: { height: 14, borderRadius: 7, overflow: 'hidden' },
  tick: { position: 'absolute', top: 2, width: 4, height: 10, borderRadius: 2, marginStart: -2 },
  start: { minHeight: MIN_TOUCH + 4, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  startText: { fontFamily: FONTS.bold, fontSize: 15, textAlign: 'center' },
  pickList: { maxHeight: 380 },
  pickBody: { gap: 8 },
  pickRow: { minHeight: MIN_TOUCH, borderRadius: 12, borderWidth: 1.5, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
});
