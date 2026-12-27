/** From an ayah to an ayah: two boxes, each opening the suras then the ayah's number. */
import { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { SURAS } from '../../data/quranMeta';
import { ayahCount, ayahsIn, fold, pageCount, validRange, type Ayah } from '../../domain/academy';
import { toWesternDigits } from '../../domain/arabic';
import { inLangDigits } from '../../i18n/format';
import { academyText as A } from '../../i18n/academy';
import { BottomSheet } from '../components/BottomSheet';
import { softCard } from '../theme';
import { useUi } from '../useUi';
import { Button, Field, Hint, Input, Opener, styles as k, suraOf } from './kit';
import { pageStyles as p } from './sheets';
import { useBackStep } from '../backSteps';

const NAMES = SURAS.map((s, i) => ({ n: i + 1, names: [fold(s.name), fold(s.tname)], ayas: s.ayas }));

export function RangePicker({ from, to, onChange }: { from: Ayah; to: Ayah; onChange: (from: Ayah, to: Ayah) => void }) {
  const { tokens: c, f } = useUi();
  const [open, setOpen] = useState<'from' | 'to' | null>(null);
  const box = (which: 'from' | 'to', a: Ayah) => (
    <Pressable testID={`range-${which}`} accessibilityRole="button" accessibilityLabel={`${A.wird[which]}${A.comma}${suraOf(a[0])}${A.comma}${A.wird.ayah(f.num(a[1]))}`} onPress={() => setOpen(which)} style={({ pressed }) => [softCard(c, 16), p.third, { padding: 12 }, pressed && k.pressed]}>
      <Text style={[k.rowSub, { color: c.muted }]}>{A.wird[which]}</Text>
      <Text style={[k.rowTitle, { color: c.ink }]}>{suraOf(a[0])}</Text>
      <Text style={[k.rowSub, { color: c.muted }]}>{A.wird.ayah(f.num(a[1]))}</Text>
    </Pressable>
  );
  const good = validRange(from, to);
  const n = good ? ayahCount(from, to) : 0;
  const pages = good ? pageCount(from, to) : 0;
  return (
    <View style={k.gap}>
      <View style={p.three}>
        {box('from', from)}
        {box('to', to)}
      </View>
      {good ? <Hint testID="range-size">{`${A.ayahs(n, f.num(n))}${A.comma}${A.pages(pages, f.num(pages))}`}</Hint> : null}
      <AyahSheet
        key={open ?? 'none'}
        visible={open !== null}
        start={open === 'to' ? to : from}
        onClose={() => setOpen(null)}
        onPick={(a) => {
          // A beginning in another sura, or past the end, takes the end with it to the last ayah there.
          if (open === 'from') onChange(a, a[0] === from[0] && validRange(a, to) ? to : [a[0], ayahsIn(a[0])]);
          else onChange(from, a);
          setOpen(null);
        }}
        end={open === 'to'}
      />
    </View>
  );
}

/** One ayah alone: where a plan begins. */
export function AyahField({ value, onPick, label, testID }: { value: Ayah; onPick: (a: Ayah) => void; label: string; testID: string }) {
  const { f } = useUi();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Opener testID={testID} label={label} hint={label} text={`${suraOf(value[0])}${A.comma}${A.wird.ayah(f.num(value[1]))}`} onPress={() => setOpen(true)} />
      <AyahSheet key={String(open)} visible={open} start={value} end={false} onClose={() => setOpen(false)} onPick={(a) => (onPick(a), setOpen(false))} />
    </>
  );
}

function AyahSheet({ visible, start, onClose, onPick, end }: { visible: boolean; start: Ayah; onClose: () => void; onPick: (a: Ayah) => void; end: boolean }) {
  const { tokens: c, rtl, f } = useUi();
  const [query, setQuery] = useState('');
  const [sura, setSura] = useState<number | null>(null);
  useBackStep(sura !== null, () => setSura(null));
  const [aya, setAya] = useState('');
  const list = useMemo(() => {
    const q = fold(query);
    return q ? NAMES.filter((s) => s.names.some((x) => x.includes(q)) || String(s.n) === q) : NAMES;
  }, [query]);
  const max = sura ? ayahsIn(sura) : 0;
  const n = Number(toWesternDigits(aya));
  const bad = aya !== '' && (n < 1 || n > max);
  return (
    <BottomSheet visible={visible} onClose={onClose} background={c.bg} rtl={rtl} maxHeight="85%" testID="ayah-sheet">
      {sura === null ? (
        <>
          <Text style={[k.sheetTitle, { color: c.ink }]}>{A.wird.sura}</Text>
          <Input testID="sura-search" value={query} onChangeText={setQuery} placeholder={A.wird.searchSura} accessibilityLabel={A.wird.searchSura} />
          <FlatList
            data={list}
            keyExtractor={(s) => String(s.n)}
            keyboardShouldPersistTaps="handled"
            style={p.listBox}
            initialNumToRender={14}
            getItemLayout={(_, i) => ({ length: 50, offset: 50 * i, index: i })}
            initialScrollIndex={query ? 0 : Math.max(0, Math.min(start[0] - 3, 100))}
            renderItem={({ item }) => (
              <Pressable testID={`sura-${item.n}`} accessibilityRole="button" accessibilityState={{ selected: item.n === start[0] }} onPress={() => { setSura(item.n); setAya(String(item.n === start[0] ? start[1] : end ? item.ayas : 1)); }} style={({ pressed }) => [p.option, { height: 50, borderBottomColor: c.line }, item.n === start[0] && { backgroundColor: c.accentSoft }, pressed && k.pressed]}>
                <Text style={[k.rowTitle, k.words, { color: c.ink, alignSelf: 'center' }]}>{`${f.num(item.n)}. ${suraOf(item.n)}`}</Text>
                <Text style={[k.rowSub, { color: c.muted, alignSelf: 'center' }]}>{A.ayahs(item.ayas, f.num(item.ayas))}</Text>
              </Pressable>
            )}
          />
        </>
      ) : (
        <>
          <Text style={[k.sheetTitle, { color: c.ink }]}>{suraOf(sura)}</Text>
          <Field label={A.wird.ayahOf(suraOf(sura), f.num(max))} wrong={bad && A.wird.badAyah(f.num(max))}>
            <Input testID="ayah-number" value={inLangDigits(aya, f.num)} onChangeText={(v) => setAya(inLangDigits(v, String))} keyboardType="number-pad" maxLength={3} accessibilityLabel={A.wird.ayahOf(suraOf(sura), f.num(max))} bad={bad} selectTextOnFocus />
          </Field>
          <Button testID="ayah-done" text={A.done} disabled={aya === '' || bad} onPress={() => onPick([sura, n])} />
          <Button testID="ayah-back" kind="soft" text={A.wird.sura} onPress={() => setSura(null)} />
        </>
      )}
    </BottomSheet>
  );
}
