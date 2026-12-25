/** A phone number, its country's code first: the number is written from the left in every language. */
import { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { countryIn } from '../../data/countryNames';
import { ARAB_COUNTRIES, OTHER_COUNTRIES, type Country } from '../../data/countries';
import { COUNTRIES, flagOf, fold, searchCountries } from '../../domain/academy';
import { academyText as A } from '../../i18n/academy';
import { BottomSheet } from '../components/BottomSheet';
import { Icon } from '../components/Icon';
import { useUi } from '../useUi';
import { Heading, Hint, Input, styles as k } from './kit';
import { entryStyles as s } from './sheets';

export const countryOf = (iso: string): Country => COUNTRIES.find((x) => x[0] === iso) ?? COUNTRIES[0];

/** `codes`: with the dialling codes, for a phone; without them it is only a country. */
export function CountrySheet({ visible, onClose, onPick, current, codes = true }: { visible: boolean; onClose: () => void; onPick: (c: Country) => void; current: string; codes?: boolean }) {
  const { tokens: c, rtl, f, lang } = useUi();
  const [query, setQuery] = useState('');
  const items = useMemo((): (Country | string)[] => {
    if (query.trim()) return [...searchCountries(query, (x) => countryIn(x, lang))];
    // By name: the list is in the Arabic order.
    const rest = lang === 'ar' ? OTHER_COUNTRIES : [...OTHER_COUNTRIES].sort((a, b) => fold(countryIn(a, lang)).localeCompare(fold(countryIn(b, lang))));
    return [A.phone.arab, ...ARAB_COUNTRIES, A.phone.rest, ...rest];
  }, [query, lang]);
  return (
    <BottomSheet visible={visible} onClose={onClose} background={c.bg} rtl={rtl} maxHeight="85%" testID="country-sheet">
      <Text style={[k.sheetTitle, { color: c.ink }]}>{A.phone.countries}</Text>
      <Input testID="country-search" value={query} onChangeText={setQuery} placeholder={A.phone.search} accessibilityLabel={A.phone.search} />
      <FlatList
        data={items}
        keyExtractor={(x) => (typeof x === 'string' ? x : x[0])}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={14}
        style={s.countries}
        ListEmptyComponent={<Hint center testID="country-none">{A.phone.none}</Hint>}
        renderItem={({ item }) =>
          typeof item === 'string' ? (
            <Heading>{item}</Heading>
          ) : (
            <Pressable
              testID={`country-${item[0]}`}
              accessibilityRole="button"
              accessibilityState={{ selected: item[0] === current }}
              accessibilityLabel={codes ? `${countryIn(item, lang)}${A.comma}${f.num(item[1])}` : countryIn(item, lang)}
              onPress={() => {
                onPick(item);
                setQuery('');
                onClose();
              }}
              style={({ pressed }) => [s.country, { borderBottomColor: c.line }, item[0] === current && { backgroundColor: c.accentSoft }, pressed && k.pressed]}
            >
              <Text style={s.flag}>{flagOf(item[0])}</Text>
              <Text style={[s.countryName, { color: c.ink }]}>{countryIn(item, lang)}</Text>
              {codes ? <Text testID="phone-code-latin" style={[s.code, { color: c.muted }]}>{`+${item[1]}`}</Text> : null}
            </Pressable>
          )
        }
      />
    </BottomSheet>
  );
}

export function PhoneField({ country, phone, onCountry, onPhone, bad = false, onSubmit, label, testID = 'phone' }: { country: string; phone: string; onCountry: (iso: string) => void; onPhone: (v: string) => void; bad?: boolean; onSubmit?: () => void; label: string; testID?: string }) {
  const { tokens: c, lang } = useUi();
  const [open, setOpen] = useState(false);
  const at = countryOf(country);
  return (
    <>
      <View style={s.phoneRow}>
        <Pressable testID={`${testID}-country`} accessibilityRole="button" accessibilityLabel={A.phone.code(countryIn(at, lang), at[1])} onPress={() => setOpen(true)} style={[k.input, s.codeBox, { backgroundColor: c.card, borderColor: c.line }]}>
          <Text maxFontSizeMultiplier={1.15} style={s.flag}>{flagOf(at[0])}</Text>
          <Text testID="phone-code-latin" maxFontSizeMultiplier={1.15} style={[s.codeText, { color: c.ink }]}>{`+${at[1]}`}</Text>
          <Icon name="down" size={16} color={c.muted} />
        </Pressable>
        <Input testID={`${testID}-number`} value={phone} onChangeText={onPhone} keyboardType="phone-pad" autoComplete="tel" maxLength={20} maxFontSizeMultiplier={1.15} accessibilityLabel={label} bad={bad} style={s.number} onSubmitEditing={onSubmit} />
      </View>
      <CountrySheet visible={open} onClose={() => setOpen(false)} current={country} onPick={(x) => onCountry(x[0])} />
    </>
  );
}
