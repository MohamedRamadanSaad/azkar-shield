/** طالب العلم: choosing what to learn, the virtue of seeking knowledge, and the gender pick. */
import { nastaliq } from '../../theme';
import { Text, View } from 'react-native';
import { Icon } from '../../components/Icon';
import { Segmented } from '../../components/Segmented';
import { hadithData } from '../../hadithData';
import { useUi } from '../../useUi';
import { TalibChooser } from '../TalibChooser';
import { HADITH_TEXT, TALIB_TINT, styles } from './shared';
import { TALIB_COLORS as K } from './palette';

// ---------------------------------------------------------------- setup

/** Choosing what to learn, then the settings (TalibChooser, Mohamed 16 Dec design أ). */
export function TalibSetup({ onDone, editing = false }: { onDone: () => void; editing?: boolean }) {
  return <TalibChooser onDone={onDone} editing={editing} />;
}

/**
 * «فضل طلب العلم» (Mohamed, 16 Dec): Abu ad-Darda's hadith from the encyclopedia (6267, حسن),
 * up to «حتى الحيتان في الماء», with its translation outside Arabic.
 */
export function TalibVirtue() {
  const { t, tokens: c, lang } = useUi();
  const data = hadithData(lang);
  const h = data.index.byId.get(VIRTUE_ID);
  if (!h) return null;
  const q = h.text.indexOf('«');
  const end = h.text.indexOf('الماء', q);
  const words = end > q ? `${h.text.slice(q + 1, end + 'الماء'.length)}…` : h.text.slice(q + 1, h.text.indexOf('»', q));
  const tr = data.tr?.hadiths[VIRTUE_ID]?.text;
  // Three sentences, as far as the Arabic shown (Islamic review, 16 Dec), closed with «…» and the
  // quotation mark it opened.
  const cut = tr ? tr.split(/(?<=[.!۔])\s+/).slice(0, 3).join(' ').replace(/[.!۔]$/, '') : '';
  const opened = (cut.match(/"/g) ?? []).length % 2 === 1 ? '"' : (cut.match(/«/g) ?? []).length > (cut.match(/»/g) ?? []).length ? '\u00a0»' : (cut.match(/“/g) ?? []).length > (cut.match(/”/g) ?? []).length ? '”' : (cut.match(/„/g) ?? []).length > (cut.match(/“/g) ?? []).length ? '“' : '';
  const trCut = cut ? `${cut}…${opened}` : '';
  return (
    <View testID="talib-virtue" style={[styles.card, { backgroundColor: c.mode === 'dark' ? K.calm.darkVirtue : K.calm.light, borderColor: c.mode === 'dark' ? K.calm.darkBorder : K.calm.lightBorder }]}>
      <View style={styles.row}>
        <Icon name="star" size={16} color={K.gold.starStroke} fill={K.gold.starFill} />
        <Text accessibilityRole="header" style={[styles.label, { color: TALIB_TINT }]}>{t.talib.virtueTitle}</Text>
      </View>
      <Text testID="talib-virtue-lead-arabic" style={[styles.small, { color: c.muted }]}>{h.text.slice(0, q).trim()}</Text>
      <Text testID="talib-virtue-arabic" style={[styles.hadithLine, HADITH_TEXT, { color: c.ink }]}>{`«${words}»`}</Text>
      <Text testID="talib-virtue-source-arabic" style={[styles.small, { color: c.muted }]}>{`${h.attribution} (${h.grade})`}</Text>
      {lang !== 'ar' && trCut ? <Text style={[styles.body, { color: c.muted }, nastaliq(lang, 14)]}>{trCut}</Text> : null}
    </View>
  );
}
const VIRTUE_ID = 6267;

/** «طالب / طالبة»: how the certificate speaks of the student. */
export function GenderPick({ value, onChange }: { value: 'm' | 'f'; onChange: (g: 'm' | 'f') => void }) {
  const { t, tokens: c } = useUi();
  return (
    <Segmented
      testID="talib-gender"
      fill
      label={t.talib.gender}
      value={value}
      onChange={onChange}
      options={[
        { value: 'm', label: t.talib.genderM },
        { value: 'f', label: t.talib.genderF },
      ]}
      colors={{ track: c.track, active: c.accent, activeInk: c.onAccent, ink: c.ink }}
    />
  );
}
