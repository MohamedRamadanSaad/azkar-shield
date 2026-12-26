/**
 * «تحليل الكلمات» in the ayah sheet (design ب, Mohamed 17 Dec): the ayah's words in a table, each with
 * its kind, root and case from the Quranic Arabic Corpus; a tap opens the word's parts, dictionary
 * form, verb type, person, gender and number. The word is the Complex's text in its font; the
 * corpus's names in the interface language (in Arabic, its documentation's own). Text is 15 at the
 * least and grows with the phone's text size (Islamic review, 17 Dec).
 */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { readSarf, rowWords, type SarfRow, type SarfWord } from '../../domain/sarf';
import { FONTS } from '../theme';
import { useUi } from '../useUi';
import { comma } from '../../i18n/format';

export function SarfTable({ ayahText, rows }: { ayahText: string; rows: readonly SarfRow[] }) {
  const { t, tokens: c, lang } = useUi();
  const s = t.wird.sheet.sarf;
  const [open, setOpen] = useState<number | null>(null);
  const kind = (w: SarfWord) => (w.allah ? s.allah : w.kinds.map((k) => s.tags[k] ?? k).join(comma(lang)));
  const state = (w: SarfWord) => (w.caseOf ? s.caseOf[w.caseOf] : w.mood ? s.mood[w.mood] : '—');
  const details = (w: SarfWord): [string, string][] => {
    const out: [string, string][] = [];
    if (w.parts.length > 1) out.push([s.labels.parts, w.parts.map((p) => s.tags[p] ?? p).join(' + ')]);
    if (w.lemma) out.push([s.labels.lemma, w.lemma]);
    if (w.aspect) out.push([s.labels.aspect, s.aspect[w.aspect] ?? w.aspect]);
    if (w.passive) out.push([s.labels.voice, s.passive]);
    if (w.derivation) out.push([s.labels.derivation, s.derivation[w.derivation] ?? w.derivation]);
    if (w.person) out.push([s.labels.person, s.person[w.person] ?? w.person]);
    if (w.gender) out.push([s.labels.gender, s.gender[w.gender] ?? w.gender]);
    if (w.number) out.push([s.labels.number, s.number[w.number] ?? w.number]);
    return out;
  };
  const cell = (text: string, flex: number, color: string, bold = false, testID?: string) => (
    <Text testID={testID} style={[styles.cell, { flex, color, fontFamily: bold ? FONTS.bold : FONTS.regular }]}>
      {text}
    </Text>
  );
  return (
    <View testID="sarf-table" style={styles.table}>
      <View style={styles.row}>
        {cell(s.head.word, 1.35, c.accent, true)}
        {cell(s.head.kind, 1.15, c.accent, true)}
        {cell(s.head.root, 0.8, c.accent, true)}
        {cell(s.head.state, 0.8, c.accent, true)}
      </View>
      {rows.map((r, i) => {
        const w = readSarf(r);
        const on = open === i;
        return (
          <Pressable
            key={i}
            testID={`sarf-row-${i}`}
            accessibilityRole="button"
            accessibilityState={{ expanded: on }}
            onPress={() => setOpen(on ? null : i)}
            style={[styles.item, { borderTopColor: c.line, backgroundColor: on ? c.accentSoft : 'transparent' }]}
          >
            <View style={styles.row}>
              <Text testID={`sarf-word-arabic-${i}`} accessibilityLanguage="ar" style={[styles.word, { color: c.ink }]}>
                {rowWords(ayahText, r)}
              </Text>
              {cell(kind(w), 1.15, c.ink, false, `sarf-kind-${i}`)}
              {cell(w.root ?? '—', 0.8, c.ink, false, `sarf-root-arabic-${i}`)}
              {cell(state(w), 0.8, c.ink, false, `sarf-state-${i}`)}
            </View>
            {on ? (
              <View testID={`sarf-details-${i}`} style={styles.details}>
                {details(w).map(([k, v]) => (
                  <View key={k} style={styles.kv}>
                    <Text style={[styles.k, { color: c.muted }]}>{k}</Text>
                    <Text testID={k === s.labels.lemma ? `sarf-lemma-arabic-${i}` : undefined} style={[styles.v, { color: c.ink }]}>
                      {v}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </Pressable>
        );
      })}
      <Text style={[styles.hint, { color: c.muted }]}>{s.hint}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  table: { gap: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  item: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 6, paddingHorizontal: 4, borderRadius: 8, gap: 6 },
  word: { flex: 1.35, fontFamily: FONTS.mushaf, fontSize: 20, lineHeight: 38 },
  cell: { fontSize: 15, lineHeight: 22 },
  details: { gap: 4, paddingTop: 2 },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  k: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 22 },
  v: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 22 },
  hint: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 21, paddingTop: 6 },
});
