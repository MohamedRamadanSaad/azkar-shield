/**
 * An article: its cover with the title, how far he has read, a larger or smaller text, keeping it, a word said to it («أعجبني»
 * with a tap, the others with a long press, as in مرقوم) and sharing it, whole in a message or as a picture.
 */
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Platform, Pressable, ScrollView, Share, StyleSheet, Text, useWindowDimensions, View, type HostInstance } from 'react-native';
import { getContentUriAsync } from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { sharePictureWith } from '../../../modules/store-review/src/StoreReview';
import { APP_URL } from '../../domain/academyManage';
import { Segmented } from '../components/Segmented';
import { blocks, BOLD, MARK, letterMessage, saidOf, sharedLine, UNDER, type Letter, type LetterPara } from '../../domain/letters';
import { comma } from '../../i18n/format';
import { strings } from '../../i18n/strings';
import { lettersStore } from '../../services/letters';
import { useBackStep } from '../backSteps';
import { BottomSheet } from '../components/BottomSheet';
import { runThen } from '../motion';
import { physicalRight } from '../sides';
import { useReducedMotion } from '../useBreath';
import { Icon, type IconName } from '../components/Icon';
import { FONTS, MIN_TOUCH, RADIUS, type Tokens } from '../theme';
import { useUi } from '../useUi';
import { Cover } from './covers';
import { Figures } from './Figures';
import { LetterPicture, PICTURE_H, PICTURE_W, TEMPLATES } from './templates';
import { LetterVideo } from './LetterVideo';
import { tellOf, useLetters } from './useLetters';
import { useReading } from './useReading';

const SIZES = [14.5, 17.5, 21.5, 26] as const;
/** The grounds a paragraph may stand on, and the edge of a hadith or a step, in light and in dark. */
const GROUNDS = {
  light: { ground: ['', '#e4eefb', '#e1f2e8', '#fbf0d3', '#ece6fa', '#fbe6ea', '#eceef0'], edge: ['#7a858e', '#3f7fd0', '#1e8a5a', '#b8860b', '#7a5bd0', '#c9566d', '#7a858e'] },
  dark: { ground: ['', '#16283f', '#143324', '#362c12', '#281f42', '#3c1c25', '#252c30'], edge: ['#a5b0b8', '#7fb2f5', '#5fd0a0', '#e6c268', '#b39df0', '#f093a6', '#a5b0b8'] },
} as const;
/** The reader's own steps of the text's size. */
export const ZOOMS = [0.88, 1, 1.15, 1.32, 1.5] as const;

/** A paragraph, or several on one ground: the ground and the edge are drawn once around them all. */
export function Block({ of, zoom, c }: { of: readonly LetterPara[]; zoom: number; c: Tokens }) {
  const g = GROUNDS[c.mode === 'dark' ? 'dark' : 'light'];
  const { k, c: ground } = of[0];
  const edged = k === 'hadith' || k === 'step';
  const inside = of.map((p, i) => <Para key={i} p={p} zoom={zoom} c={c} />);
  if (!ground && !edged) return <>{inside}</>;
  return (
    <View testID="letter-block" style={[styles.block, ground > 0 && [styles.ground, { backgroundColor: g.ground[ground] }], edged && [styles.edged, { borderStartColor: g.edge[ground] }], k === 'h' && styles.heading]}>
      {inside}
    </View>
  );
}

function Para({ p, zoom, c }: { p: LetterPara; zoom: number; c: Tokens }) {
  const size = SIZES[p.s] * zoom * (p.k === 'ayah' ? 1.12 : 1);
  return (
    <View
      testID={`letter-para-${p.k}`}
      accessible
      accessibilityRole={p.k === 'h' ? 'header' : undefined}
      style={p.k === 'h' && !p.c ? styles.heading : null}
    >
      <Text
        testID="letter-para-arabic"
        style={[{ color: c.ink, fontSize: size, lineHeight: size * (p.k === 'ayah' ? 2 : p.k === 'h' ? 1.55 : 1.85), fontFamily: p.k === 'ayah' ? FONTS.quran : p.k === 'h' ? FONTS.bold : FONTS.regular }, p.a === 1 && styles.centred]}
      >
        {p.t.map(([words, look], i) =>
          look === 0 ? words : (
            <Text
              key={i}
              style={[
                (look & BOLD) !== 0 && { fontFamily: p.k === 'ayah' ? FONTS.quranBold : FONTS.bold },
                (look & UNDER) !== 0 && styles.under,
                (look & MARK) !== 0 && styles.mark,
              ]}
            >
              {words}
            </Text>
          ),
        )}
      </Text>
    </View>
  );
}

export function LetterScreen({ id, onBack }: { id: number; onBack: () => void }) {
  const { tokens: c, t, f, rtl, lang } = useUi();
  const s = useLetters('no');
  const { w, refresh } = s;
  const { height } = useWindowDimensions();
  const letter = s.letters.find((l) => l.id === id) ?? s.saved.find((l) => l.id === id);
  const [zoom, setZoom] = useState(1);
  const [sharing, setSharing] = useState(false);
  const [tall, setTall] = useState({ page: 1, room: 0 });
  const y = useRef(new Animated.Value(0, { useNativeDriver: Platform.OS !== 'web' })).current;
  const known = !!letter;
  useEffect(() => {
    if (known) lettersStore.read(id);
    // Opened from its notification before the list came: asked for now, whatever was asked a moment ago.
    else void refresh();
  }, [id, known, refresh]);
  useReading(id, known);
  const button = (icon: IconName | 'أ+' | 'أ−', label: string, testID: string, onPress: () => void, off = false, full = false) => (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }} disabled={off} onPress={onPress} style={[styles.tool, off && styles.off]}>
      {icon === 'أ+' || icon === 'أ−' ? <Text testID={`${testID}-arabic`} allowFontScaling={false} style={styles.toolText}>{icon}</Text> : <Icon name={icon} size={21} color="#FFFFFF" fill={full ? '#FFFFFF' : 'none'} strokeWidth={2.1} />}
    </Pressable>
  );
  const tools = (
    <View style={styles.tools}>
      {button(rtl ? 'chevronRight' : 'chevronLeft', t.common.back, 'letter-back', onBack)}
      <View style={styles.grow} />
      {letter ? (
        <>
          {button('أ−', w.smaller, 'letter-smaller', () => setZoom((z) => Math.max(0, z - 1)), zoom === 0)}
          {button('أ+', w.larger, 'letter-larger', () => setZoom((z) => Math.min(ZOOMS.length - 1, z + 1)), zoom === ZOOMS.length - 1)}
          {button('bookmark', s.saved.some((l) => l.id === id) ? w.unsave : w.save, 'letter-save', () => lettersStore.save(letter), false, s.saved.some((l) => l.id === id))}
          {button('share', w.share, 'letter-share', () => setSharing(true))}
        </>
      ) : null}
    </View>
  );
  if (!letter)
    return (
      <View testID="letter-gone" style={[styles.page, { backgroundColor: c.card }]}>
        <View style={styles.bare}>{tools}</View>
        <View style={styles.mid}>
          {s.state === 'loading' || s.state === 'idle' ? <ActivityIndicator color={c.accent} /> : <Text style={[styles.midText, { color: c.ink }]}>{s.state === 'offline' ? w.offline : w.gone}</Text>}
        </View>
      </View>
    );
  const far = Math.max(1, tall.page - tall.room);
  return (
    <View testID="letter-screen" style={[styles.page, { backgroundColor: c.card }]}>
      <Animated.ScrollView
        testID="letter-scroll"
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y } } }], { useNativeDriver: Platform.OS !== 'web' })}
        scrollEventThrottle={16}
        onLayout={(e) => setTall((x) => ({ ...x, room: e.nativeEvent.layout.height }))}
        onContentSizeChange={(_w, h) => setTall((x) => ({ ...x, page: h }))}
        contentContainerStyle={styles.scroll}
      >
        <View style={[styles.cover, { minHeight: Math.max(230, Math.min(300, height * 0.36)) }]}>
          <View style={StyleSheet.absoluteFill}><Cover k={letter.cover} shade id={`a${letter.id}`} moving={!sharing} /></View>
          <View style={styles.rtl}><Text testID="letter-title-arabic" accessibilityRole="header" maxFontSizeMultiplier={1.3} style={styles.title}>{letter.title}</Text></View>
          <Text maxFontSizeMultiplier={1.3} style={styles.meta}>{`${s.dated(letter.at)}${comma(lang)}${tellOf(letter, w, f)}`}</Text>
          <Figures letter={letter} color="#FFFFFF" most={1.3} testID="letter-figures" />
        </View>
        {letter.video ? <LetterVideo video={letter.video} title={letter.title} /> : null}
        <View style={styles.body}>{blocks(letter.body).map((of, i) => <Block key={i} of={of} zoom={ZOOMS[zoom]} c={c} />)}</View>
        <Reactions letter={letter} onShare={() => setSharing(true)} />
      </Animated.ScrollView>
      <View style={styles.over} pointerEvents="box-none">
        <View style={[styles.track, { direction: rtl ? 'rtl' : 'ltr' }]} pointerEvents="none">
          <Animated.View testID="letter-progress" style={[styles.bar, { transformOrigin: rtl ? 'right' : 'left', transform: [{ scaleX: tall.room ? y.interpolate({ inputRange: [0, far], outputRange: [tall.page <= tall.room ? 1 : 0, 1], extrapolate: 'clamp' }) : 0 }] }]} />
        </View>
        {tools}
      </View>
      {tall.room ? <FloatingLike key={id} letter={letter} y={y} far={far} /> : null}
      {sharing ? <ShareLetter letter={letter} onClose={() => setSharing(false)} /> : null}
    </View>
  );
}

/** The words said to it at the end of the article are in sight from here on, in points before its very end. */
const END_IN_SIGHT = 110;
const GO_MS = 620;
/**
 * «أعجبني» beside him all the way through the article, at its right edge (Mohamed, 2 Jan: «يكون ظاهر على اليمين… ويختفي لو الشخص
 * عمل لايك»). Pressed, the heart fills, rises and goes. It slides out of the page when the reactions at the end come into
 * sight, and is not there at all for an article he has already said a word to.
 */
function FloatingLike({ letter, y, far }: { letter: Letter; y: Animated.Value; far: number }) {
  const { tokens: c, rtl } = useUi();
  const { w, said } = useLetters('no');
  const still = useReducedMotion();
  const on = said[letter.id] !== undefined;
  const [gone, setGone] = useState(on);
  const [failed, setFailed] = useState(false);
  const p = useRef(new Animated.Value(0, { useNativeDriver: Platform.OS !== 'web' })).current;
  useEffect(() => {
    if (!on) {
      // Not sent, or taken back at the end of the article: it is there again.
      p.setValue(0);
      setGone(false);
      return undefined;
    }
    if (still) {
      setGone(true);
      return undefined;
    }
    return runThen(Animated.timing(p, { toValue: 1, duration: GO_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }), GO_MS, () => setGone(true));
  }, [on, p, still]);
  useEffect(() => {
    if (!failed) return undefined;
    const t = setTimeout(() => setFailed(false), 5000);
    return () => clearTimeout(t);
  }, [failed]);
  if (gone && !failed) return null;
  return (
    <Animated.View
      testID="letter-float"
      pointerEvents="box-none"
      style={[styles.float, physicalRight(rtl, 8), { transform: [{ translateX: y.interpolate({ inputRange: [far - END_IN_SIGHT - 60, far - END_IN_SIGHT], outputRange: [0, 90], extrapolate: 'clamp' }) }] }]}
    >
      <Animated.View
        pointerEvents={on ? 'none' : 'auto'}
        style={{
          opacity: p.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] }),
          transform: [{ translateY: p.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 0, -52] }) }, { scale: p.interpolate({ inputRange: [0, 0.2, 0.4, 1], outputRange: [1, 1.3, 1.15, 0.7] }) }],
        }}
      >
        <Pressable
          testID="letter-float-like"
          accessibilityRole="button"
          accessibilityLabel={w.words[0]}
          accessibilityState={{ selected: on }}
          hitSlop={6}
          onPress={() => {
            setFailed(false);
            void lettersStore.say(letter.id, 0).then((sent) => setFailed(!sent));
          }}
          style={[styles.floatBtn, { backgroundColor: on ? '#FBF0D6' : c.card, borderColor: on ? '#E0A52E' : c.line }]}
        >
          <Icon name="heart" size={23} color={on ? '#A8741A' : c.accent} fill={on ? '#E0A52E' : 'none'} />
        </Pressable>
      </Animated.View>
      {failed ? <Text testID="letter-float-not-sent" accessibilityLiveRegion="polite" style={[styles.floatSaid, physicalRight(rtl, 54), { backgroundColor: c.ink, color: c.card }]}>{w.notSent}</Text> : null}
    </Animated.View>
  );
}

function Reactions({ letter, onShare }: { letter: Letter; onShare: () => void }) {
  const { tokens: c, f } = useUi();
  const { w, said } = useLetters('no');
  const mine = said[letter.id];
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const pop = useRef(new Animated.Value(1, { useNativeDriver: Platform.OS !== 'web' })).current;
  useBackStep(open, () => setOpen(false));
  const say = async (word: number) => {
    setOpen(false);
    setFailed(false);
    pop.setValue(0.6);
    Animated.spring(pop, { toValue: 1, speed: 14, bounciness: 14, useNativeDriver: true }).start();
    if (!(await lettersStore.say(letter.id, mine === word ? null : word))) setFailed(true);
  };
  const on = mine !== undefined;
  const count = saidOf(letter);
  return (
    <View style={styles.react}>
      {count > 0 ? <Text testID="letter-said" style={[styles.said, { color: c.muted }]}>{w.saidBy(f.num(count))}</Text> : null}
      {open ? (
        <View testID="letter-words" style={[styles.words, { backgroundColor: c.bg }]}>
          {w.words.map((x, i) => (
            <Pressable key={x} testID={`letter-word-${i}`} accessibilityRole="button" accessibilityState={{ selected: mine === i }} onPress={() => void say(i)} style={[styles.word, { backgroundColor: mine === i ? c.accent : c.card }]}>
              <Text style={[styles.wordText, { color: mine === i ? c.onAccent : c.ink }]}>{x}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <View style={styles.bars}>
        <Pressable
          testID="letter-like"
          accessibilityRole="button"
          accessibilityLabel={on ? w.words[mine] : w.words[0]}
          accessibilityState={{ selected: on }}
          accessibilityActions={[{ name: 'longpress', label: w.others }]}
          onAccessibilityAction={() => setOpen(true)}
          delayLongPress={350}
          onLongPress={() => setOpen(true)}
          onPress={() => void say(on ? mine : 0)}
          style={[styles.act, { backgroundColor: on ? '#FBF0D6' : c.accentSoft }]}
        >
          <Animated.View style={{ transform: [{ scale: pop }] }}><Icon name="heart" size={22} color={on ? '#A8741A' : c.accent} fill={on ? '#E0A52E' : 'none'} /></Animated.View>
          <Text style={[styles.actText, { color: on ? '#6E4A08' : c.accent }]}>{w.words[mine ?? 0]}</Text>
        </Pressable>
        <Pressable testID="letter-others" accessibilityRole="button" accessibilityLabel={w.others} accessibilityState={{ expanded: open }} onPress={() => setOpen((x) => !x)} style={[styles.more, { backgroundColor: c.accentSoft }]}>
          <Icon name={open ? 'down' : 'up'} size={20} color={c.accent} />
        </Pressable>
        <Pressable testID="letter-share-end" accessibilityRole="button" onPress={onShare} style={[styles.act, { backgroundColor: c.accentSoft }]}>
          <Icon name="share" size={20} color={c.accent} />
          <Text style={[styles.actText, { color: c.accent }]}>{w.share}</Text>
        </Pressable>
      </View>
      {failed ? <Text testID="letter-not-sent" accessibilityLiveRegion="polite" style={[styles.said, { color: c.ink }]}>{w.notSent}</Text> : null}
    </View>
  );
}

/** What goes with a shared article: in Arabic, as it is. */
const FROM = { from: 'من «بريد درع المسلم»، مقال جديد كل يوم.', get: 'حمّل تطبيق درع المسلم من المتجر:', watch: 'شاهد الفيديو:' } as const;

/**
 * Sharing an article (Mohamed, 1 Jan): the whole of it as a message that is read where it arrives, with the app's page on the
 * store under it; or one of the ready pictures, by chance, with its beginning and the same address («صورة أخرى» brings the next).
 */
export function ShareLetter({ letter, onClose, first }: { letter: Letter; onClose: () => void; first?: number }) {
  const { tokens: c, rtl } = useUi();
  const { w } = useLetters('no');
  const { width, height, fontScale } = useWindowDimensions();
  const [k, setK] = useState(() => first ?? Math.floor(Math.random() * TEMPLATES.length));
  const [busy, setBusy] = useState(false);
  const [how, setHow] = useState<'text' | 'picture'>(first === undefined ? 'text' : 'picture');
  const ref = useRef<HostInstance>(null);
  const wide = Math.max(180, Math.min(300, width - 72, (height * 0.9 - 250 * fontScale) * 0.8));
  const message = letterMessage(letter, FROM, APP_URL);
  const share = async () => {
    setBusy(true);
    try {
      if (how === 'text') {
        await Share.share({ message }, { dialogTitle: w.sharePicture });
        setBusy(false);
        return;
      }
      const uri = await captureRef(ref as never, { format: 'png', quality: 1, width: PICTURE_W, height: PICTURE_H, result: 'tmpfile' });
      const under = [`*${letter.title}*`, sharedLine(letter), `${FROM.from}\n${FROM.get}\n${APP_URL}`].filter(Boolean).join('\n\n');
      const open = Platform.OS === 'android' ? await getContentUriAsync(uri).catch(() => null) : null;
      if (open && sharePictureWith(open, under, w.sharePicture)) {
        setBusy(false);
        return;
      }
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: w.sharePicture });
    } catch {
      // The picture could not be drawn or handed over: the sheet stays, to try again.
    }
    setBusy(false);
  };
  return (
    <BottomSheet visible onClose={onClose} background={c.card} rtl={rtl} testID="letter-share-sheet">
      <Text accessibilityRole="header" style={[styles.sheetTitle, { color: c.ink }]}>{w.sharePicture}</Text>
      <View style={styles.how}>
        <Segmented<'text' | 'picture'> testID="letter-how" label={w.sharePicture} value={how} onChange={setHow} options={[{ value: 'text', label: w.asText }, { value: 'picture', label: w.asPicture }]} colors={{ track: c.bg, active: c.accent, activeInk: c.onAccent, ink: c.ink }} fill />
      </View>
      <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheetBody}>
        {how === 'text' ? <View style={styles.bubble}><Text testID="letter-message-arabic" style={styles.bubbleText}>{message}</Text></View> : <View style={styles.frame}>
          {/* The name on it is the app's Arabic one: the article is in Arabic. */}
          <View ref={ref} collapsable={false}><LetterPicture k={k} title={letter.title} line={sharedLine(letter)} brand={strings('ar').appName} width={wide} /></View>
        </View>}
      </ScrollView>
      <View style={styles.bars}>
        {how === 'picture' ? <Pressable testID="letter-another" accessibilityRole="button" onPress={() => setK((x) => (x + 1) % TEMPLATES.length)} style={[styles.act, { backgroundColor: c.accentSoft }]}>
          <Text style={[styles.actText, { color: c.accent }]}>{w.another}</Text>
        </Pressable> : null}
        <Pressable testID="letter-share-go" accessibilityRole="button" accessibilityState={{ busy }} disabled={busy} onPress={() => void share()} style={[styles.act, { backgroundColor: '#1E8A5A' }]}>
          {busy ? <ActivityIndicator color="#FFFFFF" /> : <Icon name="share" size={20} color="#FFFFFF" />}
          <Text style={[styles.actText, styles.white]}>{busy ? w.preparing : w.share}</Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  grow: { flex: 1 },
  rtl: { direction: 'rtl' },
  scroll: { flexGrow: 1, paddingBottom: 24 },
  over: { position: 'absolute', top: 0, start: 0, end: 0 },
  track: { height: 4 },
  bar: { height: 4, backgroundColor: '#F0C65A' },
  tools: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingTop: 8 },
  bare: { paddingTop: 4 },
  tool: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, backgroundColor: 'rgba(20,33,61,0.86)', alignItems: 'center', justifyContent: 'center' },
  toolText: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 16 },
  off: { opacity: 0.45 },
  cover: { justifyContent: 'flex-end', paddingHorizontal: 20, paddingTop: 76, paddingBottom: 18, gap: 4, overflow: 'hidden' },
  title: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 26, lineHeight: 39 },
  meta: { color: '#FFFFFF', opacity: 0.92, fontFamily: FONTS.regular, fontSize: 14, lineHeight: 23 },
  body: { direction: 'rtl', paddingHorizontal: 18, paddingTop: 18, gap: 14 },
  block: { gap: 4 },
  ground: { borderRadius: 18, paddingVertical: 12, paddingHorizontal: 16 },
  edged: { borderStartWidth: 4, paddingStart: 14 },
  heading: { marginTop: 6 },
  centred: { textAlign: 'center' },
  under: { textDecorationLine: 'underline' },
  mark: { backgroundColor: '#FFE9A8', color: '#3A2C05' },
  float: { position: 'absolute', bottom: 18 },
  floatBtn: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center', shadowColor: '#10241C', shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 5 },
  floatSaid: { position: 'absolute', bottom: 2, width: 220, borderRadius: 14, overflow: 'hidden', paddingHorizontal: 12, paddingVertical: 8, fontFamily: FONTS.medium, fontSize: 13.5, lineHeight: 22, textAlign: 'center' },
  react: { paddingHorizontal: 18, paddingTop: 26, gap: 10 },
  said: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 23 },
  words: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, borderRadius: 22, padding: 8 },
  word: { flexGrow: 1, flexBasis: '45%', minHeight: 48, borderRadius: 16, paddingHorizontal: 8, paddingVertical: 6, alignItems: 'center', justifyContent: 'center' },
  wordText: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 24, textAlign: 'center' },
  bars: { flexDirection: 'row', gap: 8 },
  act: { flex: 1, minWidth: 0, minHeight: 50, borderRadius: RADIUS.pill, paddingHorizontal: 10, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  actText: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 15, lineHeight: 23, textAlign: 'center' },
  more: { width: MIN_TOUCH, minHeight: 50, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  white: { color: '#FFFFFF' },
  mid: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  midText: { fontFamily: FONTS.medium, fontSize: 16, lineHeight: 27, textAlign: 'center' },
  sheetTitle: { fontFamily: FONTS.bold, fontSize: 18, lineHeight: 28, textAlign: 'center' },
  sheetScroll: { flexShrink: 1 },
  sheetBody: { alignItems: 'center', paddingBottom: 4 },
  frame: { borderRadius: 18, overflow: 'hidden' },
  how: { marginBottom: 12 },
  // As it looks where it arrives.
  bubble: { alignSelf: 'stretch', backgroundColor: '#D9F5CF', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, direction: 'rtl' },
  bubbleText: { color: '#17241C', fontFamily: FONTS.regular, fontSize: 14.5, lineHeight: 26 },
});
