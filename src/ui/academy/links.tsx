/** An academy's pages: written as chips that widen into fields, and shown as icons that open them. */
import { useRef } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { LINK_KEYS, type LinkKey, type Links } from '../../domain/academyManage';
import { academyText as A } from '../../i18n/academy';
import { Icon, type IconName } from '../components/Icon';
import { softLayout } from '../motion';
import { useUi } from '../useUi';
import { FONTS } from '../theme';
import { styles as k, useRed, whole } from './kit';
import { entryStyles as s } from './sheets';

export const LINK_ICONS: Readonly<Record<LinkKey, IconName>> = { web: 'globe', fb: 'facebook', yt: 'youtube', ig: 'instagram', tg: 'telegram', wa: 'whatsapp', x: 'xSite', tt: 'tiktok' };

/** Each page he has: its icon, and nothing for those he has not (Mohamed, 25 Dec). `max` on a small card. */
export function AcademyLinks({ id, name, links, max = LINK_KEYS.length }: { id: string; name: string; links: Links; max?: number }) {
  const shown = LINK_KEYS.filter((key) => /^https:\/\//i.test(links[key] ?? '')).slice(0, max);
  if (!shown.length) return null;
  return (
    <View style={[s.links, l.wrap]}>
      {shown.map((key) => (
        <Pressable key={key} testID={`academy-link-${key}-${id}`} accessibilityRole="link" accessibilityLabel={`${A.manage.pages[key]}${A.comma}${name}`} hitSlop={4} onPress={() => void Linking.openURL(links[key]!).catch(() => undefined)} style={({ pressed }) => [s.link, pressed && k.pressed]}>
          <Icon name={LINK_ICONS[key]} size={20} color="#FFFFFF" />
        </Pressable>
      ))}
    </View>
  );
}

/** Pressed, a page's chip widens into the field of its link; pressed again, it is taken away. */
export function LinksEditor({ value, onChange, bad }: { value: Links; onChange: (v: Links) => void; bad?: LinkKey | null }) {
  const { tokens: c } = useUi();
  const red = useRed();
  const inputs = useRef<Partial<Record<LinkKey, { focus: () => void } | null>>>({});
  const toggle = (key: LinkKey, on: boolean) => {
    softLayout();
    const { [key]: _gone, ...rest } = value;
    onChange(on ? rest : { ...value, [key]: '' });
    if (!on) setTimeout(() => inputs.current[key]?.focus(), 280);
  };
  const chip = (key: LinkKey, on: boolean) => (
    <Pressable
      testID={`link-${key}`}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={A.manage.pages[key]}
      onPress={() => toggle(key, on)}
      style={({ pressed }) => [l.press, pressed && k.pressed]}
    >
      <Icon name={LINK_ICONS[key]} size={20} color={on ? (c.mode === 'dark' ? c.ink : c.accent) : c.muted} />
      {on ? null : <Text style={[k.chipText, { color: c.ink }]}>{whole(A.manage.pages[key])}</Text>}
    </Pressable>
  );
  // In the order they were pressed: a new field opens under the last, next to the chips.
  const open = Object.keys(value).filter((key): key is LinkKey => LINK_KEYS.includes(key as LinkKey) && value[key as LinkKey] !== undefined);
  const rest = LINK_KEYS.filter((key) => !open.includes(key));
  return (
    // The open fields stand in a column of their own, a whole line each. Inside the chips' wrapping row the phone gave
    // them a chip's width, though the web gave them the line (Mohamed, 26 Dec: «لاينز تحت بعضها»).
    <View style={l.box}>
      {open.map((key) => (
        <View key={key} testID={`link-${key}-line`} style={[l.chip, { backgroundColor: c.card, borderColor: bad === key ? red : c.accent }]}>
          {chip(key, true)}
          <TextInput
            ref={(x) => {
              inputs.current[key] = x;
            }}
            testID={`link-${key}-input`}
            value={value[key]}
            onChangeText={(v) => onChange({ ...value, [key]: v })}
            placeholder={A.manage.apply.linkOf(A.manage.pages[key])}
            placeholderTextColor={c.muted}
            accessibilityLabel={A.manage.apply.linkOf(A.manage.pages[key])}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            maxLength={200}
            style={[l.input, { color: c.ink }]}
          />
        </View>
      ))}
      {rest.length ? (
        <View testID="links-chips" style={l.chips}>
          {rest.map((key) => (
            <View key={key} style={[l.chip, { backgroundColor: c.card, borderColor: bad === key ? red : c.line }]}>
              {chip(key, false)}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** What is sent: only what was written. */
export const tidyLinks = (v: Links): Links => Object.fromEntries(Object.entries(v).filter(([, x]) => x?.trim()).map(([key, x]) => [key, x!.trim()]));
/** The field a refusal is about: «bad_link_yt». */
export const badLink = (error: string | null): LinkKey | null => LINK_KEYS.find((key) => error === `bad_link_${key}`) ?? null;

const l = StyleSheet.create({
  wrap: { flexWrap: 'wrap', flexShrink: 1 },
  box: { gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: 16, minHeight: 48, overflow: 'hidden' },
  press: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 48, minWidth: 48, justifyContent: 'center', paddingHorizontal: 12 },
  input: { flex: 1, minWidth: 0, minHeight: 48, paddingVertical: 8, paddingHorizontal: 12, fontFamily: FONTS.medium, fontSize: 15 },
});
