/**
 * «المكتبة الصوتية» (Mohamed, 28 Dec to 2 Jan; board «clips», design ب), in the bar at the foot: the sounds he
 * offers, from the panel of sabil-elmomneen.org, under the parts he names there. A clip is heard at once without bringing
 * it whole, a touch on its wave
 * goes to any moment of it, the next follows it, and it plays on with the phone locked (services/clipPlayer). The bell puts it on an
 * alarm (ClipAlarmSheet). What was heard of it stays on the phone and it goes on from there; «تحميل» brings the whole
 * of it, and then it says «متاح بلا إنترنت».
 *
 * A side menu has its libraries, each with its tags (Mohamed, 2 Jan 2027: «انت بتزود عليه مش بتغيره»), and the tags of the open
 * one stay above the cards. Every audio of دار الإسلام stands with his clips in the same cards (domain/audioLib); one of many
 * parts opens to them. What is heard stays at the foot of the page (ClipBar). Under a card he puts marks at any moment of it, and goes on from them.
 */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { alertSound } from '../../data/alertSounds';
import { CLIPS_HOME, itemClip, partClips, soundLink, theirId, type ClipsAt, type LibId, type LibItem } from '../../domain/audioLib';
import { APP_URL } from '../../domain/academyManage';
import { clipWords, groupColor, shownClips, usesOf, type Clip } from '../../domain/clips';
import { isRtl } from '../../domain/types';
import { AUDIO_LIB_TEXT } from '../../i18n/audioLib';
import { CLIP_PLAYER_TEXT } from '../../i18n/clipPlayer';
import { comma, minSec } from '../../i18n/format';
import { clipMarks } from '../../services/clipMarks';
import { clipNews } from '../../services/clipNews';
import { clipPlaces } from '../../services/clipPlaces';
import { clipPlayer, playClips, seekClip, toggleClip } from '../../services/clipPlayer';
import { clipLikes } from '../../services/clipLikes';
import { clipUrl } from '../../services/clips';
import { useApp } from '../../state/AppState';
import { AudioDrawer } from '../clips/AudioDrawer';
import { ClipAlarmSheet, useAlarmWords } from '../clips/ClipAlarmSheet';
import { ClipBar } from '../clips/ClipBar';
import { ClipWave } from '../clips/ClipWave';
import { useAudioLib } from '../clips/useAudioLib';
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

/** What follows a clip he starts: enough for a night, and light on the player. */
const QUEUE = 200;

/** A card: a sound, or an item of many parts that opens to them (`item`). `heart`: what its heart is put on, when it has one. */
interface Row {
  readonly clip: Clip;
  readonly color: string;
  readonly heart?: Clip;
  readonly item?: LibItem;
}

interface Props {
  /** He came from the phone's own player; each time has its number. */
  show?: number;
  at?: ClipsAt;
  /** The side menu, opened from the top of the page. */
  menu?: boolean;
  onMenuClose?: () => void;
  /** Another library or tag, in the place of this one; and an item, which the phone's back button closes. */
  onTag?: (at: ClipsAt) => void;
  onItem?: (at: ClipsAt) => void;
  /** To what is heard, where he played it from. */
  onShow?: (at?: ClipsAt) => void;
}

const nothing = () => undefined;

export function ClipsScreen({ show, at = CLIPS_HOME, menu = false, onMenuClose = nothing, onTag = nothing, onItem = nothing, onShow = nothing }: Props) {
  const { settings } = useApp();
  const { t, f, lang, tokens: c } = useUi();
  const [w, p, a] = [t.clips, CLIP_PLAYER_TEXT[lang], AUDIO_LIB_TEXT[lang]];
  const { clips, groups, hearts: theirHearts, state, refresh, get, drop, getting, got, failed } = useClips(true);
  const lib = useAudioLib(lang, at);
  const marks = useSyncExternalStore(clipMarks.subscribe, clipMarks.get);
  const alarms = useAlarmWords();
  const hearts = useSyncExternalStore(clipLikes.subscribe, clipLikes.get);
  const [state0, current] = useSyncExternalStore(clipPlayer.subscribe, heard).split(' ');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [asking, setAsking] = useState<Clip | null>(null);
  useEffect(() => {
    void clipPlaces.load();
    void clipLikes.load();
    void clipMarks.load();
  }, []);
  useEffect(() => setQuery(''), [at.lib, at.tag, at.item]);

  // Before him now: no longer counted on «المزيد».
  useEffect(() => void clipNews.saw(clips), [clips]);

  const all = lib.libs;
  /** The tags of a library: the parts he made for it, then the subjects of دار الإسلام in it. */
  const tagsOf = useCallback(
    (id: LibId) => [
      ...groups.filter((g) => g.lib === id).map((g) => ({ id: g.id, name: g.name, n: clips.filter((x) => x.group === g.id).length, color: groupColor(g.id) })),
      ...(all.find((l) => l.id === id)?.tags ?? []).map((x) => ({ id: x.id, name: x.t ?? a.recited[x.id] ?? '', n: x.n, color: groupColor(x.id) })),
    ],
    [groups, clips, all, a],
  );
  const open0 = at.lib === 'marks' ? null : at.lib;
  const tags = useMemo(() => (open0 ? tagsOf(open0) : []), [open0, tagsOf]);
  // A part that was taken away meanwhile leaves «الكل».
  const group = tags.some((x) => x.id === at.tag) ? (at.tag ?? null) : null;
  const head = at.item ? lib.items.find((x) => x.id === at.item) : undefined;
  const shown = useMemo((): Row[] => {
    const has = (clip: Clip) => shownClips([clip], null, query, lang).length > 0;
    if (!open0) return [...new Map(marks.map((m) => [m.clip.id, m])).values()].reverse().filter((m) => has(m.clip)).map(({ clip, color }) => ({ clip, color }));
    if (at.item) {
      const color = groupColor(head?.g[0] ?? open0);
      return partClips(at.item, head?.t ?? '', lib.parts?.p ?? []).filter(has).map((clip) => ({ clip, color }));
    }
    // One in no part of his stands with the Quran's.
    const libOf = (clip: Clip) => groups.find((g) => g.id === clip.group)?.lib ?? 'q';
    const his = shownClips(clips.filter((x) => libOf(x) === open0), group, query, lang).map((clip): Row => ({ clip, color: groupColor(clip.group), heart: clip }));
    const theirs = lib.items.flatMap((x): Row[] => {
      if (group && !x.g.includes(group)) return [];
      const clip = itemClip(x);
      return has(clip) ? [{ clip, color: groupColor(x.g[0] ?? open0), heart: clip, ...(x.n ? { item: x } : {}) }] : [];
    });
    return [...his, ...theirs];
  }, [open0, at.item, marks, head, lib.parts, lib.items, clips, groups, group, query, lang]);
  // What is heard as he comes in is before him (Mohamed, 2 Jan 2027), until the list has come or he moves it himself. The rows
  // are of different heights, so a place not drawn yet is come near to first.
  const rows = useRef<FlatList<Row>>(null);
  const sought = useRef<string | null>(null);
  useEffect(() => {
    const part = at.item ? `${theirId(at.item)}x` : '';
    const now = clipPlayer.state().track?.id ?? null;
    // An item of many parts opens at the one he had come to.
    sought.current = part && !now?.startsWith(part) ? (clipPlaces.last(part) ?? null) : now;
    if (show) setQuery('');
  }, [show, at.item]);
  const settled = (state === 'fresh' || state === 'offline') && !lib.loading;
  useEffect(() => {
    const index = sought.current ? shown.findIndex((x) => x.clip.id === sought.current) : -1;
    if (index > 0) rows.current?.scrollToIndex({ index, animated: false });
    // The first has the words of its item above it.
    else if (index === 0) rows.current?.scrollToOffset({ offset: 0, animated: false });
    if (settled) sought.current = null;
  }, [show, shown, settled]);
  const near = useCallback(({ index, averageItemLength }: { index: number; averageItemLength: number }) => {
    rows.current?.scrollToOffset({ offset: index * averageItemLength, animated: false });
    setTimeout(() => rows.current?.scrollToIndex({ index, animated: false }), 120);
  }, []);
  const kept = (clip: Clip) => settings.clips.find((k) => k.id === clip.id);
  /** From this place of it, or where he stopped, and the others of the page after it. */
  const start = (clip: Clip, from0?: number) => {
    const from = shown.slice(shown.findIndex((x) => x.clip.id === clip.id)).filter((x) => !x.item).slice(0, QUEUE);
    void playClips(
      t.appName,
      from.map(({ clip: x }) => {
        const { name, about } = clipWords(x, lang);
        return { id: x.id, source: alertSound(x.id)?.raw ?? kept(x)?.uri ?? clipUrl(x), title: name, artist: about || w.title, secs: x.secs, place: at };
      }),
      from0,
    );
  };
  const play = (clip: Clip) => (current === clip.id && state0 !== 'failed' ? toggleClip() : start(clip));
  const seek = (clip: Clip, to: number) => from(clip, to * (current === clip.id ? clipPlayer.state().length : clip.secs));
  /** From a moment of it, in seconds. */
  const from = (clip: Clip, secs: number) => (current === clip.id && state0 !== 'failed' ? seekClip(secs) : start(clip, secs));
  const loading = state === 'loading' || lib.loading;
  const status = loading && !shown.length ? w.loading : state === 'offline' ? w.offline : lib.failed ? a.offline : '';
  const alarm = shown.find((x) => x.clip.id === open)?.clip;

  const row = ({ clip, color, heart, item }: Row) => {
    const words = clipWords(clip, lang);
    // Inside an item its own name is above its parts already.
    const [name, about] = [words.name, at.item ? '' : words.about];
    const uses = usesOf(clip.id, settings);
    const where = [...uses.prayers.map((x) => `${w.before(t.prayers[x])} ${alarms.prayer(x).clock}`), ...uses.azkar.map((k) => `${t.azkarTitle[k]} ${alarms.azkar(k).clock}`)];
    const mine = current === clip.id;
    const on = mine && (state0 === 'playing' || state0 === 'loading');
    const coming = getting === clip.id;
    // The app's own clip is on every phone.
    const own = alertSound(clip.id) !== null;
    const here = own || kept(clip) !== undefined;
    const loves = heart ? { ...heart, likes: theirHearts[heart.id] ?? heart.likes } : null;
    const liked = !!loves && hearts.mine.includes(loves.id);
    const likes = loves ? (hearts.counts[loves.id] ?? loves.likes ?? 0) : 0;
    const love = loves ? (
      <Pressable testID={`clip-like-${clip.id}`} accessibilityRole="button" accessibilityLabel={liked ? p.unlike(name) : p.like(name)} accessibilityValue={{ text: p.likes(f.num(likes)) }} accessibilityState={{ selected: liked }} onPress={() => void clipLikes.press(loves)} style={styles.use}>
        <Icon name="heart" size={20} color={HEART} fill={liked ? HEART : 'none'} />
        <Text testID={`clip-likes-${clip.id}`} style={[styles.useText, { color: c.ink }]}>{f.num(likes)}</Text>
      </Pressable>
    ) : null;
    // To others, with its page at سبيل المؤمنين and the app's (Mohamed, 2 Jan 2027).
    const send = (
      <Pressable testID={`clip-share-${clip.id}`} accessibilityRole="button" accessibilityLabel={a.share(name)} onPress={() => void Share.share({ message: a.sent([name, words.about].filter(Boolean).join('\n'), soundLink(clip.id, at, lang, item?.id), APP_URL) }).catch(() => undefined)} style={styles.unmark}>
        <Icon name="share" size={19} color={c.accent} />
      </Pressable>
    );
    if (item) {
      return (
        <View testID={`clip-${clip.id}`} style={[softCard(c, 20), styles.card]}>
          <Pressable testID={`clip-open-${clip.id}`} accessibilityRole="button" accessibilityLabel={a.open(name)} onPress={() => onItem({ ...at, item: item.id })} style={[styles.cover, { backgroundColor: color }]}>
            <View style={styles.play}>
              <Icon name="contents" size={22} color={COVER_INK} />
            </View>
            <View style={styles.grow}>
              <Text style={styles.name}>{name}</Text>
              {about ? <Text style={styles.about}>{about}</Text> : null}
            </View>
          </Pressable>
          <View style={styles.foot}>
            <Text style={[styles.line, styles.parts, { color: c.muted }]}>{a.parts(f.num(item.n ?? 0))}</Text>
            <View style={styles.use}>
              {love}
              {send}
            </View>
          </View>
        </View>
      );
    }
    const placed = marks.filter((m) => m.clip.id === clip.id).sort((x, y) => x.at - y.at);
    const time = (secs: number) => minSec(secs, f.num);
    const canMark = mine || clipPlaces.of(clip.id) > 0;
    return (
      <View testID={`clip-${clip.id}`} style={[softCard(c, 20), styles.card]}>
        <View style={[styles.cover, { backgroundColor: color }]}>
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
          heart={<>{love}{send}</>}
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
        {canMark || placed.length ? (
          <View style={styles.marks}>
            {canMark ? (
              <Pressable
                testID={`clip-mark-${clip.id}`}
                accessibilityRole="button"
                onPress={() => {
                  const s = clipPlayer.state();
                  void clipMarks.add({ at: Math.floor(s.track?.id === clip.id ? s.at : clipPlaces.of(clip.id)), clip: { ...clip, secs: s.track?.id === clip.id && s.length ? Math.round(s.length) : clip.secs }, color });
                }}
                style={[styles.mark, { backgroundColor: c.accentSoft }]}
              >
                <Icon name="bookmark" size={17} color={c.accent} />
                <Text style={[styles.useText, { color: c.accent }]}>{a.mark}</Text>
              </Pressable>
            ) : null}
            {placed.map((m) => (
              <View key={m.at} style={[styles.placed, { borderColor: c.line }]}>
                <Pressable testID={`clip-from-${clip.id}-${m.at}`} accessibilityRole="button" accessibilityLabel={a.from(time(m.at))} onPress={() => from(clip, m.at)} style={styles.use}>
                  <Text style={[styles.useText, { color: c.ink }]}>{time(m.at)}</Text>
                </Pressable>
                <Pressable testID={`clip-unmark-${clip.id}-${m.at}`} accessibilityRole="button" accessibilityLabel={a.unmark(time(m.at))} onPress={() => void clipMarks.drop(m)} style={styles.unmark}>
                  <Icon name="close" size={15} color={c.muted} />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}
        {failed === clip.id || (mine && state0 === 'failed') ? <Text testID={`clip-failed-${clip.id}`} accessibilityRole="alert" style={[styles.line, { color: c.ink }]}>{failed === clip.id ? w.failed : p.failed}</Text> : null}
        {where.length ? <Text testID={`clip-uses-${clip.id}`} style={[styles.line, styles.uses, { color: c.accent }]}>{w.inUse(where.join(comma(lang)))}</Text> : null}
      </View>
    );
  };
  // The chosen tag is brought into the strip, when it was chosen from the side menu.
  const strip = useRef<ScrollViewInstance>(null);
  const boxes = useRef<Record<string, { readonly x: number; readonly w: number }>>({});
  const [stripW, setStripW] = useState(0);
  const bringTag = useCallback(
    (id: string | null) => {
      const box = boxes.current[id ?? ''];
      if (box && stripW) strip.current?.scrollTo({ x: Math.max(0, box.x - (stripW - box.w) / 2), animated: false });
    },
    [stripW],
  );
  useEffect(() => bringTag(group), [group, tags, bringTag]);
  const tab = (id: string | null, name: string) => {
    const on = group === id;
    return (
      <Pressable key={id ?? 'all'} testID={`clip-tab-${id ?? 'all'}`} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => open0 && onTag({ lib: open0, ...(id ? { tag: id } : {}) })} onLayout={(e) => {
        const { x, width } = e.nativeEvent.layout;
        boxes.current[id ?? ''] = { x, w: width };
        if (on) bringTag(id);
      }} style={[styles.tab, { backgroundColor: on ? c.accent : c.card, borderColor: on ? c.accent : c.line }]}>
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
        <Pressable testID="clips-refresh" accessibilityRole="button" accessibilityLabel={w.refresh} accessibilityState={{ busy: loading }} disabled={loading} onPress={() => {
            void refresh();
            lib.again();
          }} style={[styles.refresh, { backgroundColor: c.card, borderColor: c.line }]}>
          {loading ? <ActivityIndicator size="small" color={c.accent} /> : <Icon name="restart" size={20} color={c.accent} />}
        </Pressable>
      </View>
      {tags.length && !at.item ? (
        <ScrollView ref={strip} onLayout={(e) => setStripW(e.nativeEvent.layout.width)} testID="clip-tabs" horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" accessibilityRole="tablist" style={styles.strip} contentContainerStyle={styles.tabs}>
          {tab(null, p.all)}
          {tags.map((x) => tab(x.id, x.name))}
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
        keyExtractor={(x) => x.clip.id}
        renderItem={({ item }) => row(item)}
        // Everything a row shows besides its clip.
        extraData={[hearts, theirHearts, marks, state0, current, getting, got, failed, settings, c, lang]}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={6}
        windowSize={7}
        style={styles.root}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          head ? (
            <View testID="clips-item" style={styles.item}>
              <Text accessibilityRole="header" style={[styles.itemName, { color: c.ink }]}>{head.t}</Text>
              {head.a ? <Text style={[styles.itemBy, { color: c.ink }]}>{head.a}</Text> : null}
              {lib.parts?.d ? <Text style={[styles.itemBy, { color: c.muted }]}>{lib.parts.d}</Text> : null}
              <Text style={[styles.itemBy, { color: c.muted }]}>{a.source}</Text>
            </View>
          ) : undefined
        }
        ListEmptyComponent={loading || state === 'offline' || lib.failed ? undefined : <Text testID="clips-empty" style={[styles.status, { color: c.muted }]}>{query.trim() ? p.none : w.empty}</Text>}
        ListFooterComponent={shown.length && open0 === 'q' && !at.item ? <Text style={[styles.lead, { color: c.muted }]}>{w.lead}</Text> : undefined}
      />
      <ClipBar onShow={onShow} />
      <AudioDrawer visible={menu} onClose={onMenuClose} at={at} marks={marks.length} tagsOf={tagsOf} shows={(id) => id === 'q' || id === 'f' || id === 'i' || all.some((l) => l.id === id) || tagsOf(id).length > 0} onOpen={onTag} />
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
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingEnd: 6 },
  parts: { flexShrink: 1, paddingBottom: 0 },
  marks: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 12, paddingBottom: 12 },
  mark: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TOUCH, paddingHorizontal: 12, borderRadius: 999 },
  placed: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 999, paddingStart: 6 },
  unmark: { width: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  item: { gap: 3, paddingHorizontal: 4, paddingBottom: 4 },
  itemName: { fontFamily: FONTS.bold, fontSize: 18, lineHeight: 30 },
  itemBy: { fontFamily: FONTS.regular, fontSize: 13.5, lineHeight: 23 },
  ask: { fontFamily: FONTS.medium, fontSize: 16, lineHeight: 27 },
  askRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingTop: 12, paddingBottom: 8 },
  askBtn: { flexGrow: 1, minHeight: MIN_TOUCH, paddingHorizontal: 16, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  askText: { fontFamily: FONTS.bold, fontSize: 14 },
});
