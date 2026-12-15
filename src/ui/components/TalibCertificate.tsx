/**
 * The «طالب العلم» certificate (Mohamed, 15 Dec, design أ): old paper with a gold and
 * green frame, the app's badge under the basmala with «منصة سبيل المؤمنين», the stage, the
 * student's name, the ten hadiths by their openings, «نضّر الله امرأً…», the date, the number, the
 * and the test result, signed «منصة سبيل المؤمنين» (no seal: Mohamed, 16 Dec). Drawn at 1080 × 1350 and scaled to the width given; it is
 * always in Arabic, whatever the app's language. It attests only what the app knows: the stage's test
 * was passed, with its result; it says plainly it is no ijaza and no sanad (islamic-reviewer, 15 Dec). Arabic is never drawn inside the SVG
 * (its letters fall apart on Android): the words are Text laid over the drawing.
 */
import { forwardRef } from 'react';
import { Image, StyleSheet, Text, View, type HostInstance } from 'react-native';
import Svg, { Circle, Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { fmt } from '../../i18n/format';
import { FONTS } from '../theme';

export const CERT_W = 1080;
export const CERT_H = 1350;

const GREEN = '#0B5E46';
const GOLD = '#B8912F';
const INK = '#2A2013';
const BROWN = '#5A4A2A';

const ORD = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة', 'الثامنة', 'التاسعة', 'العاشرة'];
const NAMES = ['التأسيس', 'البناء', 'الإتقان', 'الثبات'];
export const stageAr = (n: number) => `المرحلة ${ORD[n - 1] ?? fmt('ar').num(n)}`;
export const stageNameAr = (n: number) => NAMES[Math.min(n, NAMES.length) - 1];

export interface CertificateProps {
  readonly width: number;
  readonly name: string;
  /** «طالب العلم» or «طالبة العلم», and the verbs and pronouns with it. */
  readonly gender?: 'm' | 'f';
  readonly stage: number;
  /** The ten hadiths' openings. */
  readonly hadiths: readonly string[];
  readonly date: Date;
  readonly score: number;
  readonly total: number;
  readonly no: number;
  readonly testID?: string;
}

/** «ط ع - م١ - ٠٠٢٧». */
export const certNumber = (stage: number, no: number) => {
  const a = fmt('ar').num;
  return `ط ع - م${a(stage)} - ${a(String(no).padStart(4, '0'))}`;
};

export const TalibCertificate = forwardRef<HostInstance, CertificateProps>(function TalibCertificate({ width, name, gender = 'm', stage, hadiths, date, score, total, no, testID }, ref) {
  const k = width / CERT_W;
  const px = (n: number) => n * k;
  const a = fmt('ar');
  const f = gender === 'f';
  // The name fits its line by its length (Amiri letters average about half their size wide), from 70 down to 36.
  const nameSize = px(Math.max(36, Math.min(70, 840 / Math.max(1, name.length * 0.5))));
  const t = (size: number, extra?: object) => [{ fontSize: px(size), lineHeight: px(size * 1.6), flexShrink: 0 }, extra];
  const corner = (x: number, y: number) => (
    <G key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
      <Path d="M8 46 46 8l38 38-38 38z" fill="none" stroke={GOLD} strokeWidth={2} />
      <Path d="M19 19h54v54H19z" fill="none" stroke={GOLD} strokeWidth={2} />
      <Circle cx={46} cy={46} r={10} fill={GREEN} stroke={GOLD} strokeWidth={2} />
    </G>
  );
  return (
    <View ref={ref} testID={testID} collapsable={false} style={{ width, height: px(CERT_H), backgroundColor: '#F6EBCF' }}>
      <Svg width={width} height={px(CERT_H)} viewBox={`0 0 ${CERT_W} ${CERT_H}`} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="paper" cx="50%" cy="40%" r="75%">
            <Stop offset="0" stopColor="#FFFBEF" />
            <Stop offset="0.7" stopColor="#F6EBCF" />
            <Stop offset="1" stopColor="#EBD9AE" />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={CERT_W} height={CERT_H} fill="url(#paper)" />
        <Rect x={34} y={34} width={CERT_W - 68} height={CERT_H - 68} fill="none" stroke={GOLD} strokeWidth={3} />
        <Rect x={44} y={44} width={CERT_W - 88} height={CERT_H - 88} fill="none" stroke={GREEN} strokeWidth={1.5} />
        <Rect x={52} y={52} width={CERT_W - 104} height={CERT_H - 104} fill="none" stroke={GOLD} strokeWidth={1} strokeDasharray="5 4" opacity={0.6} />
        {[corner(22, 22), corner(CERT_W - 114, 22), corner(22, CERT_H - 114), corner(CERT_W - 114, CERT_H - 114)]}
      </Svg>

      <View style={[styles.inner, { top: px(76), bottom: px(96), left: px(116), right: px(116), gap: px(8) }]}>
        <Text allowFontScaling={false} style={[styles.amiri, t(30), { color: GREEN }]}>بسم الله الرحمن الرحيم</Text>
        <View style={[styles.brand, { gap: px(16), paddingVertical: px(10), paddingHorizontal: px(24), borderRadius: px(22) }]}>
          <Image source={require('../../../assets/icon.png')} style={{ width: px(72), height: px(72), borderRadius: px(18) }} />
          <View>
            <Text allowFontScaling={false} style={[styles.plexBold, t(25, { color: GREEN })]}>درع المسلم ✦ برنامج طالب العلم</Text>
            <Text allowFontScaling={false} style={[styles.plex, t(20, { color: BROWN })]}>منصة سبيل المؤمنين</Text>
          </View>
        </View>
        <Text allowFontScaling={false} style={[styles.amiri, { fontSize: px(80), lineHeight: px(116), color: GREEN }]}>شهادة إتمام</Text>
        <View style={{ backgroundColor: GREEN, borderRadius: px(40), paddingHorizontal: px(26), paddingVertical: px(4), marginTop: px(4) }}>
          <Text allowFontScaling={false} style={[styles.plexBold, t(28, { color: '#FFFFFF' })]}>{`${stageAr(stage)}: ${stageNameAr(stage)}`}</Text>
        </View>
        <Text allowFontScaling={false} style={[styles.plex, t(29, { color: BROWN, marginTop: px(8) })]}>{`تشهد منصة سبيل المؤمنين بأن ${f ? 'طالبة' : 'طالب'} العلم`}</Text>
        <Text allowFontScaling={false} testID="cert-name" numberOfLines={1} style={[styles.amiri, { fontSize: nameSize, lineHeight: nameSize * 1.6, color: '#1E3A2C', maxWidth: '100%', flexShrink: 0 }]}>
          {name || ' '}
        </Text>
        <View style={{ width: px(540), height: 1.5, backgroundColor: GOLD, marginTop: px(2) }} />
        <Text allowFontScaling={false} style={[styles.plex, t(29, { color: INK, textAlign: 'center' })]}>
          {f ? 'قد اجتازت' : 'قد اجتاز'} بفضل الله <Text allowFontScaling={false} style={styles.em}>اختبار {stageAr(stage)}</Text> في برنامج <Text allowFontScaling={false} style={styles.em}>«طالب العلم»</Text> بتطبيق <Text allowFontScaling={false} style={styles.em}>درع المسلم</Text>، في <Text allowFontScaling={false} style={styles.em}>عشرة أحاديث</Text> صحيحة، {f ? 'نفعها الله بها، وجعلها حجةً لها لا عليها.' : 'نفعه الله بها، وجعلها حجةً له لا عليه.'}
        </Text>
        <View style={[styles.list, { padding: px(14), paddingHorizontal: px(24), borderRadius: px(12), rowGap: px(4) }]}>
          {hadiths.slice(0, 10).map((h, i) => (
            <Text allowFontScaling={false} key={i} numberOfLines={1} style={[styles.plex, t(22, { color: '#4A3D22', width: '50%' })]}>
              <Text allowFontScaling={false} style={{ color: GOLD, fontFamily: FONTS.bold }}>{a.num(i + 1)}. </Text>
              {`«${h}»`}
            </Text>
          ))}
        </View>
        <Text allowFontScaling={false} style={[styles.amiri, t(23, { color: BROWN, textAlign: 'center' })]}>عن زيد بن ثابت رضي الله عنه قال: سمعت رسول الله ﷺ يقول: «نضّر الله امرأً سمع منا حديثًا فحفظه حتى يبلّغه…» رواه أبو داود والترمذي، وهو حديث صحيح.</Text>
        <View style={styles.foot}>
          <View style={{ flexShrink: 1 }}>
            <Text allowFontScaling={false} style={[styles.plex, t(22, { color: '#4A3D22' })]}>
              التاريخ: <Text allowFontScaling={false} style={styles.bold}>{`${a.hijri(date)}، الموافق ${a.gregorianFull(date)}`}</Text>
            </Text>
            <Text allowFontScaling={false} style={[styles.plex, t(22, { color: '#4A3D22' })]}>
              الرقم المرجعي: <Text allowFontScaling={false} style={styles.bold}>{certNumber(stage, no)}</Text>
            </Text>
            <Text allowFontScaling={false} style={[styles.plex, t(22, { color: '#4A3D22' })]}>
              نتيجة الاختبار: <Text allowFontScaling={false} style={styles.bold}>{a.outOf(score, total)}</Text>
            </Text>
          </View>
          <View style={[styles.signRow, { gap: px(18) }]}>
            <View style={{ alignItems: 'center' }}>
              <Text allowFontScaling={false} style={[styles.amiri, t(32, { color: GREEN })]}>منصة سبيل المؤمنين</Text>
            </View>
          </View>
        </View>
        <Text allowFontScaling={false} testID="cert-note" style={[styles.plex, t(17, { color: '#6B5B3A', textAlign: 'center' })]}>اختبار في التطبيق، وليست إجازةً ولا سندًا في رواية الحديث.</Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  inner: { position: 'absolute', alignItems: 'center', direction: 'rtl' },
  amiri: { fontFamily: FONTS.quranBold, textAlign: 'center', writingDirection: 'rtl' },
  plex: { fontFamily: FONTS.regular, writingDirection: 'rtl' },
  plexBold: { fontFamily: FONTS.bold, writingDirection: 'rtl' },
  bold: { fontFamily: FONTS.bold, color: '#1E3A2C' },
  em: { fontFamily: FONTS.bold, color: GREEN },
  brand: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.55)', borderWidth: 1, borderColor: 'rgba(184,145,47,0.5)' },
  list: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', backgroundColor: 'rgba(255,255,255,0.45)', borderWidth: 1, borderColor: 'rgba(184,145,47,0.45)' },
  foot: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 'auto' },
  signRow: { flexDirection: 'row', alignItems: 'center' },
});
