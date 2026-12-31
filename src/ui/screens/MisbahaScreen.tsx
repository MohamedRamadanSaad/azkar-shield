/**
 * المسبحة: a counter for any tasbeeh. Two views: the counter (the tasbeeh in
 * large text, a big count button with its ring, total and rounds, previous /
 * next, reset and options) and the list (each tasbeeh with its total, round
 * progress, rounds, last use and an edit button; add a new one).
 */
import { buzz } from '../../services/haptics';
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { COUNTER_SIZES, DEFAULT_MISBAHA, MAX_TEXT, MISBAHA_RINGS, misbahaReducer, newTasbeehId, parseTarget, tapFeel, type CounterSize, type MisbahaState, type Tasbeeh } from '../../domain/misbaha';
import Svg from 'react-native-svg';
import { beadsOf, flipPin, MAX_PINS } from '../../domain/beads';
import { QUICK_TEXT } from '../../i18n/quick';
import { useApp } from '../../state/AppState';
import { DhikrText } from '../components/DhikrText';
import { useSuras } from '../useSuras';
import { loadMisbaha, saveMisbaha } from '../../services/storage';
import { BottomSheet } from '../components/BottomSheet';
import { Chevron } from '../components/Chevron';
import { Icon } from '../components/Icon';
import { LockToggle } from '../components/LockToggle';
import { Segmented } from '../components/Segmented';
import { RingPieces, TapCounter } from '../components/TapCounter';
import { FONTS, MIN_TOUCH, RADIUS, softCard, type Tokens } from '../theme';
import { ZERO } from '../stats/statsLook';
import { LOCK_HINT_MS } from './AzkarScreen';
import { inLangDigits } from '../../i18n/format';
import { useOnHide } from '../useOnHide';
import { useUi } from '../useUi';
import { counterPx, fitInBox, textSize } from '../misbahaSizes';
import { useBackStep } from '../backSteps';

type View_ = 'counter' | 'list';

export { parseTarget } from '../../domain/misbaha';
export { counterPx, fitInBox, textSize } from '../misbahaSizes';

export function MisbahaScreen({
  load = loadMisbaha,
  save = saveMisbaha,
  initialView = 'counter',
  optionsOpen,
  onOptionsChange,
  bring,
}: {
  load?: () => Promise<MisbahaState>;
  save?: (s: MisbahaState) => Promise<void>;
  initialView?: View_;
  /** The misbaha settings, opened from the header beside dark mode (Mohamed, 16 Dec). */
  optionsOpen?: boolean;
  onOptionsChange?: (open: boolean) => void;
  /** «ذكر من الحصن»: the dhikr just chosen, to count here with the book's own number (Mohamed, 30 Dec). */
  bring?: { readonly text: string; readonly count: number } | null;
}) {
  const { t, f, rtl, lang, tokens: c } = useUi();
  const { settings, updateSettings } = useApp();
  const w = QUICK_TEXT[lang];
  const m = t.misbaha;
  const [state, dispatch] = useReducer(misbahaReducer, DEFAULT_MISBAHA);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<View_>(initialView);
  useBackStep(view !== 'counter', () => setView('counter'));
  const [editing, setEditing] = useState<Tasbeeh | 'new' | null>(null);
  const [optionsLocal, setOptionsLocal] = useState(false);
  const options = optionsOpen ?? optionsLocal;
  const setOptions = onOptionsChange ?? setOptionsLocal;
  const [roundFlash, setRoundFlash] = useState(false);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [lockHint, setLockHint] = useState<string | null>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Read once: kept while hidden (shell/KeptTabs), it has its own counts already.
  const loaded = useRef(false);
  useEffect(() => {
    if (loaded.current) return undefined;
    let alive = true;
    load()
      .then((s) => alive && dispatch({ type: 'hydrate', state: s }))
      .catch(() => undefined)
      .finally(() => {
        if (!alive) return;
        loaded.current = true;
        setReady(true);
      });
    return () => {
      alive = false;
    };
  }, [load]);
  useOnHide(() => {
    if (flashTimer.current) clearTimeout(flashTimer.current);
    if (hintTimer.current) clearTimeout(hintTimer.current);
    setRoundFlash(false);
    setLockHint(null);
    setEditing(null);
  });
  useEffect(() => {
    if (ready) save(state).catch(() => undefined);
  }, [state, ready, save]);

  const brought = useRef<typeof bring>(null);
  useEffect(() => {
    if (!ready || !bring || brought.current === bring) return;
    brought.current = bring;
    dispatch({ type: 'bring', id: newTasbeehId(state.items, Date.now()), text: bring.text, target: bring.count });
    setView('counter');
  }, [bring, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const cur = state.items[state.active];
  const { width: screenW, height: screenH } = useWindowDimensions();
  // The text box's real size, once laid out: the text never grows past what it holds.
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const size = cur ? Math.min(textSize(cur.text, screenW, screenH), box ? fitInBox(cur.text, box.w, box.h) : 99) : 30;
  const words = useRef<ScrollViewInstance>(null);
  const partY = useRef<number[]>([]);
  const suras = useSuras(cur?.id ?? '', cur?.text ?? '', cur ? cur.target - cur.count : 1, cur?.target ?? 1);
  const tap = () => {
    if (!cur) return;
    if (suras.at !== undefined) words.current?.scrollTo?.({ y: suras.next ? partY.current[suras.next] ?? 0 : 0, animated: true });
    if (suras.at !== undefined && !suras.said()) {
      if (state.tapHaptics) buzz('tap');
      return;
    }
    const feel = tapFeel(cur);
    dispatch({ type: 'tap', now: Date.now() });
    if (feel === 'interval') {
      // The chosen interval (e.g. every 33): a strong, distinct buzz.
      buzz('interval');
    } else if (feel === 'round') {
      buzz('round');
      AccessibilityInfo.announceForAccessibility?.(m.roundDone);
      setRoundFlash(true);
      if (flashTimer.current) clearTimeout(flashTimer.current);
      flashTimer.current = setTimeout(() => setRoundFlash(false), 1600);
    } else if (state.tapHaptics) {
      buzz('tap');
    }
  };

  // Lock open (8 Dec, like the azkar card): a tap anywhere on the tasbeeh counts, not only the button.
  const tapAnywhere = state.tapAnywhere;
  const toggleLock = () => {
    const next = !tapAnywhere;
    dispatch({ type: 'set', patch: { tapAnywhere: next } });
    say(next ? m.tapAnywhereOn : m.tapAnywhereOff);
  };
  const say = (words: string) => {
    setLockHint(words);
    if (hintTimer.current) clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => setLockHint(null), LOCK_HINT_MS);
  };
  const narrow = screenW < 360;

  const book = useMemo(() => (cur ? beadsOf(cur.text, cur.target, settings.beadsPins) : null), [cur?.text, cur?.target, settings.beadsPins]); // eslint-disable-line react-hooks/exhaustive-deps
  const pinned = !!book && settings.beadsPins.includes(book.key);
  const flip = () => {
    if (!book) return;
    if (!pinned && settings.beadsPins.length >= MAX_PINS) return say(w.pinsFull);
    updateSettings((s) => ({ ...s, beadsPins: flipPin(s.beadsPins, book.key) }));
  };

  // A dhikr of the book: kept on the misbaha's button, or taken off it, from here (Mohamed, 31 Dec). On a short phone it
  // follows the words, so they keep their room.
  const tall = screenH >= 720;
  const pin = book ? (
    <Pressable testID="misbaha-pin" accessibilityRole="button" onPress={flip} style={({ pressed }) => [styles.pin, { backgroundColor: pinned ? 'transparent' : c.accentSoft, borderColor: pinned ? c.line : c.accentSoft }, pressed && styles.pressed]}>
      <Icon name={pinned ? 'trash' : 'star'} size={17} color={pinned ? c.muted : c.accent} />
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.pinText, { color: pinned ? c.muted : c.accent }]}>{pinned ? w.unpin : w.pin}</Text>
    </Pressable>
  ) : null;

  const seg = { track: c.cardAlt, active: c.accent, activeInk: c.onAccent, ink: c.muted };
  const startDir = rtl ? 'right' : 'left';
  const endDir = rtl ? 'left' : 'right';

  return (
    <View style={styles.root} testID="misbaha-screen">
      <View style={styles.segWrap}>
        <Segmented
          testID="misbaha-view"
          label={t.tabs.misbaha}
          value={view}
          onChange={setView}
          options={[
            { value: 'counter', label: m.counter },
            { value: 'list', label: m.list },
          ]}
          colors={seg}
          fill
        />
      </View>

      {view === 'counter' ? (
        cur ? (
          <View style={styles.counterView}>
            <View style={styles.navRow}>
              <Pressable testID="misbaha-prev" accessibilityRole="button" accessibilityLabel={m.prev} onPress={() => dispatch({ type: 'step', delta: -1 })} style={styles.navBtn}>
                <Chevron direction={startDir} size={22} color={c.ink} />
              </Pressable>
              <Pressable testID="misbaha-position" accessibilityRole="button" accessibilityLabel={m.openList} onPress={() => setView('list')} style={[styles.posPill, { backgroundColor: c.cardAlt }]}>
                <Text style={[styles.posText, { color: c.accent }]}>{m.position(f.num(state.active + 1), f.num(state.items.length))}</Text>
              </Pressable>
              <Pressable testID="misbaha-next" accessibilityRole="button" accessibilityLabel={m.next} onPress={() => dispatch({ type: 'step', delta: 1 })} style={styles.navBtn}>
                <Chevron direction={endDir} size={22} color={c.ink} />
              </Pressable>
            </View>

            <ScrollView ref={words} style={styles.textBox} contentContainerStyle={styles.textInner} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width - 48, h: e.nativeEvent.layout.height - 24 })}>
              <Pressable testID="misbaha-text-tap" accessible={false} disabled={!tapAnywhere} onPress={tap} style={styles.textTap}>
                <DhikrText testID="misbaha-text" text={cur.text} size={size} lineHeight={Math.round(size * 1.75)} style={styles.tasbeeh} ink={c.ink} accent={c.accent} soft={c.accentSoft} ground={c.card} part={suras.at} onPart={(i, y) => { partY.current[i] = y; }} />
              </Pressable>
              {tall ? null : pin}
            </ScrollView>

            {tall ? pin : null}

            <Pressable testID="misbaha-card-tap" accessible={false} disabled={!tapAnywhere} onPress={tap}>
              <View style={styles.statsRow}>
                <Text testID="misbaha-total" style={[styles.stat, { color: c.muted }]}>{m.total(f.num(cur.total))}</Text>
                <Text testID="misbaha-cycles" style={[styles.stat, { color: c.muted }]}>{m.cycles(f.num(cur.cycles))}</Text>
              </View>
              {roundFlash ? (
                <Text testID="misbaha-round" style={[styles.round, { color: c.accent }]}>{m.roundDone}</Text>
              ) : lockHint ? (
                <Text testID="misbaha-lock-hint" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.round, styles.hint, { color: c.muted }]}>{lockHint}</Text>
              ) : (
                <View style={styles.roundSpace} />
              )}
            </Pressable>

            <View style={[styles.dock, { backgroundColor: c.card }]}>
              <SideButton tokens={c} testID="misbaha-reset" narrow={narrow} icon="restart" label={m.reset} a11y={m.resetA11y} onPress={() => dispatch({ type: 'reset' })} />
              <TapCounter
                testID="misbaha-counter"
                remaining={cur.target - cur.count}
                total={cur.target}
                palette={c}
                onPress={tap}
                size={counterPx(state.counterSize, narrow)}
                ring={state.ring}
                countUp
                ofLabel={m.of}
                parts={suras.parts}
                labels={{ tap: m.tap, done: m.tap, tapA11y: () => m.tapA11y(f.num(cur.count), f.num(cur.target)), doneA11y: m.roundDone, num: (n) => f.num(n) }}
              />
              {/* The tap lock on the counter's end side, as on the azkar card. */}
              {/* The lock on the counter's end side, balancing the reset button (the settings moved up, 16 Dec). */}
              <View style={styles.side}>
                <LockToggle testID="misbaha-lock" open={tapAnywhere} onToggle={toggleLock} palette={{ ...c, card: c.cardAlt }} size={44} label={m.tapAnywhere} hint={tapAnywhere ? m.tapAnywhereOn : m.tapAnywhereOff} />
              </View>
            </View>
          </View>
        ) : (
          <Empty tokens={c} text={m.empty} />
        )
      ) : (
        <ScrollView contentContainerStyle={styles.list} testID="misbaha-list">
          {state.items.length === 0 ? <Empty tokens={c} text={m.empty} /> : null}
          {state.items.map((it, i) => {
            const selected = i === state.active;
            const pct = Math.round((it.count / it.target) * 100);
            return (
              <Pressable
                key={it.id}
                testID={`misbaha-item-${it.id}`}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => {
                  dispatch({ type: 'select', index: i });
                  setView('counter');
                }}
                style={[softCard(c, 22), styles.item, selected && { borderWidth: 1.5, borderColor: c.accent }]}
              >
                <View style={styles.itemTop}>
                  <Text style={[styles.itemText, { color: selected ? c.accent : c.ink }]}>{it.text}</Text>
                  <View style={styles.itemNums}>
                    <Text testID={`misbaha-item-${it.id}-total`} style={[styles.itemTotal, { color: c.ink }]}>{it.total === 0 ? ZERO : f.num(it.total)}</Text>
                    <Text style={[styles.itemOf, { color: c.muted }]}>{m.position(f.num(it.count), f.num(it.target))}</Text>
                  </View>
                </View>
                <View style={[styles.bar, { backgroundColor: c.track }]}>
                  <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: c.accent }]} />
                </View>
                <View style={styles.itemFoot}>
                  <Text style={[styles.itemMeta, { color: c.muted }]}>
                    {/* «·» reads as a zero in Arabic: parts are joined by the language's comma. */}
                    {[it.cycles > 0 ? m.cycles(f.num(it.cycles)) : null, it.vibrateEvery > 0 ? m.everyShort(f.num(it.vibrateEvery)) : null, it.lastAt === null ? m.never : `${f.gregorian(new Date(it.lastAt))}${t.common.comma}${f.clock(new Date(it.lastAt))}`].filter(Boolean).join(t.common.comma)}
                  </Text>
                  <Pressable testID={`misbaha-edit-${it.id}`} accessibilityRole="button" accessibilityLabel={m.editA11y(it.text)} onPress={() => setEditing(it)} style={styles.editBtn} hitSlop={6}>
                    <Text style={[styles.editText, { color: c.accent }]}>{m.edit}</Text>
                  </Pressable>
                </View>
              </Pressable>
            );
          })}
          <Pressable testID="misbaha-add" accessibilityRole="button" onPress={() => setEditing('new')} style={[styles.addBtn, { backgroundColor: c.accent }]}>
            <Icon name="plus" size={20} color={c.onAccent} />
            <Text style={[styles.addText, { color: c.onAccent }]}>{m.add}</Text>
          </Pressable>
        </ScrollView>
      )}

      <EditSheet
        tokens={c}
        item={editing}
        onClose={() => setEditing(null)}
        onSave={(text, target, vibrateEvery) => {
          if (editing === 'new') dispatch({ type: 'add', id: newTasbeehId(state.items, Date.now()), text, target, vibrateEvery });
          else if (editing) dispatch({ type: 'edit', id: editing.id, text, target, vibrateEvery });
          setEditing(null);
        }}
        onDelete={
          editing && editing !== 'new'
            ? () =>
                Alert.alert(m.deleteTitle, m.deleteText, [
                  { text: m.cancel, style: 'cancel' },
                  {
                    text: m.delete,
                    style: 'destructive',
                    onPress: () => {
                      dispatch({ type: 'remove', id: editing.id });
                      setEditing(null);
                    },
                  },
                ])
            : undefined
        }
      />

      <BottomSheet visible={options} onClose={() => setOptions(false)} background={c.card} rtl={rtl} testID="misbaha-options-sheet">
            <Text style={[styles.sheetTitle, { color: c.ink }]}>{m.options}</Text>
            {/* Scrolls on short phones and large text; the close button stays below. */}
            <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheetBody}>
            {/* The ring's look and the counter's size (Mohamed, 16 Dec). */}
            <Text style={[styles.optTitle, { color: c.ink }]}>{m.ringTitle}</Text>
            <View style={styles.rings} accessibilityRole="radiogroup" accessibilityLabel={m.ringTitle}>
              {MISBAHA_RINGS.map((r) => {
                const on = state.ring === r;
                return (
                  <Pressable
                    key={r}
                    testID={`misbaha-ring-${r}`}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={m.rings[r]}
                    onPress={() => dispatch({ type: 'set', patch: { ring: r } })}
                    style={[styles.ringTile, { borderColor: on ? c.accent : c.line, backgroundColor: on ? c.accentSoft : 'transparent' }]}
                  >
                    <View style={[styles.ringDisc, { backgroundColor: c.accent }]}>
                      <Svg width={64} height={64} viewBox="0 0 112 112">
                        <RingPieces kind={r} done={12} total={33} ink={c.onAccent} />
                      </Svg>
                    </View>
                    <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.15} style={[styles.ringName, { color: c.ink }]}>{m.rings[r]}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={[styles.optHint, { color: c.muted }]}>{m.ringHints[state.ring]}</Text>
            <View style={[styles.sizeBlock, { borderBottomColor: c.line }]}>
              <Text style={[styles.optTitle, { color: c.ink }]}>{m.sizeTitle}</Text>
              <Segmented
                testID="misbaha-size"
                label={m.sizeTitle}
                fill
                value={state.counterSize}
                onChange={(v: CounterSize) => dispatch({ type: 'set', patch: { counterSize: v } })}
                options={COUNTER_SIZES.map((s) => ({ value: s, label: m.sizes[s] }))}
                colors={seg}
              />
            </View>
            <OptionRow tokens={c} title={m.auto} hint={m.autoHint} value={state.autoAdvance} onChange={(v) => dispatch({ type: 'set', patch: { autoAdvance: v } })} testID="misbaha-auto" />
            <OptionRow tokens={c} title={m.haptics} hint={m.hapticsHint} value={state.tapHaptics} onChange={(v) => dispatch({ type: 'set', patch: { tapHaptics: v } })} testID="misbaha-haptics" />
            </ScrollView>
            <Pressable testID="misbaha-options-close" accessibilityRole="button" onPress={() => setOptions(false)} style={[styles.sheetBtn, { borderColor: c.accent }]}>
              <Text style={[styles.sheetBtnText, { color: c.accent }]}>{t.common.close}</Text>
            </Pressable>
      </BottomSheet>
    </View>
  );
}

function SideButton({ tokens: c, icon, label, a11y, onPress, testID, active = false, narrow = false }: { tokens: Tokens; icon: 'restart' | 'settings'; label: string; a11y: string; onPress: () => void; testID: string; active?: boolean; narrow?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={a11y} onPress={onPress} style={styles.side}>
      <View style={[styles.sideCircle, { backgroundColor: active ? c.accent : c.cardAlt }]}>
        <Icon name={icon} size={22} color={active ? c.onAccent : c.accent} />
      </View>
      <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={narrow ? 1 : 1.2} style={[styles.sideLabel, styles.sideText, narrow && styles.sideSmall, { color: c.muted }]}>{label}</Text>
    </Pressable>
  );
}

function OptionRow({ tokens: c, title, hint, value, onChange, testID }: { tokens: Tokens; title: string; hint: string; value: boolean; onChange: (v: boolean) => void; testID: string }) {
  return (
    <View style={[styles.optRow, { borderBottomColor: c.line }]}>
      <View style={styles.grow}>
        <Text style={[styles.optTitle, { color: c.ink }]}>{title}</Text>
        <Text style={[styles.optHint, { color: c.muted }]}>{hint}</Text>
      </View>
      <Switch testID={testID} accessibilityLabel={title} value={value} onValueChange={onChange} trackColor={{ true: c.accent, false: c.line }} />
    </View>
  );
}

function Empty({ tokens: c, text }: { tokens: Tokens; text: string }) {
  return (
    <Text testID="misbaha-empty" style={[styles.empty, { color: c.muted }]}>
      {text}
    </Text>
  );
}

function EditSheet({ tokens: c, item, onClose, onSave, onDelete }: { tokens: Tokens; item: Tasbeeh | 'new' | null; onClose: () => void; onSave: (text: string, target: number, vibrateEvery: number) => void; onDelete?: () => void }) {
  const { t, f, rtl } = useUi();
  const m = t.misbaha;
  const [text, setText] = useState('');
  const [target, setTarget] = useState('');
  const [every, setEvery] = useState('');
  useEffect(() => {
    if (!item) return;
    setText(item === 'new' ? '' : item.text);
    setTarget(f.num(item === 'new' ? 100 : item.target));
    setEvery(item === 'new' || item.vibrateEvery === 0 ? '' : f.num(item.vibrateEvery));
  }, [item]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = parseTarget(target);
  // Empty = no interval vibration.
  const everyN = every.trim() === '' ? 0 : parseTarget(every);
  const valid = text.trim().length > 0 && n !== null && everyN !== null;
  return (
    <BottomSheet visible={item !== null} onClose={onClose} background={c.card} rtl={rtl} testID="misbaha-edit-sheet">
        {/* The fields scroll on short phones, so the buttons stay above the navigation bar. */}
        <ScrollView style={styles.sheetFields} contentContainerStyle={styles.sheetFieldsBody} keyboardShouldPersistTaps="handled">
          <Text style={[styles.sheetTitle, { color: c.ink }]}>{item === 'new' ? m.newTitle : m.editTitle}</Text>
          <Text style={[styles.fieldLabel, { color: c.muted }]}>{m.textLabel}</Text>
          <TextInput
            testID="misbaha-edit-text"
            value={text}
            onChangeText={setText}
            placeholder={m.textPlaceholder}
            placeholderTextColor={c.muted}
            multiline
            // A dhikr of the book may be longer than what is typed: it is never cut.
            maxLength={Math.max(MAX_TEXT, item && item !== 'new' ? item.text.length : 0)}
            style={[styles.field, styles.fieldText, { color: c.ink, backgroundColor: c.bg }]}
          />
          <Text style={[styles.fieldLabel, { color: c.muted }]}>{`${m.targetLabel} (${m.targetHint})`}</Text>
          <TextInput
            testID="misbaha-edit-target"
            value={target}
            onChangeText={(v) => setTarget(inLangDigits(v, f.num))}
            keyboardType="number-pad"
            maxLength={5}
            style={[styles.field, styles.fieldTarget, { color: c.ink, backgroundColor: c.bg, borderColor: n === null ? '#B3261E' : c.line }]}
          />
          <Text style={[styles.fieldLabel, { color: c.muted }]}>{m.everyLabel}</Text>
          <View style={styles.everyRow}>
            <TextInput
              testID="misbaha-edit-every"
              value={every}
              onChangeText={(v) => setEvery(inLangDigits(v, f.num))}
              keyboardType="number-pad"
              maxLength={5}
              placeholder={m.everyOff}
              placeholderTextColor={c.muted}
              style={[styles.field, styles.fieldTarget, { color: c.ink, backgroundColor: c.bg, borderColor: everyN === null ? '#B3261E' : c.line }]}
            />
            <Text style={[styles.everyHint, { color: c.muted }]}>{m.everyHint}</Text>
          </View>
        </ScrollView>
          <View style={styles.sheetActions}>
            {onDelete ? (
              <Pressable testID="misbaha-edit-delete" accessibilityRole="button" onPress={onDelete} style={styles.deleteBtn}>
                <Text style={[styles.deleteText, { color: c.mode === 'dark' ? '#FF8A80' : '#B3261E' }]}>{m.delete}</Text>
              </Pressable>
            ) : null}
            <View style={styles.grow} />
            <Pressable testID="misbaha-edit-cancel" accessibilityRole="button" onPress={onClose} style={styles.ghostBtn}>
              <Text style={[styles.sheetBtnText, { color: c.muted }]}>{m.cancel}</Text>
            </Pressable>
            <Pressable
              testID="misbaha-edit-save"
              accessibilityRole="button"
              accessibilityState={{ disabled: !valid }}
              disabled={!valid}
              onPress={() => n !== null && everyN !== null && onSave(text, n, everyN)}
              style={[styles.saveBtn, { backgroundColor: c.accent, opacity: valid ? 1 : 0.4 }]}
            >
              <Text style={[styles.sheetBtnText, { color: c.onAccent }]}>{m.save}</Text>
            </Pressable>
          </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheetScroll: { flexGrow: 0, flexShrink: 1 },
  sheetBody: { gap: 10, paddingHorizontal: 3 },
  sizeBlock: { gap: 8, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  rings: { flexDirection: 'row', gap: 8, marginTop: 8 },
  ringTile: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 4, borderRadius: 16, borderWidth: 2 },
  ringDisc: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  ringName: { fontFamily: FONTS.semibold, fontSize: 13, textAlign: 'center' },
  sheetFields: { flexShrink: 1 },
  sheetFieldsBody: { gap: 10 },
  root: { flex: 1 },
  segWrap: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8 },
  counterView: { flex: 1 },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 6 },
  navBtn: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  posPill: { minHeight: MIN_TOUCH, paddingHorizontal: 16, borderRadius: RADIUS.pill, justifyContent: 'center' },
  posText: { fontFamily: FONTS.bold, fontSize: 15 },
  textBox: { flex: 1 },
  pin: { alignSelf: 'center', maxWidth: '92%', minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, borderRadius: MIN_TOUCH / 2, borderWidth: 1, marginVertical: 6 },
  pressed: { opacity: 0.8 },
  pinText: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 23 },
  textInner: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 12 },
  tasbeeh: { fontFamily: FONTS.quranBold, textAlign: 'center', writingDirection: 'rtl' },
  statsRow: { flexDirection: 'row', justifyContent: 'center', gap: 18, paddingTop: 4 },
  stat: { fontFamily: FONTS.medium, fontSize: 15 },
  round: { fontFamily: FONTS.bold, fontSize: 14, textAlign: 'center', height: 24, lineHeight: 24 },
  roundSpace: { height: 24 },
  dock: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingVertical: 14, paddingHorizontal: 8, borderTopLeftRadius: 28, borderTopRightRadius: 28, marginTop: 6 },
  side: { flex: 1, alignItems: 'center', gap: 6, minWidth: 0 },
  textTap: { flexGrow: 1, justifyContent: 'center' },
  hint: { fontFamily: FONTS.medium, fontSize: 13, paddingHorizontal: 16 },
  sideCircle: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  sideLabel: { fontFamily: FONTS.medium, fontSize: 13 },
  sideText: { textAlign: 'center' },
  sideSmall: { fontSize: 11 },
  list: { padding: 16, gap: 12, paddingBottom: 32 },
  item: { padding: 16, gap: 12 },
  itemTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  itemText: { flex: 1, fontFamily: FONTS.quranBold, fontSize: 20, lineHeight: 34, writingDirection: 'rtl' },
  itemNums: { alignItems: 'center', minWidth: 64 },
  itemTotal: { fontFamily: FONTS.bold, fontSize: 26 },
  itemOf: { fontFamily: FONTS.medium, fontSize: 12 },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4 },
  itemFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  itemMeta: { flex: 1, fontFamily: FONTS.regular, fontSize: 12 },
  editBtn: { minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8 },
  editText: { fontFamily: FONTS.semibold, fontSize: 14 },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 52, borderRadius: RADIUS.pill, marginTop: 4 },
  addText: { fontFamily: FONTS.bold, fontSize: 16 },
  empty: { fontFamily: FONTS.regular, fontSize: 15, textAlign: 'center', marginTop: 48, paddingHorizontal: 24 },
  sheetTitle: { fontFamily: FONTS.bold, fontSize: 18 },
  optRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  grow: { flex: 1 },
  optTitle: { fontFamily: FONTS.semibold, fontSize: 15 },
  optHint: { fontFamily: FONTS.regular, fontSize: 12, marginTop: 2 },
  sheetBtn: { minHeight: MIN_TOUCH, borderRadius: RADIUS.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  sheetBtnText: { fontFamily: FONTS.semibold, fontSize: 15 },
  fieldLabel: { fontFamily: FONTS.medium, fontSize: 13, marginTop: 4 },
  field: { borderRadius: RADIUS.control, paddingHorizontal: 14, fontFamily: FONTS.regular, fontSize: 16 },
  fieldText: { minHeight: 96, paddingVertical: 10, textAlignVertical: 'top', fontFamily: FONTS.quran, fontSize: 20 },
  fieldTarget: { minHeight: MIN_TOUCH, width: 120, borderWidth: 1.5, textAlign: 'center', fontFamily: FONTS.bold },
  everyRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  everyHint: { flex: 1, fontFamily: FONTS.regular, fontSize: 12, lineHeight: 18, paddingHorizontal: 4 },
  // Wraps on a narrow phone with long labels (French «Enregistrer»).
  sheetActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 8, marginTop: 8 },
  deleteBtn: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: 8 },
  // Red that keeps its contrast on the dark sheet too.
  deleteText: { fontFamily: FONTS.semibold, fontSize: 15 },
  ghostBtn: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: 12 },
  saveBtn: { minHeight: MIN_TOUCH, borderRadius: RADIUS.pill, paddingHorizontal: 22, justifyContent: 'center' },
});
