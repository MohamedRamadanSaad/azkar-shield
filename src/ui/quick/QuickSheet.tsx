/** What can be put in «وصول سريع»: a chapter of Hisn al-Muslim, a sura, a book or a mark in one, or a section. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { HISN } from '../../data/hisn';
import { SURAS } from '../../data/quranMeta';
import { searchable } from '../../domain/hisn';
import { readable, type LibraryBook } from '../../domain/library';
import { flipQuick, OWN_CHAPTERS, QUICK_SECTIONS, SLEEP_CHAPTER, type Quick } from '../../domain/quick';
import { listSep } from '../../i18n/format';
import { QUICK_TEXT, type QuickText } from '../../i18n/quick';
import { useApp } from '../../state/AppState';
import { BottomSheet } from '../components/BottomSheet';
import { Icon } from '../components/Icon';
import { useShelves } from '../library/useLibrary';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useScreenSize } from '../useScreen';
import { useUi } from '../useUi';
import { quickLook, type QuickLook } from './look';

export type QuickKind = keyof QuickText['kinds'];
const KINDS: readonly QuickKind[] = ['azkar', 'quran', 'books', 'sections'];
type Row = QuickLook & { readonly q: Quick; readonly find: string };
/** A search among thousands of books shows the first of them. */
const MOST = 80;

/** The library's list is read only when books are looked for. */
function Books({ onBooks }: { onBooks: (b: readonly LibraryBook[]) => void }) {
  const { all, books } = useShelves(true);
  const list = all.length ? all : books;
  useEffect(() => onBooks(list), [list, onBooks]);
  return null;
}

export function QuickSheet({ visible, onClose, initialKind }: { visible: boolean; onClose: () => void; initialKind?: QuickKind }) {
  const { tokens: c, rtl } = useUi();
  const { height } = useScreenSize();
  return (
    <BottomSheet visible={visible} onClose={onClose} background={c.bg} rtl={rtl} testID="quick-sheet" gap={0}>
      <View style={{ height: Math.round(height * 0.78) }}>{visible ? <Body onClose={onClose} initialKind={initialKind} /> : null}</View>
    </BottomSheet>
  );
}

function Body({ onClose, initialKind = 'azkar' }: { onClose: () => void; initialKind?: QuickKind }) {
  const ui = useUi();
  const { tokens: c, f, lang } = ui;
  const { settings, updateSettings } = useApp();
  const w = QUICK_TEXT[lang];
  const { library, hisnFavorites } = settings;
  const [kind, setKind] = useState<QuickKind>(initialKind);
  const [query, setQuery] = useState('');
  const [books, setBooks] = useState<readonly LibraryBook[]>([]);
  const q = searchable(query);
  const row = useCallback(
    (item: Quick): Row[] => {
      const look = quickLook(item, ui, library);
      return look ? [{ q: item, ...look, find: searchable(`${look.title} ${look.sub}`) }] : [];
    },
    [lang, library], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const azkar = useMemo(() => {
    const ids = HISN.map((x) => x.id).filter((id) => id !== SLEEP_CHAPTER && !OWN_CHAPTERS.includes(id));
    const first = hisnFavorites.filter((id) => ids.includes(id));
    return [{ k: 'sleep' }, { k: 'section:morning' }, { k: 'section:evening' }, ...[...first, ...ids.filter((id) => !first.includes(id))].map((id) => ({ k: `hisn:${id}` }))].flatMap(row);
  }, [row, hisnFavorites]);
  const quran = useMemo(() => [{ k: 'last' }, ...SURAS.map((_, i) => ({ k: `sura:${i + 1}` }))].flatMap(row), [row]);
  const sections = useMemo(() => QUICK_SECTIONS.filter((s) => s !== 'morning' && s !== 'evening').flatMap((s) => row({ k: `section:${s}` })), [row]);
  const shelf = useMemo(() => {
    const byId = new Map(books.map((b) => [b.id, b]));
    // His marks first, each by its place and then its book, as an icon shows the beginning of a name; then what is on the phone or saved, then the rest of the list.
    const marks = Object.entries(library.marks).flatMap(([id, list]) => {
      const b = byId.get(Number(id));
      return b ? list.flatMap((m) => row({ k: `place:${id}:${m.id}`, t: [b.kind === 'pages' ? w.page(f.num(m.at)) : b.toc[m.at]?.t, b.title].filter(Boolean).join(listSep(lang)) })) : [];
    });
    const near = [...new Set([...(library.last ? [library.last.id] : []), ...Object.keys(library.kept).map(Number), ...library.saved])];
    const ordered = [...near.flatMap((id) => byId.get(id) ?? []), ...books.filter((b) => !near.includes(b.id))];
    return { marks, books: ordered.filter(readable) };
  }, [books, library, row, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const bookRows = useMemo(() => {
    const found = q ? shelf.books.filter((b) => searchable(`${b.title} ${b.by}`).includes(q)) : shelf.books;
    return [...shelf.marks.filter((m) => !q || m.find.includes(q)), ...found.slice(0, MOST).flatMap((b) => row({ k: `book:${b.id}`, t: b.title }).map((r) => ({ ...r, sub: b.by || r.sub })))];
  }, [shelf, q, row]);
  const rows: readonly Row[] = q ? [...[...azkar, ...quran, ...sections].filter((r) => r.find.includes(q)), ...bookRows] : { azkar, quran, sections, books: bookRows }[kind];
  const on = new Set(settings.quick.map((x) => x.k));
  return (
    <>
      {kind === 'books' || q ? <Books onBooks={setBooks} /> : null}
      <View style={styles.head}>
        <Text accessibilityRole="header" style={[styles.title, { color: c.ink }]}>{w.sheet}</Text>
        <Pressable testID="quick-done" accessibilityRole="button" onPress={onClose} style={[styles.done, { backgroundColor: c.accent }]}>
          <Text style={[styles.doneText, { color: c.onAccent }]}>{w.done}</Text>
        </Pressable>
      </View>
      <View style={[styles.search, { backgroundColor: c.card, borderColor: c.line }]}>
        <Icon name="search" size={20} color={c.muted} />
        <TextInput testID="quick-search" value={query} onChangeText={setQuery} placeholder={w.search} placeholderTextColor={c.muted} accessibilityLabel={w.search} style={[styles.input, { color: c.ink }]} />
        {query ? (
          <Pressable testID="quick-search-clear" accessibilityRole="button" accessibilityLabel={ui.t.common.close} onPress={() => setQuery('')} hitSlop={12}>
            <Icon name="close" size={18} color={c.muted} />
          </Pressable>
        ) : null}
      </View>
      {q ? null : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.kinds} contentContainerStyle={styles.kindRow}>
          {KINDS.map((k) => (
            <Pressable key={k} testID={`quick-kind-${k}`} accessibilityRole="tab" accessibilityState={{ selected: k === kind }} onPress={() => setKind(k)} style={[styles.kind, { backgroundColor: k === kind ? c.accent : c.card }]}>
              <Text style={[styles.kindText, { color: k === kind ? c.onAccent : c.ink }]}>{w.kinds[k]}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
      <FlatList
        key={q ? 'found' : kind}
        testID="quick-list"
        data={rows}
        keyExtractor={(r) => r.q.k}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={10}
        style={styles.fill}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={[styles.none, { color: c.muted }]}>{kind === 'books' && !q ? w.noBooks : w.none}</Text>}
        renderItem={({ item: r }) => {
          const has = on.has(r.q.k);
          return (
            <Pressable
              testID={`quick-row-${r.q.k}`}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: has }}
              accessibilityLabel={`${r.title}, ${r.sub}`}
              onPress={() => updateSettings((s) => ({ ...s, quick: flipQuick(s.quick, r.q) }))}
              style={({ pressed }) => [styles.row, { backgroundColor: c.card }, pressed && styles.pressed]}
            >
              <View style={[styles.icon, { backgroundColor: r.color }]}>
                <Icon name={r.icon} size={23} color="#FFFFFF" strokeWidth={2} />
              </View>
              <View style={styles.words}>
                <Text testID={/^(hisn|book|place):/.test(r.q.k) ? 'quick-arabic' : undefined} style={[styles.name, { color: c.ink }]}>{r.title}</Text>
                <Text numberOfLines={2} style={[styles.sub, { color: c.muted }]}>{r.sub}</Text>
              </View>
              <View style={[styles.mark, { backgroundColor: has ? '#047857' : c.accentSoft }]}>
                <Icon name={has ? 'check' : 'plus'} size={20} color={has ? '#FFFFFF' : c.accent} strokeWidth={2.6} />
              </View>
            </Pressable>
          );
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { flex: 1, fontFamily: FONTS.bold, fontSize: 19, lineHeight: 31 },
  done: { minHeight: MIN_TOUCH, minWidth: 64, paddingHorizontal: 16, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center' },
  doneText: { fontFamily: FONTS.bold, fontSize: 15 },
  search: { minHeight: 50, marginTop: 12, borderRadius: 16, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  input: { flex: 1, minWidth: 0, minHeight: 48, padding: 0, fontFamily: FONTS.regular, fontSize: 15 },
  kinds: { flexGrow: 0, marginTop: 12, marginHorizontal: -16 },
  kindRow: { gap: 8, paddingHorizontal: 16 },
  kind: { minHeight: MIN_TOUCH, paddingHorizontal: 16, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center' },
  kindText: { fontFamily: FONTS.bold, fontSize: 14, lineHeight: 22 },
  list: { gap: 8, paddingTop: 12, paddingBottom: 12 },
  none: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 26, textAlign: 'center', padding: 24 },
  row: { minHeight: 66, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 9 },
  pressed: { opacity: 0.8 },
  icon: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, minWidth: 0 },
  name: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 25 },
  sub: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21 },
  mark: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
