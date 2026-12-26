/**
 * «طالب العلم» with several programmes (Mohamed, 16 Dec): the home tile with its picture (design أ
 * «حلقة العلم»), and «برامجي», the page it opens: each programme by its name, where it is and what it
 * draws from, a «!» when today's lesson waits, and «برنامج جديد» to make another with a name.
 */
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { allPrograms, endToTrash, newProgram, programsFull, renameProgram, restoreProgram, switchProgram, waitsToday, type TalibState } from '../../domain/talib';
import { dateKey } from '../../domain/sessions';
import { useApp } from '../../state/AppState';
import { BottomSheet } from '../components/BottomSheet';
import { SECTION_COLORS } from '../components/ColorTile';
import { Icon, type IconName } from '../components/Icon';
import { TalibScene } from '../components/TalibScene';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useReducedMotion } from '../useBreath';
import { useUi } from '../useUi';
import { NAWAWI_TINT } from './NawawiScreen';
import { useStageLine } from './talib/TalibPopup';
import { TALIB_COLORS as K } from './talib/palette';
import { isRtl } from '../../domain/types';

const SOURCE_CHIPS: { key: 'quran' | 'nawawi' | 'riyadh' | 'hadith'; icon: IconName; color: string }[] = [
  { key: 'quran', icon: 'quran', color: SECTION_COLORS.quran },
  { key: 'nawawi', icon: 'scroll', color: NAWAWI_TINT },
  { key: 'riyadh', icon: 'riyadh', color: SECTION_COLORS.riyadh },
  { key: 'hadith', icon: 'hadith', color: SECTION_COLORS.hadith },
];
const usesSource = (p: TalibState, k: 'quran' | 'nawawi' | 'riyadh' | 'hadith') => (k === 'hadith' ? p.chapters.length > 0 : k === 'quran' ? p.sources.quran.length > 0 || !!p.sources.suras?.length : p.sources[k].length > 0);

/** The home tile: the picture, and over it the programme's name and where it is. */
export function TalibTile({ onPress }: { onPress: () => void }) {
  const { t, f, tokens: c, rtl } = useUi();
  const { settings } = useApp();
  const still = useReducedMotion();
  const stageLine = useStageLine();
  const s = settings.talib;
  const n = 1 + settings.talibPrograms.length;
  const dark = c.mode === 'dark';
  const { done, line } = stageLine(s);
  const anyOn = s.on || settings.talibPrograms.some((p) => p.on);
  // Short, so the label never reaches the two readers: the programmes' count, or where the one is.
  const sub = !anyOn ? t.talib.tileSub : n > 1 ? t.talib.programsCount(n, f.num(n)) : line;
  const bar = s.on && n === 1;
  return (
    <Pressable
      testID="hadith-talib"
      accessibilityRole="button"
      accessibilityLabel={`${t.talib.title}${t.common.comma}${sub}`}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, { backgroundColor: dark ? K.programmes.tileDark : K.programmes.tile, opacity: pressed ? 0.9 : 1 }]}
    >
      <TalibScene still={still} dark={dark} mirror={!rtl} />
      <View style={[styles.label, { backgroundColor: dark ? 'rgba(18,22,28,0.86)' : 'rgba(255,252,243,0.92)' }]}>
        <Text style={[styles.title, { color: dark ? K.programmes.titleDark : K.programmes.title }]}>{t.talib.title}</Text>
        <Text testID="hadith-talib-sub" style={[styles.sub, { color: dark ? K.programmes.subDark : K.programmes.sub }]}>{sub}</Text>
        {bar ? (
          <View style={[styles.bar, { backgroundColor: dark ? 'rgba(255,255,255,0.18)' : K.programmes.bar }]}>
            <View style={{ width: `${(done / 10) * 100}%`, height: '100%', borderRadius: 3, backgroundColor: dark ? K.programmes.fillDark : K.programmes.fill }} />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

/**
 * Ending a programme (Mohamed, 21 Dec): the confirm sheet opened from «إنهاء البرنامج» beside «تعديل»
 * in «برامجي». The programme goes to «المهملات», not lost.
 */
function TalibEndSheet({ program, onClose }: { program: TalibState; onClose: () => void }) {
  const { t, tokens: c, lang } = useUi();
  const { updateSettings, now } = useApp();
  return (
    <BottomSheet visible onClose={onClose} background={c.card} rtl={isRtl(lang)} testID="talib-program-ending">
      <Text accessibilityRole="header" style={[styles.cardTitle, { color: c.ink }]}>{t.talib.endProgram}</Text>
      <Text style={[styles.hint, { color: c.ink }]}>{t.talib.endConfirm(program.title || t.talib.title)}</Text>
      <Pressable
        testID="talib-program-end-yes"
        accessibilityRole="button"
        onPress={() => {
          const id = program.id;
          const at = now.getTime();
          updateSettings((x) => ({ ...x, ...endToTrash(x.talib, x.talibPrograms, x.talibTrash, id, at) }));
          onClose();
        }}
        style={[styles.btn, { backgroundColor: '#B3261E' }]}
      >
        <Text style={[styles.btnText, { color: '#FFFFFF' }]}>{t.talib.endProgram}</Text>
      </Pressable>
      <Pressable testID="talib-program-end-no" accessibilityRole="button" onPress={onClose} style={[styles.btn, { backgroundColor: c.chip }]}>
        <Text style={[styles.btnText, { color: c.ink }]}>{t.talib.cancel}</Text>
      </Pressable>
    </BottomSheet>
  );
}

/**
 * «المهملات» (Mohamed, 21 Dec, design أ): the sheet the bin at the top of «برامجي» opens. Each
 * programme ended, newest first, with how far it got and when it was ended, and «استعادة».
 */
function TalibTrashSheet({ onClose }: { onClose: () => void }) {
  const { t, f, tokens: c, lang } = useUi();
  const { settings, updateSettings } = useApp();
  const stageLine = useStageLine();
  const trash = settings.talibTrash;
  const active = settings.talib;
  const full = (active.on || active.items.length > 0 || !!active.title) && programsFull(settings.talibPrograms);
  return (
    <BottomSheet visible onClose={onClose} background={c.card} rtl={isRtl(lang)} testID="talib-trash-sheet">
      <Text accessibilityRole="header" style={[styles.cardTitle, { color: c.ink }]}>{t.talib.trash}</Text>
      {!trash.length ? <Text testID="talib-trash-empty" style={[styles.hint, { color: c.muted }]}>{t.talib.trashEmpty}</Text> : null}
      {trash.length > 0 && full ? <Text testID="talib-trash-full" style={[styles.hint, { color: c.muted }]}>{t.talib.restoreFull}</Text> : null}
      {trash.length ? (
        <ScrollView style={styles.trashList} contentContainerStyle={styles.trashItems}>
          {trash.map((e, i) => {
            const p = e.program;
            const title = p.title || t.talib.title;
            return (
              <View key={`${p.id}-${e.endedAt}`} testID={`talib-trash-${i}`} style={[styles.trashRow, { borderColor: c.line }]}>
                <View style={styles.trashText}>
                  <Text style={[styles.cardTitle, { color: c.ink }]}>{title}</Text>
                  <Text style={[styles.cardSub, { color: c.muted }]}>{p.on ? stageLine(p).line : t.talib.notStarted}</Text>
                  <Text style={[styles.cardSub, { color: c.muted }]}>{t.talib.endedOn(f.gregorianFull(new Date(e.endedAt)))}</Text>
                </View>
                <Pressable
                  testID={`talib-trash-${i}-restore`}
                  accessibilityRole="button"
                  accessibilityLabel={`${t.talib.restore}${t.common.comma}${title}`}
                  accessibilityState={{ disabled: full }}
                  disabled={full}
                  hitSlop={4}
                  onPress={() => updateSettings((x) => ({ ...x, ...restoreProgram(x.talib, x.talibPrograms, x.talibTrash, i) }))}
                  style={[styles.action, { backgroundColor: full ? c.chip : c.accent }]}
                >
                  <Text maxFontSizeMultiplier={1.3} style={[styles.actionText, { color: full ? c.muted : c.onAccent }]}>{t.talib.restore}</Text>
                </Pressable>
              </View>
            );
          })}
        </ScrollView>
      ) : null}
    </BottomSheet>
  );
}

/** «برامجي»: open a programme, or make a new one with its name; the bin at the top opens «المهملات». */
export function TalibPrograms({ onOpen, onNew, trashOpen = false, onCloseTrash }: { onOpen: () => void; onNew: () => void; trashOpen?: boolean; onCloseTrash?: () => void }) {
  const { t, tokens: c, rtl, lang } = useUi();
  const { settings, updateSettings, now } = useApp();
  const stageLine = useStageLine();
  const today = dateKey(now);
  // the name sheet: a new programme, or renaming one (its id)
  const [naming, setNaming] = useState<false | 'new' | { id: string }>(false);
  const [name, setName] = useState('');
  // the programme whose end waits to be confirmed
  const [ending, setEnding] = useState<TalibState | null>(null);
  const list = allPrograms(settings.talib, settings.talibPrograms);
  const dark = c.mode === 'dark';
  return (
    <ScrollView testID="talib-programs" contentContainerStyle={styles.page}>
      {list.map((p) => {
        const title = p.title || t.talib.title;
        const due = waitsToday(p, today);
        return (
          <Pressable
            key={p.id}
            testID={`talib-program-${p.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${title}${t.common.comma}${p.on ? stageLine(p).line : t.talib.notStarted}${due ? `${t.common.comma}${t.talib.todayWaits}` : ''}`}
            onPress={() => {
              updateSettings((x) => ({ ...x, ...switchProgram(x.talib, x.talibPrograms, p.id) }));
              onOpen();
            }}
            style={({ pressed }) => [styles.card, { backgroundColor: c.card, borderColor: due ? K.programmes.due : c.line, opacity: pressed ? 0.85 : 1 }]}
          >
            <View style={[styles.thumb, { backgroundColor: dark ? K.programmes.tileDark : K.programmes.tile }]}>
              <TalibScene still dark={dark} mirror={!rtl} id={`tp${p.id}`} />
            </View>
            <View style={styles.grow}>
              <Text style={[styles.cardTitle, { color: c.ink }]}>{title}</Text>
              <Text style={[styles.cardSub, { color: c.muted }]}>{p.on ? stageLine(p).line : t.talib.notStarted}</Text>
              <View style={styles.chips}>
                {SOURCE_CHIPS.filter((x) => usesSource(p, x.key)).map((x) => (
                  <View key={x.key} style={[styles.chip, { backgroundColor: x.color }]}>
                    <Icon name={x.icon} size={12} color={K.onBadge} />
                  </View>
                ))}
              </View>
              {due ? (
                <View testID={`talib-program-${p.id}-due`} style={styles.due}>
                  <View style={styles.bang}>
                    <Text maxFontSizeMultiplier={1.2} style={styles.bangText}>!</Text>
                  </View>
                  <Text maxFontSizeMultiplier={1.3} style={styles.dueText}>{t.talib.todayWaits}</Text>
                </View>
              ) : null}
              <View style={styles.actions}>
                <Pressable
                  testID={`talib-program-${p.id}-rename`}
                  accessibilityRole="button"
                  accessibilityLabel={`${t.talib.renameProgram}${t.common.comma}${title}`}
                  hitSlop={4}
                  onPress={() => {
                    setName(p.title || t.talib.title);
                    setNaming({ id: p.id });
                  }}
                  style={[styles.action, { backgroundColor: c.accentSoft }]}
                >
                  <Icon name="edit" size={15} color={c.accent} />
                  <Text maxFontSizeMultiplier={1.3} style={[styles.actionText, { color: c.accent }]}>{t.talib.editProgram}</Text>
                </Pressable>
                <Pressable
                  testID={`talib-program-${p.id}-end`}
                  accessibilityRole="button"
                  accessibilityLabel={`${t.talib.endProgram}${t.common.comma}${title}`}
                  hitSlop={4}
                  onPress={() => setEnding(p)}
                  style={[styles.action, { backgroundColor: dark ? 'rgba(242,184,181,0.14)' : '#FCEDEC' }]}
                >
                  <Icon name="trash" size={15} color={dark ? '#F2B8B5' : '#B3261E'} />
                  <Text maxFontSizeMultiplier={1.3} style={[styles.actionText, { color: dark ? '#F2B8B5' : '#B3261E' }]}>{t.talib.endProgram}</Text>
                </Pressable>
              </View>
            </View>
            <Icon name={rtl ? 'chevronLeft' : 'chevronRight'} size={18} color={c.muted} />
          </Pressable>
        );
      })}
      {list.length < 10 ? (
        <Pressable testID="talib-program-new" accessibilityRole="button" onPress={() => {
          setName('');
          setNaming('new');
        }} style={[styles.newCard, { borderColor: dark ? K.programmes.newBorderDark : K.programmes.newBorder, backgroundColor: dark ? K.programmes.newCardDark : K.programmes.newCard }]}>
          <Icon name="plus" size={18} color={c.accent} />
          <Text style={[styles.newText, { color: c.accent }]}>{t.talib.newProgram}</Text>
        </Pressable>
      ) : null}
      <Text style={[styles.hint, { color: c.muted }]}>{t.talib.lessonsShared}</Text>

      {ending ? <TalibEndSheet program={ending} onClose={() => setEnding(null)} /> : null}
      {trashOpen ? <TalibTrashSheet onClose={() => onCloseTrash?.()} /> : null}
      {naming ? (
        <BottomSheet visible onClose={() => setNaming(false)} background={c.card} rtl={isRtl(lang)} testID="talib-program-naming">
          <Text accessibilityRole="header" style={[styles.cardTitle, { color: c.ink }]}>{naming === 'new' ? t.talib.newProgram : t.talib.renameProgram}</Text>
          <TextInput
            testID="talib-program-name"
            value={name}
            onChangeText={setName}
            maxLength={40}
            placeholder={t.talib.programNameHint}
            placeholderTextColor={c.muted}
            accessibilityLabel={t.talib.programName}
            style={[styles.input, { color: c.ink, borderColor: c.line, backgroundColor: c.bg }]}
          />
          <View style={styles.ideas}>
            {t.talib.programIdeas.map((x) => (
              <Pressable key={x} accessibilityRole="button" onPress={() => setName(x)} style={[styles.idea, { backgroundColor: c.accentSoft }]}>
                <Text style={[styles.ideaText, { color: c.accent }]}>{x}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable
            testID={naming === 'new' ? 'talib-program-create' : 'talib-program-save-name'}
            accessibilityRole="button"
            accessibilityState={{ disabled: !name.trim() }}
            disabled={!name.trim()}
            onPress={() => {
              const title = name.trim();
              if (naming === 'new') {
                updateSettings((x) => ({ ...x, ...newProgram(x.talib, x.talibPrograms, title, Date.now()) }));
                setNaming(false);
                setName('');
                onNew();
              } else if (naming) {
                const id = naming.id;
                updateSettings((x) => ({ ...x, ...renameProgram(x.talib, x.talibPrograms, id, title) }));
                setNaming(false);
                setName('');
              }
            }}
            style={[styles.btn, { backgroundColor: name.trim() ? c.accent : c.chip }]}
          >
            <Text style={[styles.btnText, { color: name.trim() ? c.onAccent : c.muted }]}>{naming === 'new' ? t.talib.nextChoose : t.talib.saveName}</Text>
          </Pressable>
        </BottomSheet>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tile: { minHeight: 176, borderRadius: 22, overflow: 'hidden', padding: 12 },
  label: { alignSelf: 'flex-start', maxWidth: '50%', borderRadius: 14, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 10, gap: 2 },
  title: { fontFamily: FONTS.bold, fontSize: 17, lineHeight: 26 },
  sub: { fontFamily: FONTS.medium, fontSize: 12, lineHeight: 18 },
  bar: { height: 6, borderRadius: 3, marginTop: 6, overflow: 'hidden' },
  page: { padding: 16, paddingBottom: 32, gap: 12 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: RADIUS.card, borderWidth: 1.5, padding: 8, minHeight: 84 },
  thumb: { width: 96, height: 68, borderRadius: 12, overflow: 'hidden', flexShrink: 0 },
  grow: { flex: 1, minWidth: 0, gap: 2 },
  cardTitle: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 23 },
  cardSub: { fontFamily: FONTS.medium, fontSize: 12, lineHeight: 18 },
  chips: { flexDirection: 'row', gap: 4, marginTop: 2 },
  chip: { width: 20, height: 20, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  due: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', backgroundColor: K.programmes.dueCard, borderColor: K.programmes.due, borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, marginTop: 4 },
  bang: { width: 16, height: 16, borderRadius: 8, backgroundColor: K.programmes.bang, alignItems: 'center', justifyContent: 'center' },
  bangText: { fontFamily: FONTS.bold, fontSize: 11, lineHeight: 14, color: K.onBadge },
  dueText: { fontFamily: FONTS.bold, fontSize: 11.5, lineHeight: 16, color: K.programmes.dueInk },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  // A long label («Terminer le programme» on a 320 phone) wraps inside its pill instead of leaving the card.
  action: { minHeight: 34, maxWidth: '100%', flexShrink: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 4 },
  actionText: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 12.5 },
  newCard: { minHeight: MIN_TOUCH + 12, borderRadius: RADIUS.card, borderWidth: 2, borderStyle: 'dashed', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  newText: { fontFamily: FONTS.bold, fontSize: 15 },
  hint: { fontFamily: FONTS.medium, fontSize: 12.5, lineHeight: 20 },
  input: { minHeight: MIN_TOUCH + 4, borderWidth: 1, borderRadius: RADIUS.control, paddingHorizontal: 12, fontFamily: FONTS.semibold, fontSize: 16 },
  ideas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  idea: { minHeight: MIN_TOUCH - 8, borderRadius: 999, paddingHorizontal: 12, justifyContent: 'center' },
  ideaText: { fontFamily: FONTS.semibold, fontSize: 13 },
  trashList: { flexGrow: 0 },
  trashItems: { gap: 8, paddingBottom: 4 },
  // «استعادة» beside the text, or under it when a long label («Wiederherstellen») leaves the text too narrow.
  trashRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 14, padding: 10 },
  trashText: { flexGrow: 1, flexShrink: 1, flexBasis: 170, minWidth: 0, gap: 2 },
  btn: { minHeight: MIN_TOUCH + 4, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  btnText: { fontFamily: FONTS.bold, fontSize: 15, textAlign: 'center' },
});
