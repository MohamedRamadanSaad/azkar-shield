/**
 * «طالب العلم»: choosing what to learn (Mohamed, 16 Dec, design أ). Four cards in the app's
 * order (the Quran with its tafsir, the Forty, Riyadh as-Salihin, the encyclopedia), each opening
 * on its chapters as tiles with how much each holds; beside a card, how much was taken from it; a
 * topic with sub-topics opens a sheet to take all or some (Mohamed, 10:42). A basket at the
 * bottom counts the lessons, and each chapter taken sends a gold «+٥» flying into it. Then the
 * settings: how many a day, reminders, the question notification, the name.
 */
import { useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type HostInstance } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { NAWAWI } from '../../data/nawawi';
import type { HadithCategory } from '../../domain/hadith';
import { changeProgram, deleteProgram, learnedEverywhere, matnOf, poolOf } from '../../domain/talib';
import { NO_SOURCES, juzOfKey, mixedPool, sourcePools, suraKey, type TalibSources } from '../../domain/talibSources';
import { isRtl, type PrayerId } from '../../domain/types';
import { refOf } from '../../domain/wird';
import { SURAS } from '../../data/quranMeta';
import { useApp } from '../../state/AppState';
import { BottomSheet } from '../components/BottomSheet';
import { SECTION_COLORS } from '../components/ColorTile';
import { Icon, type IconName } from '../components/Icon';
import { Segmented } from '../components/Segmented';
import { hadithData } from '../hadithData';
import { riyadhBookName } from '../../data/riyadhI18n';
import { TALIB_RIYADH_BOOKS, juzLessonVerses, riyadhSayingsOnce } from '../talibData';
import { runThen } from '../motion';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useReducedMotion } from '../useBreath';
import { physicalLeft } from '../sides';
import { useUi } from '../useUi';
import { NAWAWI_TINT } from './NawawiScreen';
import { GenderPick } from './talib/TalibSetup';
import { useBackStep } from '../backSteps';

const PRAYERS: readonly PrayerId[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const GOLD = '#F5C842';
type SourceKey = 'quran' | 'nawawi' | 'riyadh' | 'hadith';
const SOURCE_LOOK: Record<SourceKey, { icon: IconName; color: string }> = {
  quran: { icon: 'quran', color: SECTION_COLORS.quran },
  nawawi: { icon: 'scroll', color: NAWAWI_TINT },
  riyadh: { icon: 'riyadh', color: SECTION_COLORS.riyadh },
  hadith: { icon: 'hadith', color: SECTION_COLORS.hadith },
};

interface Tile {
  readonly key: string;
  readonly title: string;
  readonly count: number;
  /** none, some (a topic with only some of its sub-topics), all */
  readonly state: 'none' | 'some' | 'all';
  readonly onPress: () => void;
  /** A title kept in Arabic in every language (Riyadh's books, as its own screen shows them). */
  readonly arabic?: boolean;
}

export function TalibChooser({ onDone, editing = false }: { onDone: () => void; editing?: boolean }) {
  const { t, f, tokens: c, lang, rtl } = useUi();
  const { settings, updateSettings } = useApp();
  const s = settings.talib;
  // The programme this page was opened for: what is chosen here is saved to it alone.
  const [id] = useState(s.id);
  const still = useReducedMotion();
  const data = hadithData(lang);
  const [step, setStep] = useState<'sources' | 'settings'>('sources');
  useBackStep(step === 'settings', () => setStep('sources'));
  const [chapters, setChapters] = useState<readonly number[]>(s.chapters);
  const [src, setSrc] = useState<TalibSources>(s.sources ?? NO_SOURCES);
  const [open, setOpen] = useState<SourceKey | null>(s.sources.quran.length || s.sources.suras?.length ? 'quran' : 'hadith');
  const [sheet, setSheet] = useState<HadithCategory | null>(null);
  // the juz whose suras are open to choose from (Mohamed, 26 Dec)
  const [juzSheet, setJuzSheet] = useState<number | null>(null);
  const [perDay, setPerDay] = useState(s.perDay);
  const [remind, setRemind] = useState<readonly PrayerId[]>(s.remind);
  const [quiz, setQuiz] = useState(s.quiz);
  const [name, setName] = useState(s.name);
  const [progTitle, setProgTitle] = useState(s.title);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [gender, setGender] = useState(s.gender);

  // ---- counts: what each chapter holds (all of it), and what is left to learn for the basket
  const hadithCount = useMemo(() => {
    const m = new Map<number, number>();
    return (id: number) => {
      if (!m.has(id)) m.set(id, poolOf(data.index, [id], new Set()).length);
      return m.get(id)!;
    };
  }, [data]);
  const juzCount = useMemo(() => Array.from({ length: 30 }, (_, i) => juzLessonVerses(i + 1).length), []);
  // Each juz's suras with how many lessons each has in it, in the mushaf's order.
  const juzSuras = useMemo(
    () =>
      Array.from({ length: 30 }, (_, i) => {
        const m = new Map<number, number>();
        for (const g of juzLessonVerses(i + 1)) m.set(refOf(g).sura, (m.get(refOf(g).sura) ?? 0) + 1);
        return [...m].map(([sura, count]) => ({ key: suraKey(i + 1, sura), sura, count }));
      }),
    [],
  );
  const nawawiCount = useMemo(() => [1, 2].map((part) => NAWAWI.filter((n, i) => (i < 20 ? 1 : 2) === part && !!data.index.byId.get(n.id) && !!matnOf(data.index.byId.get(n.id)!)).length), [data]);
  // Riyadh's book is several megabytes: counted only once its card is opened or a book is taken.
  const needRiyadh = open === 'riyadh' || src.riyadh.length > 0;
  const riyadhCount = useMemo(() => {
    if (!needRiyadh) return null;
    const keys = [...riyadhSayingsOnce().keys()];
    return TALIB_RIYADH_BOOKS.map((b) => (b.first === undefined ? 0 : keys.filter((n) => n >= b.first! && n <= b.last!).length));
  }, [needRiyadh]);
  const done = useMemo(() => learnedEverywhere(s, settings.talibPrograms), [s, settings.talibPrograms]);
  const left = useMemo(
    () =>
      mixedPool(
        sourcePools({ index: data.index, nawawi: NAWAWI.map((n) => n.id), hadith: (id) => data.index.byId.get(id), riyadh: riyadhSayingsOnce, books: TALIB_RIYADH_BOOKS, juzVerses: juzLessonVerses }, chapters, src, done),
      ).length,
    [data, chapters, src, done],
  );

  // ---- the gold pop: from the tile just taken, over the basket, then down into it.
  // Mohamed's phone (16 Dec): it was too quick and flew off the screen. On the phone (Fabric) a
  // right-to-left layout swaps `left`, so the coin started mirrored; it is now placed by the
  // physical side (sides.ts), aims at the basket's own drawing, and takes 1.6 s.
  const root = useRef<HostInstance>(null);
  const basket = useRef<HostInstance>(null);
  const basketIcon = useRef<HostInstance>(null);
  const tiles = useRef(new Map<string, HostInstance | null>());
  const [pop, setPop] = useState<{ n: number; x: number; y: number; dx: number; dy: number; key: number } | null>(null);
  const flight = useRef(new Animated.Value(0)).current;
  const bump = useRef(new Animated.Value(0)).current;
  const celebrate = (tileKey: string, n: number) => {
    if (still || !n) return;
    const node = tiles.current.get(tileKey);
    const target = basketIcon.current ?? basket.current;
    if (!node || !root.current || !target) return;
    root.current.measureInWindow((rx, ry, rw) => {
      node.measureInWindow((tx, ty, tw, th) => {
        target.measureInWindow((bx, by, bw, bh) => {
          setPop({ n, ...coinFlight([rx, ry, rw], [tx, ty, tw, th], [bx, by, bw, bh]), key: Date.now() });
          flight.setValue(0);
          runThen(Animated.timing(flight, { toValue: 1, duration: FLIGHT_MS, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }), FLIGHT_MS, () => {
            setPop(null);
            bump.setValue(0);
            Animated.sequence([
              Animated.timing(bump, { toValue: 1, duration: 180, useNativeDriver: true }),
              Animated.timing(bump, { toValue: 0, duration: 280, useNativeDriver: true }),
            ]).start();
          });
        });
      });
    });
  };

  // ---- taking and leaving chapters
  const toggleIn = <K extends 'nawawi' | 'riyadh'>(k: K, v: number, n: number, tileKey: string) =>
    setSrc((x) => {
      const on = x[k].includes(v);
      // The Quran has no coin (Islamic review, 16 Dec: nothing like a game with it): see setJuz.
      if (!on) celebrate(tileKey, n);
      return { ...x, [k]: on ? x[k].filter((y) => y !== v) : [...x[k], v] };
    });
  const suras = src.suras ?? [];
  const juzState = (j: number): Tile['state'] => (src.quran.includes(j) ? 'all' : suras.some((k) => juzOfKey(k) === j) ? 'some' : 'none');
  const juzPicked = (j: number) => (src.quran.includes(j) ? juzCount[j - 1] : juzSuras[j - 1].filter((x) => suras.includes(x.key)).reduce((a, x) => a + x.count, 0));
  const setJuz = (j: number, all: boolean) =>
    setSrc((x) => ({ ...x, quran: all ? [...x.quran.filter((y) => y !== j), j] : x.quran.filter((y) => y !== j), suras: (x.suras ?? []).filter((k) => juzOfKey(k) !== j) }));
  const toggleSura = (j: number, key: number) =>
    setSrc((x) => {
      // Leaving one of a juz taken whole: the juz becomes its other suras.
      const every = juzSuras[j - 1].map((y) => y.key);
      const picked = x.quran.includes(j) ? every : every.filter((k) => (x.suras ?? []).includes(k));
      const next = picked.includes(key) ? picked.filter((k) => k !== key) : [...picked, key];
      const whole = next.length === every.length;
      return { ...x, quran: whole ? [...x.quran.filter((y) => y !== j), j] : x.quran.filter((y) => y !== j), suras: [...(x.suras ?? []).filter((k) => juzOfKey(k) !== j), ...(whole ? [] : next)] };
    });
  const kidsOf = (id: number) => (data.index.children.get(id) ?? []).filter((k) => hadithCount(k.id) > 0);
  const topicState = (r: HadithCategory): Tile['state'] => {
    if (chapters.includes(r.id)) return 'all';
    return kidsOf(r.id).some((k) => chapters.includes(k.id)) ? 'some' : 'none';
  };
  const setTopic = (r: HadithCategory, all: boolean) => {
    const kids = kidsOf(r.id).map((k) => k.id);
    setChapters((x) => {
      const rest = x.filter((y) => y !== r.id && !kids.includes(y));
      if (all) celebrate(`hadith-${r.id}`, hadithCount(r.id));
      return all ? [...rest, r.id] : rest;
    });
  };
  const toggleKid = (r: HadithCategory, k: HadithCategory) => {
    const kids = kidsOf(r.id).map((x) => x.id);
    setChapters((x) => {
      // Taking one under a topic taken whole: the topic becomes its other sub-topics.
      const wasAll = x.includes(r.id);
      const picked = wasAll ? kids : kids.filter((y) => x.includes(y));
      const now = picked.includes(k.id) ? picked.filter((y) => y !== k.id) : [...picked, k.id];
      if (!picked.includes(k.id)) celebrate(`hadith-${r.id}`, hadithCount(k.id));
      const rest = x.filter((y) => y !== r.id && !kids.includes(y));
      return now.length === kids.length ? [...rest, r.id] : [...rest, ...now];
    });
  };
  const topicPicked = (r: HadithCategory) => (chapters.includes(r.id) ? hadithCount(r.id) : kidsOf(r.id).filter((k) => chapters.includes(k.id)).reduce((a, k) => a + hadithCount(k.id), 0));

  const title = (cat: HadithCategory) => data.tr?.categoryTitles[cat.id] || cat.title;
  const riyadhTitle = (i: number) => {
    const b = TALIB_RIYADH_BOOKS[i].book;
    return b ? riyadhBookName(b, isRtl(lang) ? lang : 'ar') : t.talib.riyadhOpening;
  };

  const sources: { key: SourceKey; name: string; sub: string; picked: number; tiles: Tile[] }[] = [
    {
      key: 'quran',
      name: t.talib.sources.quran,
      sub: t.talib.sources.quranSub,
      picked: juzCount.reduce((a, _, i) => a + juzPicked(i + 1), 0),
      tiles: Array.from({ length: 30 }, (_, i) => 30 - i).map((j) => ({ key: `quran-${j}`, title: t.talib.juz(f.num(j)), count: juzCount[j - 1], state: juzState(j), onPress: () => (juzSuras[j - 1].length > 1 ? setJuzSheet(j) : setJuz(j, juzState(j) !== 'all')) })),
    },
    {
      key: 'nawawi',
      name: t.talib.sources.nawawi,
      sub: t.talib.sources.nawawiSub,
      picked: src.nawawi.reduce((a, p) => a + nawawiCount[p - 1], 0),
      tiles: [1, 2].map((p) => ({ key: `nawawi-${p}`, title: p === 1 ? t.talib.nawawiPart(f.num(1), f.num(20)) : t.talib.nawawiPart(f.num(21), f.num(42)), count: nawawiCount[p - 1], state: src.nawawi.includes(p) ? 'all' : 'none', onPress: () => toggleIn('nawawi', p, nawawiCount[p - 1], `nawawi-${p}`) })),
    },
    {
      key: 'riyadh',
      name: t.talib.sources.riyadh,
      sub: t.talib.sources.riyadhSub,
      picked: riyadhCount ? src.riyadh.reduce((a, i) => a + (riyadhCount[i] ?? 0), 0) : 0,
      tiles: riyadhCount
        ? TALIB_RIYADH_BOOKS.map((b, i) => ({ b, i })).filter(({ i }) => (riyadhCount[i] ?? 0) > 0).map(({ i }) => ({ key: `riyadh-${i}`, title: riyadhTitle(i), arabic: !!TALIB_RIYADH_BOOKS[i].book, count: riyadhCount[i], state: src.riyadh.includes(i) ? 'all' : 'none', onPress: () => toggleIn('riyadh', i, riyadhCount[i], `riyadh-${i}`) }))
        : [],
    },
    {
      key: 'hadith',
      name: t.talib.sources.hadith,
      sub: t.talib.sources.hadithSub,
      picked: data.roots.reduce((a, r) => a + topicPicked(r), 0),
      tiles: data.roots
        .filter((r) => hadithCount(r.id) > 0)
        .map((r) => ({
          key: `hadith-${r.id}`,
          title: title(r),
          count: hadithCount(r.id),
          state: topicState(r),
          onPress: () => (kidsOf(r.id).length ? setSheet(r) : setTopic(r, topicState(r) !== 'all')),
        })),
    },
  ];

  const save = () => {
    updateSettings((x) => ({ ...x, ...changeProgram(x.talib, x.talibPrograms, id, (p) => ({ ...p, on: true, chapters, sources: src, perDay, remind, quiz, name: name.trim(), gender, title: progTitle.trim().slice(0, 40) })) }));
    onDone();
  };

  if (step === 'settings')
    return (
      <ScrollView testID="talib-setup-settings" contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        {/* The programme's name (Mohamed, 16 Dec: several programmes, each with its name). */}
        <Text accessibilityRole="header" style={[styles.h2, { color: c.ink }]}>{t.talib.programName}</Text>
        <TextInput testID="talib-program-title" value={progTitle} onChangeText={setProgTitle} maxLength={40} placeholder={t.talib.title} placeholderTextColor={c.muted} accessibilityLabel={t.talib.programName} style={[styles.input, { color: c.ink, backgroundColor: c.card, borderColor: c.line }]} />
        <Text accessibilityRole="header" style={[styles.h2, { color: c.ink }]}>{t.talib.perDay}</Text>
        <Segmented
          testID="talib-perday"
          fill
          label={t.talib.perDay}
          value={String(perDay) as '1' | '2' | '3'}
          onChange={(v) => setPerDay(Number(v))}
          options={(['1', '2', '3'] as const).map((v) => ({ value: v, label: f.num(Number(v)) }))}
          colors={{ track: c.track, active: c.accent, activeInk: c.onAccent, ink: c.ink }}
        />
        <Text accessibilityRole="header" style={[styles.h2, { color: c.ink }]}>{t.talib.remind}</Text>
        <View style={styles.chips}>
          {PRAYERS.map((p) => {
            const on = remind.includes(p);
            return (
              <Pressable key={p} testID={`talib-remind-${p}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => setRemind((x) => (on ? x.filter((y) => y !== p) : PRAYERS.filter((y) => y === p || x.includes(y))))} style={[styles.chip, { backgroundColor: on ? c.accent : c.card, borderColor: on ? c.accent : c.line }]}>
                <Text style={[styles.chipText, { color: on ? c.onAccent : c.ink }]}>{t.prayers[p]}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={[styles.hint, { color: c.muted }]}>{t.talib.remindHint}</Text>
        <Pressable testID="talib-quiz" accessibilityRole="switch" accessibilityState={{ checked: quiz }} onPress={() => setQuiz((q) => !q)} style={[styles.card, styles.row, { backgroundColor: c.card, borderColor: quiz ? c.accent : c.line }]}>
          <View style={[styles.srcIcon, { backgroundColor: SECTION_COLORS.azkar }]}>
            <Icon name="bell" size={20} color="#FFFFFF" />
          </View>
          <View style={styles.grow}>
            <Text style={[styles.label, { color: c.ink }]}>{t.talib.quiz}</Text>
            <Text style={[styles.small, { color: c.muted }]}>{t.talib.quizHint}</Text>
          </View>
          <View style={[styles.switch, { backgroundColor: quiz ? c.accent : c.chip }]}>
            <View style={[styles.knob, quiz ? styles.knobOn : null]} />
          </View>
        </Pressable>
        <Text accessibilityRole="header" style={[styles.h2, { color: c.ink }]}>{t.talib.name}</Text>
        <TextInput testID="talib-name" value={name} onChangeText={setName} maxLength={60} placeholder={t.talib.namePlaceholder} placeholderTextColor={c.muted} accessibilityLabel={t.talib.name} style={[styles.input, { color: c.ink, backgroundColor: c.card, borderColor: c.line }]} />
        <GenderPick value={gender} onChange={setGender} />
        <Pressable testID="talib-start" accessibilityRole="button" onPress={save} style={[styles.btn, { backgroundColor: c.accent }]}>
          <Text style={[styles.btnText, { color: c.onAccent }]}>{editing ? t.talib.save : t.talib.start}</Text>
        </Pressable>
        <Pressable testID="talib-back-sources" accessibilityRole="button" onPress={() => setStep('sources')} style={styles.link}>
          <Text style={[styles.linkText, { color: c.accent }]}>{t.talib.back}</Text>
        </Pressable>
        {editing && settings.talibPrograms.length ? (
          confirmDelete ? (
            <View testID="talib-delete-confirm" style={[styles.card, { backgroundColor: c.card, borderColor: '#F2B8B5' }]}>
              <Text style={[styles.label, { color: c.ink }]}>{t.talib.deleteConfirm(s.title || t.talib.title)}</Text>
              <View style={styles.row}>
                <Pressable testID="talib-delete-yes" accessibilityRole="button" onPress={() => { updateSettings((x) => ({ ...x, ...deleteProgram(x.talib, x.talibPrograms) })); onDone(); }} style={[styles.btnSmall, styles.grow, { backgroundColor: '#B3261E' }]}>
                  <Text style={[styles.btnText, { color: '#FFFFFF' }]}>{t.talib.deleteYes}</Text>
                </Pressable>
                <Pressable testID="talib-delete-no" accessibilityRole="button" onPress={() => setConfirmDelete(false)} style={[styles.btnSmall, styles.grow, { backgroundColor: c.chip }]}>
                  <Text style={[styles.btnText, { color: c.ink }]}>{t.talib.cancel}</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable testID="talib-delete" accessibilityRole="button" onPress={() => setConfirmDelete(true)} style={styles.link}>
              <Text style={[styles.linkText, { color: '#B3261E' }]}>{t.talib.deleteProgram}</Text>
            </Pressable>
          )
        ) : null}
        {editing && s.on ? (
          <Pressable testID="talib-stop" accessibilityRole="button" accessibilityHint={t.talib.stopConfirm} onPress={() => { updateSettings((x) => ({ ...x, talib: { ...x.talib, on: false } })); onDone(); }} style={styles.link}>
            <Text style={[styles.linkText, { color: c.muted }]}>{t.talib.stop}</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    );

  const bumpScale = bump.interpolate({ inputRange: [0, 1], outputRange: [1, 1.22] });
  return (
    <View ref={root} style={styles.fill} testID="talib-setup">
      <ScrollView style={styles.fill} contentContainerStyle={styles.page}>
        <Text accessibilityRole="header" style={[styles.h2, { color: c.ink }]}>{t.talib.whatToLearn}</Text>
        <Text style={[styles.hint, { color: c.muted }]}>{t.talib.chooseHint}</Text>
        {sources.map((x) => {
          const look = SOURCE_LOOK[x.key];
          const expanded = open === x.key;
          return (
            <View key={x.key} testID={`talib-source-${x.key}`} style={[styles.source, { backgroundColor: c.card, borderColor: x.picked ? look.color : c.line }]}>
              <Pressable testID={`talib-source-${x.key}-head`} accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLabel={`${x.name}، ${x.sub}${x.picked ? `، ${t.talib.picked(f.num(x.picked))}` : ''}`} onPress={() => setOpen(expanded ? null : x.key)} style={styles.row}>
                <View style={[styles.srcIcon, { backgroundColor: look.color }]}>
                  <Icon name={look.icon} size={22} color="#FFFFFF" />
                </View>
                <View style={styles.grow}>
                  <Text style={[styles.label, { color: c.ink }]}>{x.name}</Text>
                  <Text style={[styles.small, { color: c.muted }]}>{x.sub}</Text>
                </View>
                {x.picked ? (
                  <View testID={`talib-source-${x.key}-picked`} style={styles.picked}>
                    <Text maxFontSizeMultiplier={1.2} style={styles.pickedText}>{t.talib.picked(f.num(x.picked))}</Text>
                  </View>
                ) : null}
                <Icon name={expanded ? 'up' : 'down'} size={18} color={c.muted} />
              </Pressable>
              {expanded ? (
                <View style={styles.tiles}>
                  {x.tiles.map((tile) => (
                    <Pressable
                      key={tile.key}
                      ref={(n) => {
                        tiles.current.set(tile.key, n as HostInstance | null);
                      }}
                      testID={`talib-tile-${tile.key}`}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: tile.state === 'all' ? true : tile.state === 'some' ? 'mixed' : false }}
                      accessibilityLabel={`${tile.title}، ${f.num(tile.count)}`}
                      onPress={tile.onPress}
                      style={[styles.tile, { backgroundColor: tile.state !== 'none' ? c.accentSoft : c.bg, borderColor: tile.state !== 'none' ? c.accent : c.line }]}
                    >
                      <View style={[styles.check, { borderColor: tile.state !== 'none' ? c.accent : c.muted, backgroundColor: tile.state === 'all' ? c.accent : 'transparent' }]}>
                        {tile.state === 'all' ? <Icon name="check" size={13} color={c.onAccent} strokeWidth={3} /> : tile.state === 'some' ? <View style={[styles.dash, { backgroundColor: c.accent }]} /> : null}
                      </View>
                      <Text testID={tile.arabic ? 'talib-tile-title-arabic' : undefined} style={[styles.tileText, { color: tile.state !== 'none' ? c.accent : c.ink }]}>{tile.title}</Text>
                      <View style={[styles.badge, { backgroundColor: tile.state !== 'none' ? c.accent : c.chip }]}>
                        <Text maxFontSizeMultiplier={1.2} style={[styles.badgeText, { color: tile.state !== 'none' ? c.onAccent : c.muted }]}>{f.num(tile.count)}</Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          );
        })}
      </ScrollView>

      {/* the basket: what is chosen, then on to the settings */}
      <View style={styles.basketWrap}>
        <View ref={basket} testID="talib-basket" style={[styles.basket, { borderColor: '#E9C766', backgroundColor: c.mode === 'dark' ? '#2B2410' : '#FFF6D8' }]}>
          <View ref={basketIcon} collapsable={false}>
            <Animated.View style={[styles.basketIcon, { transform: [{ scale: bumpScale }] }]}>
              <BasketArt />
            </Animated.View>
          </View>
          <View style={styles.grow}>
            <Text style={[styles.small, { color: c.mode === 'dark' ? '#F3D98A' : '#6B4A00' }]}>{t.talib.basket}</Text>
            <Text testID="talib-basket-count" style={[styles.basketCount, { color: c.mode === 'dark' ? '#FFE7A3' : '#6B4A00' }]}>{t.talib.lessons(left, f.num(left))}</Text>
          </View>
          <Pressable testID="talib-next-settings" accessibilityRole="button" accessibilityState={{ disabled: !left }} disabled={!left} onPress={() => setStep('settings')} style={[styles.btnSmall, { backgroundColor: left ? c.accent : c.chip }]}>
            <Text style={[styles.btnText, { color: left ? c.onAccent : c.muted }]}>{t.talib.next}</Text>
          </Pressable>
        </View>
      </View>

      {pop ? (
        <Animated.View
          key={pop.key}
          pointerEvents="none"
          testID="talib-pop"
          style={[
            styles.coin,
            physicalLeft(rtl, pop.x),
            {
              top: pop.y,
              // pop up, glide to just above the basket, then drop into it
              opacity: flight.interpolate({ inputRange: [0, 0.88, 1], outputRange: [1, 1, 0] }),
              transform: [
                { translateX: flight.interpolate({ inputRange: [0, 0.25, 0.75, 1], outputRange: [0, 0, pop.dx, pop.dx] }) },
                { translateY: flight.interpolate({ inputRange: [0, 0.15, 0.25, 0.75, 1], outputRange: [0, -22, -22, pop.dy - 44, pop.dy] }) },
                { scale: flight.interpolate({ inputRange: [0, 0.15, 0.25, 0.75, 1], outputRange: [0.2, 1.2, 1, 0.8, 0.3] }) },
              ],
            },
          ]}
        >
          <Text style={styles.coinText}>{`+${f.num(pop.n)}`}</Text>
        </Animated.View>
      ) : null}

      {sheet ? (
        <PickSheet
          testID="talib-kids"
          title={t.talib.chooseIn(title(sheet))}
          rows={[
            { key: 'all', all: true, title: t.talib.allChapters, count: hadithCount(sheet.id), on: topicState(sheet) === 'all', onPress: () => setTopic(sheet, topicState(sheet) !== 'all') },
            ...kidsOf(sheet.id).map((k) => ({ key: String(k.id), title: title(k), count: hadithCount(k.id), on: topicState(sheet) === 'all' || chapters.includes(k.id), onPress: () => toggleKid(sheet, k) })),
          ]}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {juzSheet !== null ? (
        <PickSheet
          testID="talib-suras"
          title={t.talib.chooseIn(t.talib.juz(f.num(juzSheet)))}
          rows={[
            { key: 'all', all: true, title: t.talib.allSuras, count: juzCount[juzSheet - 1], on: juzState(juzSheet) === 'all', onPress: () => setJuz(juzSheet, juzState(juzSheet) !== 'all') },
            ...juzSuras[juzSheet - 1].map((x) => ({
              key: String(x.sura),
              title: isRtl(lang) ? SURAS[x.sura - 1].name : SURAS[x.sura - 1].tname,
              count: x.count,
              on: juzState(juzSheet) === 'all' || suras.includes(x.key),
              onPress: () => toggleSura(juzSheet, x.key),
            })),
          ]}
          onClose={() => setJuzSheet(null)}
        />
      ) : null}
    </View>
  );
}

interface PickRow {
  readonly key: string;
  readonly title: string;
  readonly count: number;
  readonly on: boolean;
  /** The first row: everything under it. */
  readonly all?: boolean;
  readonly onPress: () => void;
}

/** Choosing inside a topic (its sub-topics) or a juz (its suras): all of it, or some. */
function PickSheet({ testID, title, rows, onClose }: { testID: 'talib-kids' | 'talib-suras'; title: string; rows: readonly PickRow[]; onClose: () => void }) {
  const { t, f, tokens: c, rtl } = useUi();
  const one = testID === 'talib-kids' ? 'talib-kid' : 'talib-sura';
  return (
    <BottomSheet visible onClose={onClose} background={c.card} rtl={rtl} testID={testID}>
      <Text accessibilityRole="header" style={[styles.h2, { color: c.ink }]}>{title}</Text>
      <ScrollView style={styles.sheetList}>
        {rows.map((r) => (
          <Pressable
            key={r.key}
            testID={r.all ? `${testID}-all` : `${one}-${r.key}`}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: r.on }}
            accessibilityLabel={`${r.title}${t.common.comma}${f.num(r.count)}`}
            onPress={r.onPress}
            style={[styles.kid, { borderColor: c.line }, r.all && { backgroundColor: c.accentSoft, borderColor: c.accentSoft }]}
          >
            <View style={[styles.check, { borderColor: r.on ? c.accent : c.muted, backgroundColor: r.on ? c.accent : 'transparent' }]}>{r.on ? <Icon name="check" size={13} color={c.onAccent} strokeWidth={3} /> : null}</View>
            <Text style={[styles.label, styles.grow, { color: r.all ? c.accent : c.ink }]}>{r.title}</Text>
            <View style={[styles.badge, { backgroundColor: r.on ? c.accent : c.chip }]}>
              <Text maxFontSizeMultiplier={1.2} style={[styles.badgeText, { color: r.on ? c.onAccent : c.muted }]}>{f.num(r.count)}</Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
      <Pressable testID={`${testID}-done`} accessibilityRole="button" onPress={onClose} style={[styles.btn, { backgroundColor: c.accent }]}>
        <Text style={[styles.btnText, { color: c.onAccent }]}>{t.talib.chooseDone}</Text>
      </Pressable>
    </BottomSheet>
  );
}

/** A woven basket, drawn: the lessons go into it. */
function BasketArt() {
  return (
    <Svg width={34} height={30} viewBox="0 0 34 30">
      <Path d="M9 11c0-6 4-9 8-9s8 3 8 9" fill="none" stroke="#8A5A2B" strokeWidth={2.4} strokeLinecap="round" />
      <Path d="M2 11h30l-3.5 16a3 3 0 0 1-3 2.4H8.5a3 3 0 0 1-3-2.4z" fill="#D9A441" />
      <Path d="M7 16h20M8 21h18M12 11l1.5 18M22 11l-1.5 18M17 11v18" stroke="#A8741F" strokeWidth={1.4} />
      <Path d="M2 11h30" stroke="#8A5A2B" strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}

/**
 * Where the coin starts (the middle of the tile just taken) and how far it travels to land on the
 * middle of the basket's drawing, in the screen's own frame, kept inside its width.
 */
export function coinFlight(
  [rx, ry, rw]: readonly [number, number, number],
  [tx, ty, tw, th]: readonly [number, number, number, number],
  [bx, by, bw, bh]: readonly [number, number, number, number],
) {
  const keep = (v: number) => Math.max(4, Math.min(rw - COIN - 4, v));
  const x = keep(tx - rx + tw / 2 - COIN / 2);
  const y = Math.max(4, ty - ry + th / 2 - COIN / 2);
  return { x, y, dx: keep(bx - rx + bw / 2 - COIN / 2) - x, dy: by - ry + bh / 2 - COIN / 2 - y };
}

/** The gold «+N» coin, and how long it takes to reach the basket (slower, Mohamed 16 Dec). */
const COIN = 56;
const FLIGHT_MS = 1600;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { padding: 16, paddingBottom: 32, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1, minWidth: 0 },
  card: { borderRadius: RADIUS.card, borderWidth: 1, padding: 14, gap: 8 },
  h2: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 26 },
  hint: { fontFamily: FONTS.medium, fontSize: 12.5, lineHeight: 20 },
  label: { fontFamily: FONTS.semibold, fontSize: 14.5, lineHeight: 22 },
  small: { fontFamily: FONTS.medium, fontSize: 12, lineHeight: 18 },
  source: { borderRadius: 18, borderWidth: 1.5, padding: 10, gap: 10 },
  srcIcon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  picked: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 12, backgroundColor: '#FDF0C8', flexShrink: 0 },
  pickedText: { fontFamily: FONTS.bold, fontSize: 11.5, color: '#7A5A06' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexBasis: '47%', flexGrow: 1, minHeight: MIN_TOUCH, borderRadius: 14, borderWidth: 1.5, paddingHorizontal: 10, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  tileText: { flex: 1, minWidth: 0, fontFamily: FONTS.bold, fontSize: 13, lineHeight: 19 },
  check: { width: 20, height: 20, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dash: { width: 9, height: 2.5, borderRadius: 2 },
  badge: { minWidth: 24, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  badgeText: { fontFamily: FONTS.bold, fontSize: 11.5, lineHeight: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: MIN_TOUCH - 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 18, borderWidth: 1, justifyContent: 'center' },
  chipText: { fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 20 },
  input: { minHeight: MIN_TOUCH + 4, borderWidth: 1, borderRadius: RADIUS.control, paddingHorizontal: 12, fontFamily: FONTS.semibold, fontSize: 16 },
  btn: { minHeight: MIN_TOUCH + 4, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  btnSmall: { minHeight: MIN_TOUCH, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  btnText: { fontFamily: FONTS.bold, fontSize: 15, textAlign: 'center' },
  link: { minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontFamily: FONTS.semibold, fontSize: 14 },
  switch: { width: 44, height: 26, borderRadius: 13, padding: 3, justifyContent: 'center' },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF' },
  knobOn: { alignSelf: 'flex-end' },
  basketWrap: { paddingHorizontal: 12, paddingTop: 6, paddingBottom: 10 },
  basket: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 18, borderWidth: 1.5, padding: 8 },
  basketIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center' },
  basketCount: { fontFamily: FONTS.bold, fontSize: 17, lineHeight: 24 },
  coin: {
    position: 'absolute',
    width: COIN,
    height: COIN,
    borderRadius: COIN / 2,
    backgroundColor: GOLD,
    borderWidth: 3,
    borderColor: '#FFE07A',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#A06400',
    shadowOpacity: 0.45,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  coinText: { fontFamily: FONTS.bold, fontSize: 18, color: '#6B4300', writingDirection: 'ltr' },
  sheetList: { maxHeight: 420 },
  kid: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TOUCH + 4, paddingHorizontal: 10, borderBottomWidth: 1, borderRadius: 10 },
});
