/** The settings sections' shared look: one place for the card, row and text styles. */
import { StyleSheet } from 'react-native';
import { useApp } from '../../../state/AppState';
import { FONTS, MIN_TOUCH, RADIUS, softCard } from '../../theme';
import { useScreenSize } from '../../useScreen';
import { useUi } from '../../useUi';
import type { PrayerId } from '../../../domain/types';

export function useSettingsLook() {
  const { settings, snapshot, updateSettings } = useApp();
  const { t, f, lang, tokens: c } = useUi();
  const { width: screenW, fontScale } = useScreenSize();
  /**
   * A row's choices sit beside its title when they fit, else under it at full
   * width (long French or German labels on a narrow phone). About 7.5 dp per
   * character at 13 sp, 26 dp of padding per choice, 96 dp for the title.
   */
  const besideTitle = (labels: readonly string[]) => labels.join('').length * 7.5 * fontScale + labels.length * 26 + 96 <= screenW - 72;
  const timeOf = (id: PrayerId) => snapshot.prayers.find((p) => p.id === id)?.time ?? '';
  const seg = { track: c.bg, active: c.accent, activeInk: c.onAccent, ink: c.muted };
  const card = [softCard(c, 20), styles.card];
  const row = styles.row;
  const divider = { borderBottomWidth: 1, borderBottomColor: c.line };
  const title = [styles.rowTitle, { color: c.ink }];
  const hint = [styles.rowHint, { color: c.muted }];
  const h2 = [styles.h2, { color: c.muted }];
  const stepBtn = [styles.stepBtn, { backgroundColor: c.bg }];
  const stepText = [styles.stepText, { color: c.ink }];
  return { settings, snapshot, updateSettings, t, f, lang, c, screenW, card, row, divider, title, hint, h2, seg, stepBtn, stepText, besideTitle, timeOf };
}

export const styles = StyleSheet.create({
  toneBlock: { paddingTop: 4 },
  tones: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tone: { minWidth: 42, height: 42, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  toneOff: { fontFamily: FONTS.semibold, fontSize: 12 },
  allowRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: StyleSheet.hairlineWidth },
  // Outlined, radius 14: the same as the other «allow» buttons in settings (design أ, 13 Dec).
  allowBtn: { minHeight: 44, paddingHorizontal: 16, borderRadius: 14, borderWidth: 1, justifyContent: 'center' },
  allowText: { fontFamily: FONTS.semibold, fontSize: 14 },
  langBlock: { paddingVertical: 14, gap: 10 },
  // A row with a title and two hint lines.
  rowTall: { paddingVertical: 10 },
  // Title and time on one line, the choices under them at full width.
  rowStack: { flexDirection: 'column', alignItems: 'stretch', paddingVertical: 10 },
  stackHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  links: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 10 },
  linkDot: { fontFamily: FONTS.semibold, fontSize: 14 },
  privacyLink: { minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  version: { fontFamily: FONTS.regular, fontSize: 12, textAlign: 'center', marginTop: 2, writingDirection: 'auto' },
  privacyText: { fontFamily: FONTS.semibold, fontSize: 14, textDecorationLine: 'underline' },
  h2: { fontFamily: FONTS.semibold, fontSize: 14, marginTop: 10 },
  card: { paddingHorizontal: 14, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 60, gap: 8 },
  /** A prayer's row: up to four lines, never touching the line under them. */
  rowLines: { paddingVertical: 8 },
  rowTitle: { fontFamily: FONTS.semibold, fontSize: 15 },
  rowHint: { fontFamily: FONTS.regular, fontSize: 12 },
  grow: { flex: 1, gap: 2 },
  topDivider: { borderTopWidth: StyleSheet.hairlineWidth },
  value: { fontFamily: FONTS.semibold, fontSize: 14 },
  error: { fontFamily: FONTS.regular, fontSize: 12, color: '#B3261E' },
  linkBtn: { minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepOff: { opacity: 0.35 },
  stepBtn: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: FONTS.bold, fontSize: 20 },
  offsetValue: { minWidth: 56, textAlign: 'center' },
  bell: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginStart: 6 },
  durationHead: { marginBottom: 10 },
  muezzinPick: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minHeight: MIN_TOUCH, paddingVertical: 8 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  previewBtn: { minHeight: MIN_TOUCH, paddingHorizontal: 14, borderRadius: RADIUS.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  previewText: { fontFamily: FONTS.semibold, fontSize: 13 },
  themeBlock: { paddingVertical: 12, gap: 10 },
  themes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  theme: { borderRadius: 14, borderWidth: 1.5, padding: 8, gap: 6, alignItems: 'center' },
  swatches: { flexDirection: 'row', gap: 4 },
  swatch: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: 'rgba(0,0,0,0.1)' },
  themeName: { fontFamily: FONTS.medium, fontSize: 12, lineHeight: 21, textAlign: 'center' },
  hint: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 20, paddingHorizontal: 4 },
});
