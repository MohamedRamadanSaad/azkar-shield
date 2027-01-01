/**
 * «بريد درع المسلم» (Mohamed, 31 Dec, design ج): the last days as cards, and «جميع ما سبق», a list that brings ten more
 * whenever its end is reached.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { dayCards, saidOf, type Letter } from '../../domain/letters';
import { comma } from '../../i18n/format';
import { lettersStore } from '../../services/letters';
import { Icon } from '../components/Icon';
import { Segmented } from '../components/Segmented';
import { LoadingMark } from '../heavy';
import { FONTS, MIN_TOUCH, RADIUS, softCard } from '../theme';
import { useUi } from '../useUi';
import { Cover } from './covers';
import { Figures } from './Figures';
import { MAIL_COLOR } from './HomeMail';
import { LetterDeck } from './LetterDeck';
import { ShareLetter } from './LetterScreen';
import { tellOf, useLetters } from './useLetters';

/** No articles here yet: they are coming, there is no internet, or none was written. */
function Nothing({ children }: { children?: ReactNode }) {
  const { tokens: c } = useUi();
  const { state, w, refresh } = useLetters('no');
  if (state === 'loading' || state === 'idle')
    return <View style={styles.mid}><LoadingMark icon="mail" testID="letters-loading" /><Text style={[styles.midText, { color: c.muted }]}>{w.loading}</Text></View>;
  return (
    <View style={styles.mid}>
      <Icon name="mail" size={54} color={c.muted} strokeWidth={1.5} />
      <Text testID="letters-none" style={[styles.midText, { color: c.ink }]}>{state === 'offline' ? w.offline : (children ?? w.empty)}</Text>
      {state === 'offline' ? (
        <Pressable testID="letters-retry" accessibilityRole="button" onPress={() => void refresh()} style={[styles.pill, { backgroundColor: c.accent }]}>
          <Text style={[styles.pillText, { color: c.onAccent }]}>{w.retry}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function LettersScreen({ onOpen, onAll }: { onOpen: (id: number) => void; onAll: () => void }) {
  const { tokens: c, f, lang } = useUi();
  const s = useLetters('now');
  const { w, day, dated } = s;
  const { height, fontScale } = useWindowDimensions();
  const cards = useMemo(() => dayCards(s.letters), [s.letters]);
  const [sharing, setSharing] = useState<Letter | null>(null);
  const [chosen, setAt] = useState(0);
  const at = Math.min(chosen, Math.max(0, cards.length - 1));
  const now = cards[at];
  // The first article of each day stands for it in the row.
  const firsts = cards.flatMap((x, i) => (x.n === 1 ? [{ ...x, i }] : []));
  // The whole of it on the screen: what is left under the first row and the days.
  const [room, setRoom] = useState(height * 0.72);
  const tall = Math.max(fontScale > 1.1 ? 372 : 332, Math.min(500, room - 190));
  return (
    <ScrollView testID="letters-screen" onLayout={(e) => setRoom(e.nativeEvent.layout.height)} contentContainerStyle={styles.body}>
      <View style={styles.head}>
        <Text style={[styles.daily, { color: c.muted }]}>{now && now.of > 1 ? w.ofDay(f.num(now.of)) : w.daily}</Text>
        <Pressable testID="letters-all" accessibilityRole="button" onPress={onAll} style={[styles.pill, { backgroundColor: c.card }]}>
          <Text style={[styles.pillText, { color: c.accent }]}>{w.all}</Text>
        </Pressable>
      </View>
      {cards.length === 0 ? <Nothing /> : (
        <>
          <View style={styles.week}>
            {firsts.map(({ letter: l, day: nth, of, i }) => {
              const d = day(l.at);
              const on = nth === now?.day;
              const fresh = cards.some((x) => x.day === nth && !s.seen.includes(x.letter.id));
              return (
                <Pressable key={l.id} testID={`letters-day-${nth}`} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${dated(l.at)}${comma(lang)}${of > 1 ? w.ofDay(f.num(of)) : l.title}`} onPress={() => setAt(i)} style={[styles.weekDay, { backgroundColor: on ? c.accent : c.card }]}>
                  <Text maxFontSizeMultiplier={1.1} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[styles.weekName, { color: on ? c.onAccent : c.muted }]}>{d.weekday}</Text>
                  <Text maxFontSizeMultiplier={1.1} style={[styles.weekN, { color: on ? c.onAccent : c.ink }]}>{f.num(new Date(l.at).getDate())}</Text>
                  {of > 1 ? <View testID={`letters-many-${nth}`} style={styles.pips}>{Array.from({ length: Math.min(of, 5) }, (_, x) => <View key={x} style={[styles.pip, { backgroundColor: on ? c.onAccent : MAIL_COLOR }]} />)}</View> : null}
                  {fresh ? <View testID={`letters-new-${nth}`} style={styles.weekDot} /> : null}
                </Pressable>
              );
            })}
          </View>
          <LetterDeck cards={cards} at={at} onAt={setAt} onOpen={(l) => onOpen(l.id)} onShare={setSharing} height={tall} />
          {s.state === 'offline' ? <Text testID="letters-offline" style={[styles.note, { color: c.muted }]}>{w.offline}</Text> : null}
          {sharing ? <ShareLetter letter={sharing} onClose={() => setSharing(null)} /> : null}
        </>
      )}
    </ScrollView>
  );
}

export function AllLettersScreen({ onOpen }: { onOpen: (id: number) => void }) {
  const { tokens: c, lang, f } = useUi();
  const s = useLetters('now');
  const { w } = s;
  const [mine, setMine] = useState<'all' | 'saved'>('all');
  const [bringing, setBringing] = useState(false);
  const [lost, setLost] = useState(false);
  const list = mine === 'saved' ? s.saved : s.letters;
  const older = async () => {
    if (mine === 'saved' || bringing || !s.more || s.state === 'loading') return;
    setBringing(true);
    setLost(false);
    await lettersStore.older().catch(() => setLost(true));
    setBringing(false);
  };
  const row = ({ item: l }: { item: Letter }) => (
    <Pressable testID={`letter-row-${l.id}`} accessibilityRole="button" onPress={() => onOpen(l.id)} style={[softCard(c, 18), styles.row]}>
      <View style={styles.thumb}><Cover k={l.cover} id={`r${l.id}`} /></View>
      <View style={styles.grow}>
        <View style={styles.rtl}><Text testID={`letter-row-arabic-${l.id}`} style={[styles.rowTitle, { color: c.ink }]}>{l.title}</Text></View>
        <Text style={[styles.rowMeta, { color: c.muted }]}>{`${s.dated(l.at)}${comma(lang)}${tellOf(l, w, f)}`}</Text>
        <Figures letter={l} color={c.muted} testID={`letter-row-figures-${l.id}`} />
      </View>
      {saidOf(l) > 0 ? <View testID={`letter-row-said-${l.id}`} accessible accessibilityLabel={w.saidBy(f.num(saidOf(l)))} style={styles.rowSaid}><Icon name="heart" size={15} color="#D9566A" fill="#D9566A" /><Text style={[styles.rowMeta, { color: c.muted }]}>{f.num(saidOf(l))}</Text></View> : null}
      {s.seen.includes(l.id) ? null : <View accessible accessibilityLabel={w.unread} style={styles.dot} />}
    </Pressable>
  );
  return (
    <FlatList
      testID="letters-list"
      data={list}
      keyExtractor={(l) => String(l.id)}
      renderItem={row}
      contentContainerStyle={styles.list}
      onEndReached={() => void older()}
      onEndReachedThreshold={0.4}
      ListHeaderComponent={
        <Segmented<'all' | 'saved'>
          testID="letters-mine"
          label={w.all}
          value={mine}
          onChange={setMine}
          options={[{ value: 'all', label: w.all }, { value: 'saved', label: w.saved }]}
          colors={{ track: c.card, active: c.accent, activeInk: c.onAccent, ink: c.muted }}
          fill
        />
      }
      ListEmptyComponent={mine === 'saved' ? <View style={styles.mid}><Icon name="bookmark" size={48} color={c.muted} strokeWidth={1.5} /><Text testID="letters-none-saved" style={[styles.midText, { color: c.ink }]}>{w.noSaved}</Text></View> : <Nothing />}
      ListFooterComponent={
        mine === 'saved' || list.length === 0 ? undefined : bringing ? (
          <View testID="letters-ten" style={styles.ten}><ActivityIndicator color={c.accent} /><Text style={[styles.note, { color: c.muted }]}>{w.ten}</Text></View>
        ) : s.more ? (
          <Pressable testID="letters-more" accessibilityRole="button" onPress={() => void older()} style={[styles.pill, styles.more, { backgroundColor: c.card }]}>
            <Text style={[styles.pillText, { color: c.accent }]}>{lost ? w.retry : w.all}</Text>
          </Pressable>
        ) : (
          <Text style={[styles.note, { color: c.muted }]}>{w.end}</Text>
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  body: { flexGrow: 1, paddingHorizontal: 16, paddingBottom: 28, gap: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  daily: { flex: 1, minWidth: 0, fontFamily: FONTS.medium, fontSize: 15, lineHeight: 24 },
  pill: { minHeight: MIN_TOUCH, borderRadius: RADIUS.pill, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  pillText: { fontFamily: FONTS.bold, fontSize: 14.5 },
  week: { flexDirection: 'row', gap: 7 },
  weekDay: { flex: 1, minWidth: 0, maxWidth: 110, minHeight: 62, borderRadius: 16, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  weekName: { fontFamily: FONTS.medium, fontSize: 12.5, lineHeight: 20 },
  weekN: { fontFamily: FONTS.bold, fontSize: 18, lineHeight: 26 },
  pips: { flexDirection: 'row', gap: 3, height: 5, marginTop: 1 },
  pip: { width: 5, height: 5, borderRadius: 3 },
  rowSaid: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  weekDot: { position: 'absolute', top: 6, end: 8, width: 8, height: 8, borderRadius: 4, backgroundColor: MAIL_COLOR },
  mid: { flexGrow: 1, minHeight: 260, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  midText: { fontFamily: FONTS.medium, fontSize: 16, lineHeight: 27, textAlign: 'center' },
  note: { fontFamily: FONTS.regular, fontSize: 13.5, lineHeight: 22, textAlign: 'center' },
  list: { flexGrow: 1, paddingHorizontal: 16, paddingBottom: 28, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10 },
  thumb: { width: 66, height: 66, borderRadius: 14, overflow: 'hidden' },
  grow: { flex: 1, minWidth: 0, gap: 2 },
  rtl: { direction: 'rtl' },
  rowTitle: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 26 },
  rowMeta: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: MAIL_COLOR, marginEnd: 4 },
  ten: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 12 },
  more: { alignSelf: 'center', marginTop: 4 },
});
