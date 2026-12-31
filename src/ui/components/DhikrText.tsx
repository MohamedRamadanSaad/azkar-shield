/**
 * The words of a dhikr. One that holds Quran is drawn as in the morning and evening azkar (Mohamed, 31 Dec): what to
 * do in bold first, the basmala centred on its own line, a number after each ayah. Where it is several suras, each
 * stands by its name, and the one being said is on a soft ground.
 */
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { dhikrBlocks, dhikrSuras, type DhikrBlock } from '../../domain/dhikrBlocks';
import { fmt } from '../../i18n/format';
import { suraName } from '../quranUi';
import { FONTS } from '../theme';
import { useUi } from '../useUi';
import { Icon } from './Icon';

interface Props {
  readonly text: string;
  readonly testID: string;
  readonly size: number;
  readonly lineHeight: number;
  /** The look of the words alone, as the page writes any dhikr. */
  readonly style: StyleProp<TextStyle>;
  readonly ink: string;
  readonly accent: string;
  readonly soft: string;
  /** Under a sura that is not being said, where the page has a pattern. */
  readonly ground?: string;
  /** The sura being said (0…), where the dhikr is several. */
  readonly part?: number;
  readonly onPart?: (i: number, y: number) => void;
}
const ar = fmt('ar');

export function DhikrText({ text, testID, size, lineHeight, style, ink, accent, soft, ground = 'transparent', part, onPart }: Props) {
  const { lang } = useUi();
  const blocks = dhikrBlocks(text);
  const look = { fontSize: size, lineHeight };
  if (blocks.length === 1 && blocks[0].kind === 'say') return <Text testID={testID} style={[style, look, { color: ink }]}>{blocks[0].text}</Text>;

  const draw = (b: DhikrBlock, key: number) => {
    switch (b.kind) {
      case 'lead':
        return <Text key={key} testID="dhikr-arabic-lead" style={[styles.words, styles.lead, { fontSize: Math.round(size * 0.9), lineHeight: Math.round(lineHeight * 0.92), color: ink }]}>{b.text}</Text>;
      case 'open':
        return <Text key={key} testID="dhikr-arabic-open" style={[styles.words, styles.open, look, { color: accent }]}>{b.text}</Text>;
      case 'ayat':
        return (
          <Text key={key} testID="dhikr-arabic-ayat" style={[styles.words, styles.ayat, look, { color: ink }]}>
            {b.ayat.map((a, i) => (
              <Text key={a.n}>
                {i ? ' ' : ''}
                {a.text}
                <Text style={{ color: accent }}>{`\u00a0﴿${ar.num(a.n)}﴾`}</Text>
              </Text>
            ))}
          </Text>
        );
      default:
        return <Text key={key} testID="dhikr-arabic-rest" style={[styles.words, styles.rest, { color: ink }]}>{b.text}</Text>;
    }
  };

  if (!dhikrSuras(text).length) return <View testID={testID}>{blocks.map(draw)}</View>;
  let sura = -1;
  return (
    <View testID={testID} style={styles.suras}>
      {blocks.map((b, i) => {
        if (b.kind === 'open') return null; // drawn with its sura
        if (b.kind !== 'ayat' || !b.sura) return draw(b, i);
        sura += 1;
        const me = sura;
        const here = part === me;
        const said = part !== undefined && me < part;
        const before = blocks[i - 1];
        return (
          <View key={i} testID={`dhikr-sura-${me}`} onLayout={(e) => onPart?.(me, e.nativeEvent.layout.y)} style={[styles.sura, { borderColor: here ? accent : soft, backgroundColor: here ? soft : ground }]}>
            <View style={styles.name}>
              {said ? <Icon testID="dhikr-sura-said" name="check" size={16} color={accent} strokeWidth={2.6} /> : null}
              <Text style={[styles.nameText, { color: accent }]}>{suraName(b.sura, lang)}</Text>
            </View>
            {before?.kind === 'open' ? draw(before, -1) : null}
            {draw(b, 0)}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  words: { fontFamily: FONTS.quran, writingDirection: 'rtl' },
  lead: { fontFamily: FONTS.quranBold, textAlign: 'center', paddingBottom: 6 },
  open: { textAlign: 'center' },
  ayat: { textAlign: 'justify' },
  rest: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 22, textAlign: 'center', opacity: 0.75, paddingTop: 4 },
  suras: { gap: 8 },
  sura: { borderWidth: 1.5, borderRadius: 16, paddingHorizontal: 10, paddingTop: 6, paddingBottom: 6 },
  name: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  nameText: { fontFamily: FONTS.bold, fontSize: 13, lineHeight: 21 },
});
