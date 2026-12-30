/**
 * «وصول سريع» on the home page, under «مستعجل؟» (Mohamed, 30 Dec, design أ «شريط أيقونات»): one wide card that asks
 * for a first favourite; then his own icons in a row that is drawn sideways, «+» last. «تعديل» puts a × on each.
 */
import { memo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Quick } from '../../domain/quick';
import { flipQuick } from '../../domain/quick';
import { QUICK_TEXT } from '../../i18n/quick';
import { useApp } from '../../state/AppState';
import { Icon } from '../components/Icon';
import { FONTS, MIN_TOUCH, softCard } from '../theme';
import { useUi } from '../useUi';
import { quickLook } from './look';
import { QuickSheet } from './QuickSheet';

export const QuickAccess = memo(function QuickAccess({ onOpen, initialOpen = false, initialEdit = false }: { onOpen: (q: Quick) => void; initialOpen?: boolean; initialEdit?: boolean }) {
  const ui = useUi();
  const { tokens: c, lang } = ui;
  const { settings, updateSettings } = useApp();
  const w = QUICK_TEXT[lang];
  const [open, setOpen] = useState(initialOpen);
  const [editing, setEditing] = useState(initialEdit);
  const mine = settings.quick.flatMap((q) => {
    const look = quickLook(q, ui, settings.library);
    return look ? [{ q, ...look }] : [];
  });
  const edit = editing && mine.length > 0;
  const add = () => {
    setEditing(false);
    setOpen(true);
  };
  const remove = (q: Quick) => updateSettings((s) => ({ ...s, quick: flipQuick(s.quick, q) }));
  return (
    <View testID="quick-access">
      <View style={styles.head}>
        <Text accessibilityRole="header" style={[styles.name, { color: c.muted }]}>{w.title}</Text>
        {mine.length ? (
          <Pressable testID="quick-edit" accessibilityRole="button" onPress={() => setEditing(!edit)} hitSlop={{ top: 10, bottom: 10, left: 12, right: 12 }}>
            <Text style={[styles.edit, { color: c.accent }]}>{edit ? w.done : w.edit}</Text>
          </Pressable>
        ) : null}
      </View>
      {mine.length ? (
        <ScrollView testID="quick-strip" horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.row}>
          {mine.map(({ q, title, icon, color }) => (
            <Pressable
              key={q.k}
              testID={`quick-${q.k}`}
              accessibilityRole="button"
              accessibilityLabel={edit ? w.remove(title) : title}
              onPress={() => (edit ? remove(q) : onOpen(q))}
              style={({ pressed }) => [softCard(c, 20), styles.tile, pressed && styles.pressed]}
            >
              <View style={[styles.icon, { backgroundColor: color }]}>
                <Icon name={icon} size={26} color="#FFFFFF" strokeWidth={2} />
              </View>
              {/* A chapter of the book and a book keep their Arabic names in every language. */}
              <Text testID={/^(hisn|book|place):/.test(q.k) ? 'quick-name-arabic' : 'quick-name'} numberOfLines={3} maxFontSizeMultiplier={1.2} style={[styles.label, { color: c.ink }]}>{title}</Text>
              {edit ? (
                <View style={[styles.cross, { borderColor: c.bg }]}>
                  <Icon name="close" size={14} color="#FFFFFF" strokeWidth={3} />
                </View>
              ) : null}
            </Pressable>
          ))}
          <Pressable testID="quick-add" accessibilityRole="button" accessibilityLabel={w.sheet} onPress={add} style={({ pressed }) => [styles.tile, styles.more, { borderColor: c.muted, backgroundColor: c.card }, pressed && styles.pressed]}>
            <View style={styles.icon}>
              <Icon name="plus" size={28} color={c.accent} strokeWidth={2.4} />
            </View>
            <Text numberOfLines={2} maxFontSizeMultiplier={1.2} style={[styles.label, { color: c.accent }]}>{w.add}</Text>
          </Pressable>
        </ScrollView>
      ) : (
        <Pressable testID="quick-add" accessibilityRole="button" accessibilityLabel={`${w.empty}. ${w.emptyHint}`} onPress={add} style={({ pressed }) => [styles.empty, { borderColor: c.muted, backgroundColor: c.card }, pressed && styles.pressed]}>
          <View style={[styles.icon, { backgroundColor: c.accent }]}>
            <Icon name="plus" size={28} color={c.onAccent} strokeWidth={2.4} />
          </View>
          <View style={styles.words}>
            <Text style={[styles.emptyTitle, { color: c.ink }]}>{w.empty}</Text>
            <Text style={[styles.hint, { color: c.muted }]}>{w.emptyHint}</Text>
          </View>
        </Pressable>
      )}
      <QuickSheet visible={open} onClose={() => setOpen(false)} />
    </View>
  );
});

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingBottom: 8 },
  name: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 22 },
  edit: { fontFamily: FONTS.bold, fontSize: 14, lineHeight: 22 },
  // The row runs to the screen's edges; the page's own side room is inside it.
  strip: { marginHorizontal: -20, marginVertical: -8 },
  row: { gap: 10, paddingHorizontal: 20, paddingVertical: 8 },
  tile: { width: 96, minHeight: 108, alignItems: 'center', gap: 7, paddingHorizontal: 6, paddingTop: 12, paddingBottom: 9 },
  more: { borderRadius: 20, borderWidth: 1.5, borderStyle: 'dashed' },
  pressed: { opacity: 0.8 },
  icon: { width: 50, height: 50, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  label: { alignSelf: 'stretch', fontFamily: FONTS.semibold, fontSize: 12.5, lineHeight: 19, textAlign: 'center' },
  cross: { position: 'absolute', top: -6, end: -6, width: 26, height: 26, borderRadius: 13, borderWidth: 2, backgroundColor: '#C62828', alignItems: 'center', justifyContent: 'center' },
  empty: { minHeight: Math.max(MIN_TOUCH, 88), flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 22, borderWidth: 1.5, borderStyle: 'dashed', padding: 14 },
  words: { flex: 1, minWidth: 0, gap: 2 },
  emptyTitle: { fontFamily: FONTS.bold, fontSize: 15.5, lineHeight: 25 },
  hint: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21 },
});
