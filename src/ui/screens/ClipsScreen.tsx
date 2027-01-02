/**
 * «سحابة درع المسلم الصوتية» (Mohamed, 28 Dec to 2 Jan; board «clips», design ب), in the bar at the foot: the sounds he
 * offers, from the panel of sabil-elmomneen.org, under the parts he names there. A clip is heard at once without bringing
 * it whole, a touch on its wave
 * goes to any moment of it, the next follows it, and it plays on with the phone locked (services/clipPlayer). The bell puts it on an
 * alarm (ClipAlarmSheet). What was heard of it stays on the phone and it goes on from there; «تحميل» brings the whole
 * of it, and then it says «متاح بلا إنترنت».
 */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { alertSound } from '../../data/alertSounds';
import { clipWords, groupColor, shownClips, usesOf, type Clip } from '../../domain/clips';
import { isRtl } from '../../domain/types';
import { CLIP_PLAYER_TEXT } from '../../i18n/clipPlayer';
import { comma } from '../../i18n/format';
import { clipNews } from '../../services/clipNews';
import { clipPlaces } from '../../services/clipPlaces';
import { clipPlayer, playClips, seekClip, toggleClip } from '../../services/clipPlayer';
import { clipLikes } from '../../services/clipLikes';
import { clipUrl } from '../../services/clips';
import { useApp } from '../../state/AppState';
import { ClipAlarmSheet, useAlarmWords } from '../clips/ClipAlarmSheet';
import { ClipWave } from '../clips/ClipWave';
import { useClips } from '../clips/useClips';
import { BottomSheet } from '../components/BottomSheet';
import { Icon } from '../components/Icon';
import { FONTS, MIN_TOUCH, softCard } from '../theme';
import { useUi } from '../useUi';

/** The play button's mark, on white over every part's colour. */
const COVER_INK = '#14213D';
const HEART = '#E5395F';

/** What is heard and how it goes, without its place: the rows are not drawn again each half second. */
const heard = () => {
  const { track, state } = clipPlayer.state();
  return track ? `${state} ${track.id}` : '';
};

/** `show`: he came from the phone's own player; each time has its number. */
export function ClipsScreen({ show }: { show?: number }) {
  const { settings } = useApp();
  const { t, f, lang, tokens: c } = useUi();
  const [w, p] = [t.clips, CLIP_PLAYER_TEXT[lang]];
  const { clips, groups, state, refresh, get, drop, getting, got, failed } = useClips(true);
  const alarms = useAlarmWords();
  const hearts = useSyncExternalStore(clipLikes.subscribe, clipLikes.get);
  const [state0, current] = useSyncExternalStore(clipPlayer.subscribe, heard).split(' ');
  const [chosen, setChosen] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [asking, setAsking] = useState<Clip | null>(null);
  useEffect(() => {
    void clipPlaces.load();
    void clipLikes.load();
  }, []);

  // Before him now: no longer counted on «المزيد».
  useEffect(() => void clipNews.saw(clips), [clips]);

  // A part that was taken away meanwhile leaves «الكل».
  const group = groups.some((g) => g.id === chosen) ? chosen : null;
  const shown = useMemo(() => shownClips(clips, group, query, lang), [clips, group, query, lang]);
  // What is heard as he comes in is before him (Mohamed, 2 Jan 2027), until the list has come or he moves it himself. The rows
  // are of different heights, so a place not drawn yet is come near to first.
  const rows = useRef<FlatList<Clip>>(null);
  const sought = useRef<string | null>(null);
  useEffect(() => {
    sought.current = clipPlayer.state().track?.id ?? null;
    if (show) {
      setChosen(null);
      setQuery('');
    }
  }, [show]);
  const settled = state === 'fresh' || state === 'offline';
  useEffect(() => {
    const index = sought.current ? shown.findIndex((x) => x.id === sought.current) : -1;
    if (index > 0) rows.current?.scrollToIndex({ index, animated: false });
    if (settled) sought.current = null;
  }, [show, shown, settled]);
  const near = useCallback(({ index, averageItemLength }: { index: number; averageItemLength: number }) => {
    rows.current?.scrollToOffset({ offset: index * averageItemLength, animated: false });
    setTimeout(() => rows.current?.scrollToIndex({ index, animated: false }), 120);
  }, []);
  const kept = (clip: Clip) => settings.clips.find((k) => k.id === clip.id);
  /** From this place of it, or where he stopped, and the others of the page after it. */
  const start = (clip: Clip, at?: number) => {
    const from = shown.slice(shown.indexOf(clip));
    void playClips(
      t.appName,
      from.map((x) => {
        const { name, about } = clipWords(x, lang);
        return { id: x.id, source: alertSound(x.id)?.raw ?? kept(x)?.uri ?? clipUrl(x), title: name, artist: about || w.title, secs: x.secs };
      }),
      at,
    );
  };
  const play = (clip: Clip) => (current === clip.id && state0 !== 'failed' ? toggleClip() : start(clip));
  const seek = (clip: Clip, to: number) => (current === clip.id && state0 !== 'failed' ? seekClip(to * clipPlayer.state().length) : start(clip, to));
  const loading = state === 'loading';
  const status = loading && !clips.length ? w.loading : state === 'offline' ? w.offline : '';
  const alarm = clips.find((x) => x.id === open);

  const row = (clip: Clip) => {
    const { name, about } = clipWords(clip, lang);
    const uses = usesOf(clip.id, settings);
    const where = [...uses.prayers.map((x) => `${w.before(t.prayers[x])} ${alarms.prayer(x).clock}`), ...uses.azkar.map((k) => `${t.azkarTitle[k]} ${alarms.azkar(k).clock}`)];
    const mine = current === clip.id;
    const on = mine && (state0 === 'playing' || state0 === 'loading');
    const coming = getting === clip.id;
    // The app's own clip is on every phone.
    const own = alertSound(clip.id) !== null;
    const here = own || kept(clip) !== undefined;
    const liked = hearts.mine.includes(clip.id);
    const likes = hearts.counts[clip.id] ?? clip.likes ?? 0;
    return (
      <View testID={`clip-${clip.id}`} style={[softCard(c, 20), styles.card]}>
        <View style={[styles.cover, { backgroundColor: groupColor(clip.group) }]}>
          <Pressable testID={`clip-play-${clip.id}`} accessibilityRole="button" accessibilityLabel={on ? p.pause(name) : p.play(name)} accessibilityState={{ busy: mine && state0 === 'loading' }} onPress={() => play(clip)} style={styles.play}>
            {mine && state0 === 'loading' ? <ActivityIndicator color={COVER_INK} /> : <Icon name={on ? 'pause' : 'play'} size={22} color={COVER_INK} fill={COVER_INK} />}
          </Pressable>
          <View style={styles.grow}>
            <Text style={styles.name}>{name}</Text>
            {about ? <Text testID={`clip-about-${clip.id}`} style={styles.about}>{about}</Text> : null}
          </View>
        </View>
        <ClipWave
          id={clip.id}
          name={name}
          secs={clip.secs}
          wave={clip.wave}
          onSeek={(to) => seek(clip, to)}
          heart={
            <Pressable testID={`clip-like-${clip.id}`} accessibilityRole="button" accessibilityLabel={liked ? p.unlike(name) : p.like(name)} accessibilityValue={{ text: p.likes(f.num(likes)) }} accessibilityState={{ selected: liked }} onPress={() => void clipLikes.press(clip)} style={styles.use}>
              <Icon name="heart" size={20} color={HEART} fill={liked ? HEART : 'none'} />
              <Text testID={`clip-likes-${clip.id}`} style={[styles.useText, { color: c.ink }]}>{f.num(likes)}</Text>
            </Pressable>
          }
        >
          <Pressable testID={`clip-use-${clip.id}`} accessibilityRole="button" accessibilityLabel={`${w.use}${comma(lang)}${name}`} onPress={() => setOpen(clip.id)} style={styles.use}>
            <Icon name="bell" size={18} color={c.accent} />
            <Text style={[styles.useText, { color: c.accent }]}>{w.use}</Text>
          </Pressable>
          <Pressable
            testID={`clip-keep-${clip.id}`}
            accessibilityRole="button"
            accessibilityLabel={here ? p.onPhone(name) : p.download(name)}
            accessibilityState={{ busy: coming, disabled: own || (here && where.length > 0) }}
            // One an alarm uses stays on the phone; one is brought at a time.
            disabled={own || (here && where.length > 0) || (!here && getting !== null)}
            onPress={() => (here ? setAsking(clip) : void get(clip))}
            style={styles.use}
          >
            {coming ? <ActivityIndicator size="small" color={c.accent} /> : <Icon name={here ? 'check' : 'download'} size={18} color={c.accent} />}
            <Text testID={`clip-kept-${clip.id}`} style={[styles.useText, { color: c.accent }]}>{coming ? f.percent(got) : here ? p.offline : p.bring}</Text>
          </Pressable>
        </ClipWave>
        {failed === clip.id || (mine && state0 === 'failed') ? <Text testID={`clip-failed-${clip.id}`} accessibilityRole="alert" style={[styles.line, { color: c.ink }]}>{failed === clip.id ? w.failed : p.failed}</Text> : null}
        {where.length ? <Text testID={`clip-uses-${clip.id}`} style={[styles.line, styles.uses, { color: c.accent }]}>{w.inUse(where.join(comma(lang)))}</Text> : null}
      </View>
    );
  };
  const tab = (id: string | null, name: string) => {
    const on = group === id;
    return (
      <Pressable key={id ?? 'all'} testID={`clip-tab-${id ?? 'all'}`} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setChosen(id)} style={[styles.tab, { backgroundColor: on ? c.accent : c.card, borderColor: on ? c.accent : c.line }]}>
        <Text style={[styles.tabText, { color: on ? c.onAccent : c.ink }]}>{name}</Text>
      </Pressable>
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.top}>
        <View style={[styles.search, { backgroundColor: c.card, borderColor: c.line }]}>
          <Icon name="search" size={20} color={c.muted} />
          <TextInput testID="clips-search" value={query} onChangeText={setQuery} placeholder={p.search} placeholderTextColor={c.muted} accessibilityLabel={p.search} returnKeyType="search" style={[styles.input, { color: c.ink }]} />
          {query ? (
            <Pressable testID="clips-search-clear" accessibilityRole="button" accessibilityLabel={t.common.close} onPress={() => setQuery('')} hitSlop={10}>
              <Icon name="close" size={18} color={c.muted} />
            </Pressable>
          ) : null}
        </View>
        <Pressable testID="clips-refresh" accessibilityRole="button" accessibilityLabel={w.refresh} accessibilityState={{ busy: loading }} disabled={loading} onPress={() => void refresh()} style={[styles.refresh, { backgroundColor: c.card, borderColor: c.line }]}>
          {loading ? <ActivityIndicator size="small" color={c.accent} /> : <Icon name="restart" size={20} color={c.accent} />}
        </Pressable>
      </View>
      {groups.length ? (
        <ScrollView testID="clip-tabs" horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" accessibilityRole="tablist" style={styles.strip} contentContainerStyle={styles.tabs}>
          {tab(null, p.all)}
          {groups.map((g) => tab(g.id, g.name))}
        </ScrollView>
      ) : null}
      {status ? <Text testID="clips-status" accessibilityLiveRegion="polite" style={[styles.status, { color: c.muted }]}>{status}</Text> : null}
      <FlatList
        ref={rows}
        testID="clips-screen"
        onScrollToIndexFailed={near}
        onScrollBeginDrag={() => {
          sought.current = null;
        }}
        data={shown}
        keyExtractor={(x) => x.id}
        renderItem={({ item }) => row(item)}
        // Everything a row shows besides its clip.
        extraData={[hearts, state0, current, getting, got, failed, settings, c, lang]}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={6}
        windowSize={7}
        style={styles.root}
        contentContainerStyle={styles.list}
        ListEmptyComponent={loading || state === 'offline' ? undefined : <Text testID="clips-empty" style={[styles.status, { color: c.muted }]}>{query.trim() ? p.none : w.empty}</Text>}
        ListFooterComponent={shown.length ? <Text style={[styles.lead, { color: c.muted }]}>{w.lead}</Text> : undefined}
      />
      {alarm ? <ClipAlarmSheet clip={alarm} getting={getting === alarm.id} failed={failed === alarm.id} get={get} onClose={() => setOpen(null)} /> : null}
      <BottomSheet visible={asking !== null} onClose={() => setAsking(null)} background={c.card} rtl={isRtl(lang)} testID="clip-remove-sheet">
        <Text style={[styles.ask, { color: c.ink }]}>{p.remove}</Text>
        <View style={styles.askRow}>
          <Pressable testID="clip-remove-no" accessibilityRole="button" onPress={() => setAsking(null)} style={[styles.askBtn, { backgroundColor: c.accent }]}>
            <Text style={[styles.askText, { color: c.onAccent }]}>{w.keep}</Text>
          </Pressable>
          <Pressable
            testID="clip-remove-yes"
            accessibilityRole="button"
            onPress={() => {
              if (asking) drop(asking);
              setAsking(null);
            }}
            style={[styles.askBtn, { backgroundColor: c.bg }]}
          >
            <Text style={[styles.askText, { color: c.ink }]}>{p.removeYes}</Text>
          </Pressable>
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { flexDirection: 'row', gap: 8, marginHorizontal: 16, marginBottom: 10 },
  search: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TOUCH, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1 },
  input: { flex: 1, minWidth: 0, height: MIN_TOUCH, fontFamily: FONTS.regular, fontSize: 15, paddingVertical: 0 },
  refresh: { width: MIN_TOUCH + 2, minHeight: MIN_TOUCH, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  strip: { flexGrow: 0, flexShrink: 0, marginBottom: 8 },
  tabs: { gap: 8, paddingHorizontal: 16, paddingVertical: 2 },
  tab: { minHeight: MIN_TOUCH - 4, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 999, borderWidth: 1 },
  tabText: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 22 },
  status: { fontFamily: FONTS.regular, fontSize: 13.5, lineHeight: 22, textAlign: 'center', paddingHorizontal: 20, paddingVertical: 8 },
  list: { paddingHorizontal: 16, paddingBottom: 20, gap: 12 },
  lead: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21, paddingHorizontal: 4, paddingTop: 6 },
  card: { overflow: 'hidden' },
  cover: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  play: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  grow: { flex: 1, minWidth: 0 },
  name: { fontFamily: FONTS.bold, fontSize: 15.5, lineHeight: 25, color: '#FFFFFF' },
  about: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21, color: '#FFFFFFD9' },
  use: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TOUCH, paddingHorizontal: 8 },
  useText: { fontFamily: FONTS.semibold, fontSize: 13.5, lineHeight: 22 },
  line: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21, paddingHorizontal: 14, paddingBottom: 10 },
  uses: { fontFamily: FONTS.semibold },
  ask: { fontFamily: FONTS.medium, fontSize: 16, lineHeight: 27 },
  askRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingTop: 12, paddingBottom: 8 },
  askBtn: { flexGrow: 1, minHeight: MIN_TOUCH, paddingHorizontal: 16, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  askText: { fontFamily: FONTS.bold, fontSize: 14 },
});
