/**
 * An amount out of the Quran or out of a book of the library (Mohamed, 29 Dec 2026; board «فروع المسابقة والورد من
 * كتاب»): choosing it, and the page where the student learns it.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { fold, validRange } from '../../domain/academy';
import { toWesternDigits } from '../../domain/arabic';
import { firstPart, heldVerses, measureOf, TUHFA_ID, validPart, versesIn, type Amount, type BookPart, type Verse } from '../../domain/bookPart';
import type { LibraryBook } from '../../domain/library';
import { inLangDigits } from '../../i18n/format';
import { academyText as A } from '../../i18n/academy';
import { readBook } from '../../services/library';
import { BottomSheet } from '../components/BottomSheet';
import { Icon } from '../components/Icon';
import { Segmented } from '../components/Segmented';
import { Cover } from '../library/Cover';
import { useLibrary } from '../library/useLibrary';
import { FONTS } from '../theme';
import { useUi } from '../useUi';
import { Asking, Button, Card, Heading, Hint, HUES, Input, NAVY, Page, amountText, Row, StarCard, styles as k, Tile, whole, Wrong } from './kit';
import { RangePicker } from './RangePicker';
import { pageStyles as p, partStyles as s } from './sheets';
import { useAcademy, useWork } from './store';
import type { AcademyNav, AcademyView } from './views';

/** Only what the server is to keep: a book, or ayahs. */
export const amountBody = (a: Amount) => (a.book ? { book: a.book } : { from: a.from, to: a.to });
/** The list may not have come: then a book already chosen is taken as it is. */
export const goodAmount = (a: Amount, books: readonly LibraryBook[]) => {
  if (!a.book) return validRange(a.from, a.to);
  const b = books.find((x) => x.id === a.book!.id);
  return validPart(a.book, b ? measureOf(b).last : 9999);
};

/** «من القرآن» or «من كتاب», then from where to where. */
export function AmountPicker({ value, onChange }: { value: Amount; onChange: (a: Amount) => void }) {
  const { tokens: c } = useUi();
  const { books, state } = useLibrary();
  /** What he had chosen of a book, while he looks at the Quran. */
  const kept = useRef<BookPart | undefined>(value.book);
  const [picking, setPicking] = useState(false);
  if (value.book) kept.current = value.book;
  const first = books.find((x) => x.id === TUHFA_ID) ?? books[0];
  const [wants, setWants] = useState(false);
  // Pressed before the list came: the first book takes its place when it does.
  useEffect(() => {
    if (wants && !value.book && first) onChange({ ...value, book: firstPart(first) });
  }, [wants, first]); // eslint-disable-line react-hooks/exhaustive-deps
  const book = value.book ?? null;
  return (
    <View style={k.gap}>
      <Segmented testID="amount-source" fill label={A.parts.source} options={[{ value: 'quran', label: A.parts.quran }, { value: 'book', label: A.parts.book }]} value={book || wants ? 'book' : 'quran'} onChange={(v) => {
        setWants(v === 'book');
        if (v === 'quran') onChange({ from: value.from, to: value.to });
        else if (kept.current ?? first) onChange({ ...value, book: kept.current ?? firstPart(first) });
      }} colors={{ track: c.cardAlt, active: c.accent, activeInk: c.onAccent, ink: c.ink }} />
      {book ? <PartCard part={book} books={books} onChange={(b) => onChange({ ...value, book: b })} onOther={() => setPicking(true)} /> : wants ? (
        state === 'offline' ? <Wrong>{A.parts.offline}</Wrong> : <Asking error={null} onRetry={() => undefined} />
      ) : <RangePicker from={value.from} to={value.to} onChange={(from, to) => onChange({ from, to })} />}
      <BookSheet visible={picking} books={books} here={book?.id} onClose={() => setPicking(false)} onPick={(b) => { onChange({ ...value, book: firstPart(b) }); setPicking(false); }} />
    </View>
  );
}

function PartCard({ part, books, onChange, onOther }: { part: BookPart; books: readonly LibraryBook[]; onChange: (b: BookPart) => void; onOther: () => void }) {
  const { f } = useUi();
  const book = books.find((x) => x.id === part.id);
  const last = book ? measureOf(book).last : 9999;
  const good = validPart(part, last);
  const verses = useVerses(part, book);
  // Its first and last verse, so he sees that they are the ones he means.
  const ends = verses && good ? [...new Set([part.from, part.to])].filter((n) => verses[n - 1]) : [];
  return (
    <Card testID="part-card">
      <View style={k.gap}>
        <View style={[p.line, s.wrap]}>
          {book ? <Cover book={book} width={54} radius={6} /> : <Tile icon="book" hue={HUES.violet} />}
          <Name title={part.name} by={book?.by} />
          <Button testID="part-other" kind="soft" text={A.parts.other} onPress={onOther} />
        </View>
        <View style={p.three}>
          <Bound key={`f${part.id}`} testID="part-from" label={A.parts.from[part.unit]} value={part.from} last={last} bad={!good} onChange={(n) => onChange({ ...part, from: n, to: Math.max(n, part.to) })} />
          <Bound key={`t${part.id}`} testID="part-to" label={A.parts.to[part.unit]} value={part.to} last={last} bad={!good} onChange={(n) => onChange({ ...part, to: n })} />
        </View>
        {good ? null : <Wrong testID="part-wrong">{A.parts.bad(f.num(last))}</Wrong>}
        {ends.length ? <Verses verses={verses!} at={ends} /> : null}
      </View>
    </Card>
  );
}

function Name({ title, by }: { title: string; by?: string }) {
  const { tokens: c } = useUi();
  return (
    <View style={[k.words, s.name]}>
      <Text testID="part-name-arabic" style={[k.rowTitle, { color: c.ink }]}>{title}</Text>
      {by ? <Text testID="part-by-arabic" style={[k.rowSub, { color: c.muted }]}>{by}</Text> : null}
    </View>
  );
}

/** A number to write, with a step more and a step less beside it. */
function Bound({ label, value, last, bad, onChange, testID }: { label: string; value: number; last: number; bad: boolean; onChange: (n: number) => void; testID: string }) {
  const { tokens: c, f } = useUi();
  /** What he is writing: it may be nothing for a moment. */
  const [text, setText] = useState<string | null>(null);
  const step = (by: number, icon: 'plus' | 'minus') => {
    const n = value + by;
    const off = n < 1 || n > last;
    return (
      <Pressable testID={`${testID}-${icon}`} accessibilityRole="button" accessibilityLabel={`${label}${A.comma}${by > 0 ? '+' : '-'}`} accessibilityState={{ disabled: off }} disabled={off} onPress={() => { setText(null); onChange(n); }} style={({ pressed }) => [s.step, off && { opacity: 0.35 }, pressed && k.pressed]}>
        <Icon name={icon} size={20} color={c.accent} />
      </Pressable>
    );
  };
  return (
    <View style={p.third}>
      <Text style={[k.rowSub, { color: c.muted, marginBottom: 4 }]}>{whole(label)}</Text>
      <View style={[s.bound, { borderColor: bad ? HUES.red : c.line, backgroundColor: c.card }]}>
        {step(1, 'plus')}
        <Input testID={testID} value={inLangDigits(text ?? String(value), f.num)} selectTextOnFocus keyboardType="number-pad" maxLength={4} accessibilityLabel={label} style={s.number}
          onChangeText={(v) => {
            const digits = toWesternDigits(v).replace(/\D/g, '');
            setText(digits);
            if (digits) onChange(Number(digits));
          }}
          onBlur={() => setText(null)} />
        {step(-1, 'minus')}
      </View>
    </View>
  );
}

const VERSE = 20;
export function Verses({ verses, at }: { verses: readonly Verse[]; at: readonly number[] }) {
  const { tokens: c, f } = useUi();
  const half = [s.half, { color: c.ink, fontFamily: FONTS.quran, fontSize: VERSE, lineHeight: Math.round(VERSE * 1.85) }];
  return (
    <View>
      {at.map((n, i) => (
        <View key={n} testID={`verse-${n}`} style={[s.verse, i > 0 && { borderTopWidth: 1, borderTopColor: c.line }]}>
          <View style={[s.verseN, { backgroundColor: c.accentSoft }]}><Text maxFontSizeMultiplier={1} style={[s.verseNText, { color: c.ink }]}>{f.num(n)}</Text></View>
          <View style={k.words}>
            <Text testID="verse-half-arabic" style={half}>{verses[n - 1][0]}</Text>
            <Text testID="verse-half-arabic" style={[half, s.second]}>{verses[n - 1][1]}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/** A poem's verses: the app's own, or out of its book once that is on the phone. */
function useVerses(part: BookPart, book: LibraryBook | undefined, here = true): readonly Verse[] | null {
  const held = useMemo(() => heldVerses(part.id), [part.id]);
  const [read, setRead] = useState<readonly Verse[] | null>(null);
  useEffect(() => {
    let live = true;
    setRead(null);
    if (!held && part.unit === 'v' && book && here) void readBook(book).then((x) => live && x && setRead(versesIn(x)));
    return () => {
      live = false;
    };
  }, [held, part.unit, book, here]);
  return held ?? read;
}

function BookSheet({ visible, books, here, onClose, onPick }: { visible: boolean; books: readonly LibraryBook[]; here?: number; onClose: () => void; onPick: (b: LibraryBook) => void }) {
  const { tokens: c, rtl, f } = useUi();
  const [query, setQuery] = useState('');
  const list = useMemo(() => {
    const q = fold(query);
    const some = q ? books.filter((b) => fold(b.title).includes(q) || fold(b.by).includes(q)) : [...books];
    // The poems and texts that are learnt by heart come first.
    const matn = (b: LibraryBook) => Number(b.lib === 'mutun' || b.also.includes('mutun'));
    return some.sort((a, b) => matn(b) - matn(a) || Number(measureOf(b).unit === 'v') - Number(measureOf(a).unit === 'v'));
  }, [books, query]);
  return (
    <BottomSheet visible={visible} onClose={onClose} background={c.bg} rtl={rtl} maxHeight="85%" testID="book-sheet">
      <Text style={[k.sheetTitle, { color: c.ink }]}>{A.parts.pick}</Text>
      <Input testID="book-search" value={query} onChangeText={setQuery} placeholder={A.parts.search} accessibilityLabel={A.parts.search} />
      <FlatList
        data={list}
        keyExtractor={(b) => String(b.id)}
        keyboardShouldPersistTaps="handled"
        style={p.listBox}
        initialNumToRender={8}
        ListEmptyComponent={<Hint center>{A.parts.none}</Hint>}
        renderItem={({ item }) => {
          const { unit, last } = measureOf(item);
          return (
            <Pressable testID={`book-${item.id}`} accessibilityRole="button" accessibilityState={{ selected: item.id === here }} accessibilityLabel={`${item.title}${A.comma}${item.by}`} onPress={() => onPick(item)} style={({ pressed }) => [p.option, s.bookRow, { borderBottomColor: c.line }, item.id === here && { backgroundColor: c.accentSoft }, pressed && k.pressed]}>
              <Cover book={item} width={44} radius={5} />
              <Name title={item.title} by={item.by} />
              <Text style={[k.rowSub, { color: c.muted, alignSelf: 'center' }]}>{A.parts.size[unit](last, f.num(last))}</Text>
            </Pressable>
          );
        }}
      />
    </BottomSheet>
  );
}

/** «ورد من كتاب» before the student: its verses to learn, or its book opened at the place. */
export function PartPage({ view, nav }: { view: Extract<AcademyView, { at: 'part' }>; nav: AcademyNav }) {
  const { f } = useUi();
  const { api } = useAcademy();
  const { part } = view;
  const { books, state, isHere, bring, coming, failed } = useLibrary();
  const { busy, error, run } = useWork();
  const book = books.find((x) => x.id === part.id);
  const here = !!book && isHere(book);
  const verses = useVerses(part, book, here);
  const poem = part.unit === 'v';
  const needs = poem ? !heldVerses(part.id) && !here : !here;
  // What he needs of it comes at once, so he can learn it with no network after.
  const asked = useRef(false);
  useEffect(() => {
    if (!book || !needs || asked.current) return;
    asked.current = true;
    void bring(book);
  }, [book, needs, bring]);
  const lost = failed === part.id || (!book && state === 'offline');
  return (
    <Page
      testID="academy-part"
      footer={
        <>
          {error ? <Wrong>{A.error(error)}</Wrong> : null}
          <Button testID="part-recite" icon="mic" text={A.parts.recite} onPress={() => nav.go({ at: 'send', kind: 'tasmee', book: part })} />
          {view.wird ? <Button testID="part-done" kind="soft" icon="check" busy={busy} text={A.home.finish} onPress={() => void run(async () => {
            await api.send('POST', `wirds/${view.wird}`);
            nav.back();
          })} /> : null}
        </>
      }
    >
      <StarCard color={NAVY}>
        <Text testID="part-title-arabic" accessibilityRole="header" style={k.onColor}>{part.name}</Text>
        <Text style={k.onColorSub}>{whole(amountText({ from: [0, 0], to: [0, 0], book: { ...part, name: '' } }, f))}</Text>
      </StarCard>
      {lost ? (
        <>
          <Wrong testID="part-lost">{book ? A.parts.failed : A.parts.offline}</Wrong>
          {book ? <Button testID="part-again" kind="soft" icon="restart" text={A.retry} onPress={() => void bring(book)} /> : null}
        </>
      ) : needs ? <Card><Row last testID="part-coming" lead={<Tile icon="download" hue={HUES.blue} />} title={A.parts.coming} sub={f.percent(Math.floor((coming[part.id] ?? 0) * 100))} /></Card> : null}
      {poem && verses ? (
        <>
          <Heading>{A.parts.verses}</Heading>
          <Card testID="part-verses"><Verses verses={verses} at={Array.from({ length: Math.min(part.to, verses.length) - part.from + 1 }, (_, i) => part.from + i)} /></Card>
        </>
      ) : null}
      {!poem && here ? <Button testID="part-open" icon="book" kind="soft" text={A.parts.open} onPress={() => nav.openBook(part.id, part.unit === 'c' ? part.from - 1 : part.from)} /> : null}
    </Page>
  );
}
