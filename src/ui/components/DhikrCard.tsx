/**
 * One dhikr on its card: its name, its text, the ticket's line and the reward under it. It is made once and then only
 * moved (useDeck): it is not drawn again for a count, a minute or a move, so the cards beside the one read wait ready.
 * What does follow the moment (the voice, the time it is read) is in small parts of its own.
 */
import { createContext, memo, useContext, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { voiceOf } from '../../data/azkarVoice';
import { zikrMeaning, zikrTranslation } from '../../data/azkarI18n';
import { splitBasmala } from '../../domain/basmala';
import type { SessionKind, Zikr } from '../../domain/types';
import { REWARD_NAMES } from '../../i18n/strings';
import { zikrTitle } from '../../i18n/zikr';
import { voiceHere } from '../../services/azkarVoiceFiles';
import { zikrVoice } from '../../services/zikrVoice';
import type { slotStyle } from '../useDeck';
import { FONTS, RADIUS, nastaliq, type Palette } from '../theme';
import { useUi } from '../useUi';
import { Icon } from './Icon';
import { ZikrListen } from './ZikrListen';
import { ZikrListenAll } from './ZikrListenAll';
import { SEAM, TicketSeam, seamAt } from './ZikrTicket';

/** The dhikr read now: only the parts that ask for it are drawn again when it changes. */
export const DhikrNow = createContext(-1);

/** Free at the foot of every card: the lamp stands on its edge, over no word. */
export const LAMP_ROOM = 44;

/** The room of the card as last measured: the next card starts with its line where it will stay. */
export interface CardRoom {
  head: number;
  box: number;
}

interface Props {
  /** The dhikr's place in the book's azkar. */
  index: number;
  zikr: Zikr;
  kind: SessionKind;
  palette: Palette;
  fontSize: number;
  /** A short phone with large text: the line under the name steps aside. */
  tight: boolean;
  tapAnywhere: boolean;
  words: ReturnType<typeof slotStyle>['words'];
  room: RefObject<CardRoom>;
  onTap: () => void;
  /** Every recording from this dhikr to the end of the list. */
  hearFrom: (index: number) => readonly string[];
  onListenAll: (times: boolean) => void;
  onVoiceFailed: () => void;
  initialListenAll?: boolean;
}

/** Which of its times a dhikr of the list is read; '' for the others. */
const roundOf = (index: number) => () => {
  const v = zikrVoice.state();
  return v.mode === 'list' && v.index === index && v.rounds > 1 ? `${v.round} ${v.rounds}` : '';
};

function KindChip({ index, label, palette: pal }: { index: number; label: string; palette: Palette }) {
  const { t, f } = useUi();
  const [round, rounds] = useSyncExternalStore(zikrVoice.subscribe, roundOf(index)).split(' ').map(Number);
  return (
    <Text testID="kind-chip" numberOfLines={1} style={[styles.chip, { backgroundColor: pal.chip, color: pal.chipInk }]}>
      {rounds > 1 ? t.azkar.listenRound(f.num(round), f.num(rounds)) : label}
    </Text>
  );
}

/** The two listening buttons: at work on the card read, and only their looks on the cards beside it. */
function Listening({ index, name, palette: pal, hearFrom, onListenAll, onVoiceFailed, initialListenAll }: Pick<Props, 'index' | 'palette' | 'hearFrom' | 'onListenAll' | 'onVoiceFailed' | 'initialListenAll'> & { name: string | null }) {
  const now = useContext(DhikrNow) === index;
  const list = hearFrom(index);
  if (now)
    return (
      <>
        {list.length ? <ZikrListenAll palette={pal} names={list} onPlay={onListenAll} initialOpen={initialListenAll} /> : null}
        {name !== null ? <ZikrListen name={name} palette={pal} onFailed={onVoiceFailed} /> : null}
      </>
    );
  return (
    <>
      {list.length ? (
        <View style={[styles.allLook, { backgroundColor: pal.chip }]}>
          <Icon name="listenAll" size={20} color={pal.accent} />
        </View>
      ) : null}
      {name !== null ? (
        <View style={styles.oneLook}>
          <Svg width={44} height={44} style={StyleSheet.absoluteFill}>
            <Circle cx={22} cy={22} r={20} fill="none" stroke={pal.track} strokeWidth={3} />
          </Svg>
          <View style={[styles.oneDisc, { backgroundColor: pal.accent }]}>
            {voiceHere(name) !== null ? <Icon name="play" size={15} color={pal.onAccent} fill={pal.onAccent} /> : <Icon name="download" size={18} color={pal.onAccent} />}
          </View>
        </View>
      ) : null}
    </>
  );
}

/** Left for another dhikr: it opens on its text again. */
function WhenLeft({ index, run }: { index: number; run: () => void }) {
  const now = useContext(DhikrNow) === index;
  const was = useRef(now);
  useEffect(() => {
    if (was.current && !now) run();
    was.current = now;
  }, [now]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export const DhikrCard = memo(function DhikrCard({ index, zikr, kind, palette: pal, fontSize, tight, tapAnywhere, words, room, onTap, hearFrom, onListenAll, onVoiceFailed, initialListenAll }: Props) {
  const { t, f, lang } = useUi();
  const [details, setDetails] = useState(false);
  const scroller = useRef<ScrollViewInstance>(null);
  const seamY = useRef(0);
  /** The details were just opened: once they are laid out, the line goes to the top, so they are read at once. */
  const toShow = useRef(false);
  const [headH, setHeadH] = useState(room.current.head);
  const [boxH, setBoxH] = useState(room.current.box);
  // A soft fade at the card's foot while more text lies below.
  const [moreBelow, setMoreBelow] = useState(false);
  const scrollBox = useRef({ box: 0, content: 0, y: 0 });
  const checkMore = () => {
    const b = scrollBox.current;
    setMoreBelow(b.content - b.box - b.y > 8);
  };
  const toggleDetails = () => {
    toShow.current = !details;
    setDetails(!details);
  };
  const en = zikrTranslation(zikr.id, lang);
  const surah = splitBasmala(kind === 'e' && zikr.text.e ? zikr.text.e : zikr.text.m);
  // Where it comes from (the opening, z25, z26).
  const notice = en ? (en.notice ?? zikr.notice) : zikr.notice;
  const kindLabel = zikr.repeat > 1 ? `${t.azkar.kinds[zikr.kind]}${t.common.comma}${f.times(zikr.repeat)}` : t.azkar.kinds[zikr.kind];
  return (
    <View style={[styles.card, { backgroundColor: pal.card }]}>
      <WhenLeft
        index={index}
        run={() => {
          setDetails(false);
          scroller.current?.scrollTo?.({ y: 0, animated: false });
        }}
      />
      {/* The dhikr's name, reward and kind. */}
      <View
        testID="zikr-head"
        style={styles.headRow}
        onLayout={(e) => {
          room.current.head = e.nativeEvent.layout.height;
          setHeadH(e.nativeEvent.layout.height);
        }}
      >
        <View style={styles.headInfo}>
          <Pressable testID="zikr-card-tap" accessible={false} disabled={!tapAnywhere} onPress={onTap} android_ripple={tapAnywhere ? { color: pal.track, foreground: true } : undefined}>
            <Text testID="zikr-title" numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.title, { color: pal.ink }]}>{zikr.kind === 'own' ? zikr.title.m : zikrTitle(index, kind, lang)}</Text>
            {tight ? null : (
              <View style={styles.metaRow}>
                {/* His own words carry no reward of ours. */}
                {zikr.kind === 'own' ? null : <Text testID="reward-name" numberOfLines={2} style={[styles.meta, styles.shrink, { color: pal.muted }]}>{REWARD_NAMES[lang][zikr.icon]}</Text>}
                <KindChip index={index} label={kindLabel} palette={pal} />
              </View>
            )}
          </Pressable>
        </View>
        <Listening index={index} name={voiceOf(zikr, kind)} palette={pal} hearFrom={hearFrom} onListenAll={onListenAll} onVoiceFailed={onVoiceFailed} initialListenAll={initialListenAll} />
      </View>
      <Animated.View testID="zikr-slide" style={[styles.textScroll, words]}>
      <View style={styles.textScroll}>
      <ScrollView
        ref={scroller}
        testID="zikr-scroll"
        style={styles.textScroll}
        contentContainerStyle={styles.textGrow}
        scrollEventThrottle={64}
        onLayout={(e) => {
          const h = e.nativeEvent.layout.height;
          scrollBox.current.box = h;
          room.current.box = h;
          setBoxH(h);
          checkMore();
        }}
        onContentSizeChange={(_w, h) => {
          scrollBox.current.content = h;
          if (toShow.current) {
            toShow.current = false;
            scroller.current?.scrollTo?.({ y: seamY.current, animated: true });
          }
          checkMore();
        }}
        onScroll={(e) => {
          scrollBox.current.y = e.nativeEvent.contentOffset.y;
          checkMore();
        }}
      >
      <Pressable testID="zikr-text-tap" accessible={false} disabled={!tapAnywhere} onPress={onTap} style={styles.textGrow}>
        <View testID="zikr-upper" style={[styles.textPad, { minHeight: Math.max(0, seamAt(headH, boxH) - SEAM / 2) }]}>
        {surah.basmala ? (
          <Text testID="basmala" style={[styles.zikrText, styles.basmala, { color: pal.chipInk, fontSize: fontSize, lineHeight: Math.round(fontSize * 1.85) }]}>
            {surah.basmala}
          </Text>
        ) : null}
        <Text testID="zikr-text" style={[styles.zikrText, zikr.ayah && styles.ayah, { color: pal.ink, fontSize: fontSize, lineHeight: Math.round(fontSize * 1.85) }]}>
          {surah.rest}
        </Text>
        {zikr.alternative ? (
          <View testID="zikr-alternative" style={styles.alternative}>
            <View style={[styles.altRule, { backgroundColor: pal.track }]} />
            <Text style={[styles.altLabel, { color: pal.chipInk }]}>{lang === 'ar' ? zikr.alternative.label : t.azkar.altLabel}</Text>
            <Text style={[styles.zikrText, { color: pal.ink, fontSize: fontSize, lineHeight: Math.round(fontSize * 1.85) }]}>{zikr.alternative.text}</Text>
          </View>
        ) : null}
        {en ? (
          <View testID="meaning" style={[styles.virtue, { borderColor: pal.track, borderWidth: 1 }]}>
            <Text style={[styles.virtueTitle, { color: pal.chipInk }]}>{t.azkar.meaning}</Text>
            <Text style={[styles.virtueText, { color: pal.ink }, nastaliq(lang, 14)]}>{zikrMeaning(zikr.id, kind, lang)}</Text>
          </View>
        ) : null}
        </View>
        {/* A dhikr of his own has nothing under the line, so it has no line. */}
        {zikr.kind === 'own' ? null : (
          <View onLayout={(e) => { seamY.current = e.nativeEvent.layout.y; }}>
            <TicketSeam palette={pal} />
          </View>
        )}
        <View testID="virtue" style={styles.stub}>
          {zikr.virtue ? (
            <>
              <View style={styles.rewardHead}>
                <Text accessibilityRole="header" style={[styles.virtueTitle, { color: pal.chipInk }]}>{t.azkar.reward}</Text>
                {zikr.proof || zikr.hisn ? (
                  <Pressable testID="virtue-details" accessibilityRole="button" accessibilityState={{ expanded: details }} onPress={toggleDetails} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
                    <Text style={[styles.detailsText, { color: pal.muted }]}>{details ? t.azkar.hideDetails : t.azkar.details}</Text>
                  </Pressable>
                ) : null}
              </View>
              <Text testID="virtue-text" style={[styles.rewardText, { color: pal.ink }, nastaliq(lang, 15)]}>{en ? en.virtue : zikr.virtue.text}</Text>
              <Text testID="virtue-source" style={[styles.rewardSource, { color: pal.muted }]}>{en ? en.source : zikr.virtue.source}</Text>
            </>
          ) : notice ? (
            // The opening line has no narrated reward: where it comes from is said in its place.
            <Text testID="zikr-notice" style={[styles.notice, { color: pal.muted }, nastaliq(lang, 14)]}>{notice}</Text>
          ) : null}
          {details && (zikr.proof || zikr.hisn) ? (
            <View testID="virtue-more" style={[styles.virtue, styles.detailsBox, { backgroundColor: pal.chip }]}>
              {/* The evidence from the Quran and the authentic Sunnah comes first, in every language (Mohamed, 20 Dec). */}
              {zikr.proof ? (
                <View testID="virtue-proof" style={zikr.hisn ? [styles.proof, { borderBottomColor: pal.track }] : styles.proofAlone}>
                  <Text style={[styles.virtueTitle, { color: pal.chipInk }]}>{t.azkar.proofTitle}</Text>
                  <Text testID="virtue-proof-text" style={[styles.virtueText, { color: pal.ink }, nastaliq(lang, 14)]}>{en?.proof ?? zikr.proof.text}</Text>
                  <Text style={[styles.virtueSource, { color: pal.muted }]}>{en?.proofSource ?? zikr.proof.source}</Text>
                </View>
              ) : null}
              {zikr.hisn ? (
                <>
                  <Text style={[styles.virtueTitle, { color: pal.chipInk }]}>{t.azkar.hisnNote}</Text>
                  <Text testID="virtue-hisn" style={[styles.virtueText, { color: pal.ink }]}>{zikr.hisn}</Text>
                </>
              ) : null}
            </View>
          ) : null}
        </View>
      </Pressable>
      </ScrollView>
      {moreBelow ? (
        <Svg testID="zikr-more-below" pointerEvents="none" style={styles.fade} width="100%" height={36}>
          <Defs>
            <LinearGradient id={`fade${index}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={pal.card} stopOpacity={0} />
              <Stop offset="1" stopColor={pal.card} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height={36} fill={`url(#fade${index})`} />
        </Svg>
      ) : null}
      </View>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: 20, overflow: 'hidden' },
  allLook: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  oneLook: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  oneDisc: { width: 33, height: 33, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 2 },
  headInfo: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
  title: { fontFamily: FONTS.bold, fontSize: 16 },
  meta: { fontFamily: FONTS.regular, fontSize: 12 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  shrink: { flexShrink: 1 },
  chip: { fontFamily: FONTS.semibold, fontSize: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill, overflow: 'hidden' },
  textScroll: { flex: 1 },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  textGrow: { flexGrow: 1 },
  textPad: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16, gap: 12 },
  stub: { flexGrow: 1, gap: 2, paddingHorizontal: 16, paddingTop: 4, paddingBottom: LAMP_ROOM },
  rewardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rewardText: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 26 },
  rewardSource: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 20 },
  detailsBox: { marginTop: 8 },
  proofAlone: { gap: 4 },
  detailsText: { fontFamily: FONTS.semibold, fontSize: 13 },
  zikrText: { fontFamily: FONTS.quran, textAlign: 'justify', writingDirection: 'rtl' },
  ayah: { fontFamily: FONTS.mushaf },
  basmala: { textAlign: 'center', marginBottom: 6 },
  alternative: { marginTop: 14, gap: 8 },
  altRule: { height: 1, width: 56, alignSelf: 'center', borderRadius: 1 },
  altLabel: { fontFamily: FONTS.semibold, fontSize: 13, textAlign: 'center' },
  virtue: { borderRadius: 16, padding: 14, gap: 4 },
  virtueTitle: { fontFamily: FONTS.bold, fontSize: 13 },
  proof: { gap: 4, paddingBottom: 10, marginBottom: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  virtueText: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 22 },
  virtueSource: { fontFamily: FONTS.regular, fontSize: 12 },
  notice: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 24 },
});
