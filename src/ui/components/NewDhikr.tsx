/**
 * «ذكر جديد» (Mohamed, 31 Dec): the user writes a dhikr of his own, plain or with its vowels.
 * - What he wrote is first looked for, mistakes and all, in حصن المسلم and the morning and evening azkar, then in the
 *   Quran; the likeliest is shown with its place, and taken only if he says it is the one.
 * - Otherwise the site's service puts the vowels, and he is asked to read them: the text stays open to correct.
 * - With no internet he may add it as he wrote it.
 * Then its name, when it shows, how many times, and whether it is one of the essentials.
 */
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MAX_REPEAT, MIN_REPEAT } from '../../domain/azkarCounts';
import { findDhikr, spell } from '../../domain/findDhikr';
import { OWN_NAME_MAX, OWN_TEXT_MAX, shortName, titleName } from '../../domain/own';
import { searchAyat } from '../../domain/quranSearch';
import type { OwnDhikr } from '../../domain/types';
import { ORDER_TEXT } from '../../i18n/order';
import { OWN_TEXT } from '../../i18n/own';
import { suraName } from '../quranUi';
import { vowelled } from '../../services/tashkeel';
import { useApp } from '../../state/AppState';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useUi } from '../useUi';
import { Gem } from './Gem';
import { Icon } from './Icon';
import { ON } from './OrderList';
import { SHEET_BOTTOM_GAP } from './BottomSheet';
import { Segmented } from './Segmented';

type Draft = Omit<OwnDhikr, 'id'> & { id?: string };
type State = 'written' | 'working' | 'found' | 'offline' | 'checked' | 'machine' | 'asWritten';
interface Offer {
  readonly text: string;
  readonly source: string;
  readonly name: string;
  readonly count: number;
  readonly ayah?: boolean;
  readonly mine?: boolean;
}

const ARABIC = /[\u0621-\u064A]/;
const VOWELS = /[\u064B-\u0652]/g;
/** Three words of an ayah are enough to know it by. */
const AYAH_WORDS = 3;

interface Props {
  /** The one edited; none for a new one. */
  edited?: OwnDhikr;
  onBack: () => void;
  onDone: (d: Draft) => void;
}

export function NewDhikr({ edited, onBack, onDone }: Props) {
  const { quran } = useApp();
  // It lies over the whole sheet, its padding too: it keeps clear of the phone's own bar by itself (Mohamed, 31 Dec).
  const below = useSafeAreaInsets().bottom;
  const { t, f, lang, rtl, tokens: c } = useUi();
  const w = OWN_TEXT[lang];
  const o = ORDER_TEXT[lang];
  const [typed, setTyped] = useState(edited?.text ?? '');
  const [state, setState] = useState<State>(edited ? (edited.source ? 'checked' : 'asWritten') : 'written');
  const [offer, setOffer] = useState<Offer | null>(null);
  const [text, setText] = useState(edited?.text ?? '');
  const [source, setSource] = useState<Pick<Offer, 'source' | 'ayah'> | null>(edited?.source ? { source: edited.source, ayah: edited.ayah } : null);
  const [name, setName] = useState(edited?.name ?? '');
  const [when, setWhen] = useState<OwnDhikr['when']>(edited?.when ?? 'both');
  const [count, setCount] = useState(edited?.count ?? 1);
  const [essential, setEssential] = useState(edited?.essential ?? false);
  // What was asked last: an answer to words since changed is let go.
  const asked = useRef(0);
  const ready = (state === 'checked' || state === 'machine' || state === 'asWritten') && text.trim() !== '';

  const show = (next: State, words: string, from: Offer | null) => {
    setText(words);
    setSource(from ? { source: from.source, ayah: from.ayah } : null);
    if (!name.trim()) setName((from?.name ?? shortName(words)).slice(0, OWN_NAME_MAX));
    if (from && !edited) setCount(from.count);
    setOffer(null);
    setState(next);
  };
  const putVowels = async () => {
    const mine = ++asked.current;
    const words = typed.trim();
    // Written with its vowels already, or in another script: nothing to put.
    if (!ARABIC.test(words) || (words.match(VOWELS)?.length ?? 0) > words.replace(VOWELS, '').length * 0.4) return show('asWritten', words, null);
    setState('working');
    const got = await vowelled(spell(words));
    if (mine !== asked.current) return undefined;
    if (got) return show('machine', got, null);
    setState('offline');
    return undefined;
  };
  const begin = async () => {
    const mine = ++asked.current;
    setState('working');
    // The button is seen at work before the search takes the phone for a moment.
    await new Promise((r) => setTimeout(r, 30));
    const known = findDhikr(typed);
    let found: Offer | null = known
      ? { text: known.text, source: known.from === 'hisn' ? w.foundIn(known.title) : w.mine, name: known.from === 'hisn' ? titleName(known.title) : known.title, count: known.count, mine: known.from === 'azkar' }
      : null;
    if (!found && typed.trim().split(/\s+/).length >= AYAH_WORDS) {
      const hit = (await searchAyat(quran, typed, 1).catch(() => null))?.hits[0];
      if (hit) {
        const place = w.ayah(t.quran.suraName(suraName(hit.sura, lang)), f.num(hit.aya));
        found = { text: hit.text, source: place, name: place, count: 1, ayah: true };
      }
    }
    if (mine !== asked.current) return;
    if (!found) {
      await putVowels();
      return;
    }
    setOffer(found);
    setState('found');
  };

  return (
    <View testID="new-dhikr" style={[StyleSheet.absoluteFill, styles.page, { backgroundColor: c.card, paddingBottom: below + SHEET_BOTTOM_GAP }]}>
      <View style={styles.header}>
        <Pressable testID="new-back" accessibilityRole="button" accessibilityLabel={t.common.close} onPress={onBack} hitSlop={6} style={styles.back}>
          <Icon name={rtl ? 'chevronRight' : 'chevronLeft'} size={24} color={c.ink} strokeWidth={2.2} />
        </Pressable>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.1} style={[styles.heading, { color: c.ink }]}>{edited ? w.editTitle : w.newTitle}</Text>
        <Pressable
          testID="new-add"
          accessibilityRole="button"
          accessibilityState={{ disabled: !ready }}
          disabled={!ready}
          onPress={() => onDone({ id: edited?.id, name: name.trim() || shortName(text), text: text.trim(), count, when, essential, off: edited?.off ?? false, ...(source ? { source: source.source, ayah: source.ayah } : {}) })}
          style={[styles.add, { backgroundColor: ready ? ON : c.bg }]}
        >
          <Text maxFontSizeMultiplier={1.1} style={[styles.addText, { color: ready ? '#FFFFFF' : c.muted }]}>{edited ? w.keep : w.put}</Text>
        </Pressable>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.in} keyboardShouldPersistTaps="handled">
        <View style={styles.block}>
          <Text style={[styles.label, { color: c.ink }]}>{w.write}</Text>
          <TextInput
            testID="new-typed"
            accessibilityLabel={w.write}
            multiline
            maxLength={OWN_TEXT_MAX}
            value={typed}
            placeholder={w.hint}
            placeholderTextColor={c.muted}
            onChangeText={(v) => {
              asked.current += 1;
              setTyped(v);
              setOffer(null);
              setState('written');
            }}
            style={[styles.typed, styles.arabic, { color: c.ink, backgroundColor: c.bg, borderColor: c.line }]}
          />
          {ready ? null : state === 'found' && offer ? (
            <View testID="new-found" style={[styles.offer, { borderColor: ON }]}>
              <Text accessibilityRole="header" style={[styles.label, { color: c.ink }]}>{w.found}</Text>
              <Text testID="new-found-text" style={[offer.ayah ? styles.ayah : styles.words, { color: c.ink }]}>{offer.text}</Text>
              <Text testID="new-found-source" style={[styles.small, { color: c.muted }]}>{offer.source}</Text>
              <Pressable testID="new-found-yes" accessibilityRole="button" onPress={() => show('checked', offer.text, offer)} style={[styles.big, { backgroundColor: ON }]}>
                <Text style={[styles.bigText, styles.white]}>{w.yes}</Text>
              </Pressable>
              <Pressable testID="new-found-no" accessibilityRole="button" onPress={() => void putVowels()} style={[styles.big, { backgroundColor: c.bg }]}>
                <Text style={[styles.bigText, { color: c.accent }]}>{w.no}</Text>
              </Pressable>
            </View>
          ) : (
            <>
              {state === 'offline' ? <Text testID="new-offline" accessibilityLiveRegion="polite" style={[styles.note, styles.warn]}>{w.offline}</Text> : null}
              <Pressable
                testID="new-vowels"
                accessibilityRole="button"
                accessibilityState={{ disabled: !typed.trim() || state === 'working', busy: state === 'working' }}
                disabled={!typed.trim() || state === 'working'}
                onPress={() => void begin()}
                style={[styles.big, { backgroundColor: typed.trim() ? c.accent : c.bg }]}
              >
                {state === 'working' ? <ActivityIndicator color={c.onAccent} /> : null}
                <Text style={[styles.bigText, { color: typed.trim() ? c.onAccent : c.muted }]}>{state === 'working' ? w.working : w.vowel}</Text>
              </Pressable>
              {state === 'offline' ? (
                <Pressable testID="new-plain" accessibilityRole="button" onPress={() => show('asWritten', typed.trim(), null)} style={[styles.big, { backgroundColor: c.bg }]}>
                  <Text style={[styles.bigText, { color: c.accent }]}>{w.plain}</Text>
                </Pressable>
              ) : null}
              <Text style={[styles.small, { color: c.muted }]}>{w.privacy}</Text>
            </>
          )}
        </View>
        {ready ? (
          <>
            <View style={styles.block}>
              <Text style={[styles.label, { color: c.ink }]}>{w.after}</Text>
              {source ? (
                <Text testID="new-text" style={[source.ayah ? styles.ayah : styles.words, styles.kept, { color: c.ink, backgroundColor: c.bg }]}>{text}</Text>
              ) : (
                <TextInput testID="new-text" accessibilityLabel={w.after} multiline maxLength={OWN_TEXT_MAX * 2} value={text} onChangeText={setText} style={[styles.typed, styles.words, { color: c.ink, borderColor: c.accent }]} />
              )}
              {source ? <Text testID="new-checked" style={[styles.note, styles.good]}>{`${w.checked} ${source.source}`}</Text> : state === 'machine' ? <Text testID="new-check" style={[styles.note, styles.warn]}>{w.check}</Text> : null}
            </View>
            <View style={styles.block}>
              <Text style={[styles.label, { color: c.ink }]}>{w.name}</Text>
              <TextInput testID="new-name" accessibilityLabel={w.name} maxLength={OWN_NAME_MAX} value={name} onChangeText={setName} style={[styles.name, { color: c.ink, backgroundColor: c.bg, borderColor: c.line}]} />
            </View>
            <View style={styles.block}>
              <Text style={[styles.label, { color: c.ink }]}>{w.when}</Text>
              <Segmented<OwnDhikr['when']>
                testID="new-when"
                label={w.when}
                value={when}
                onChange={setWhen}
                options={[{ value: 'both', label: w.both }, { value: 'm', label: w.morning }, { value: 'e', label: w.evening }]}
                lines={2}
                colors={{ track: c.bg, active: c.accent, activeInk: c.onAccent, ink: c.muted }}
                fill
              />
            </View>
            <View style={styles.line}>
              <Text style={[styles.label, styles.grow, { color: c.ink }]}>{w.count}</Text>
              <View style={styles.steps}>
                <Pressable testID="new-less" accessibilityRole="button" accessibilityLabel={o.less(name)} disabled={count <= MIN_REPEAT} onPress={() => setCount((n) => Math.max(MIN_REPEAT, n - 1))} style={[styles.step, { backgroundColor: c.accentSoft }, count <= MIN_REPEAT && styles.spent]}>
                  <Icon name="minus" size={18} color={c.accent} strokeWidth={2.8} />
                </Pressable>
                <Text testID="new-count" style={[styles.count, { color: c.ink }]}>{f.num(count)}</Text>
                <Pressable testID="new-more" accessibilityRole="button" accessibilityLabel={o.moreOf(name)} disabled={count >= MAX_REPEAT} onPress={() => setCount((n) => Math.min(MAX_REPEAT, n + 1))} style={[styles.step, { backgroundColor: c.accentSoft }]}>
                  <Icon name="plus" size={18} color={c.accent} strokeWidth={2.8} />
                </Pressable>
              </View>
            </View>
            <Pressable testID="new-gem" accessibilityRole="switch" accessibilityState={{ checked: essential }} accessibilityLabel={w.core} onPress={() => setEssential((x) => !x)} style={styles.line}>
              <View style={styles.grow}>
                <Text style={[styles.label, { color: c.ink }]}>{w.core}</Text>
                <Text style={[styles.small, { color: c.muted }]}>{w.coreHint}</Text>
              </View>
              <Gem full={essential} size={32} ink={c.muted} id="new-gem" />
            </Pressable>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 16, paddingHorizontal: 16, gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  back: { width: 36, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  heading: { flex: 1, minWidth: 0, fontFamily: FONTS.bold, fontSize: 18 },
  add: { minHeight: MIN_TOUCH, borderRadius: RADIUS.pill, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  addText: { fontFamily: FONTS.bold, fontSize: 15 },
  scroll: { flex: 1 },
  in: { gap: 18, paddingBottom: 28 },
  block: { gap: 8 },
  label: { fontFamily: FONTS.semibold, fontSize: 15 },
  small: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 20 },
  typed: { borderWidth: 1.5, borderRadius: 14, minHeight: 92, paddingHorizontal: 13, paddingVertical: 9, textAlignVertical: 'top' },
  arabic: { fontFamily: FONTS.regular, fontSize: 17, lineHeight: 30, writingDirection: 'rtl' },
  words: { fontFamily: FONTS.quran, fontSize: 21, lineHeight: 40, writingDirection: 'rtl' },
  ayah: { fontFamily: FONTS.mushaf, fontSize: 21, lineHeight: 42, writingDirection: 'rtl' },
  kept: { borderRadius: 14, overflow: 'hidden', paddingHorizontal: 13, paddingVertical: 9 },
  offer: { borderWidth: 1.5, borderRadius: 16, padding: 13, gap: 8 },
  big: { minHeight: 50, borderRadius: RADIUS.pill, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  bigText: { fontFamily: FONTS.bold, fontSize: 15 },
  white: { color: '#FFFFFF' },
  note: { borderRadius: 13, overflow: 'hidden', paddingHorizontal: 13, paddingVertical: 9, fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21 },
  good: { backgroundColor: '#E0F1E7', color: '#14573A' },
  warn: { backgroundColor: '#FFF1D2', color: '#6B4703' },
  name: { minHeight: 48, borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 13, fontFamily: FONTS.regular, fontSize: 15 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: MIN_TOUCH },
  grow: { flex: 1, minWidth: 0 },
  steps: { flexDirection: 'row', alignItems: 'center', gap: 6, direction: 'ltr' },
  step: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  spent: { opacity: 0.4 },
  count: { minWidth: 52, textAlign: 'center', fontFamily: FONTS.bold, fontSize: 19 },
});
