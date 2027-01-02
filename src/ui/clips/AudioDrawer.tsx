/**
 * The side menu of «المكتبة الصوتية» (Mohamed, 2 Jan 2027: «منيو جانبيه فيها… وكل واحده هيكون تحتيها منيو فيها التاجز»): each
 * library opens like a drop-down to its tags, the open one first; a tag opens the page at it. «علاماتي» is above them once he has marks.
 */
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LIBS, type ClipsAt, type LibId } from '../../domain/audioLib';
import { AUDIO_LIB_TEXT } from '../../i18n/audioLib';
import { CLIP_PLAYER_TEXT } from '../../i18n/clipPlayer';
import { lighter, SECTION_COLORS } from '../components/ColorTile';
import { Icon, type IconName } from '../components/Icon';
import { SideDrawer } from '../components/SideDrawer';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';

const MARK = '#B7791F';

export interface DrawerTag {
  readonly id: string;
  readonly name: string;
  readonly n: number;
  readonly color: string;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  at: ClipsAt;
  marks: number;
  tagsOf: (lib: LibId) => readonly DrawerTag[];
  shows: (lib: LibId) => boolean;
  onOpen: (at: ClipsAt) => void;
}

export function AudioDrawer({ visible, onClose, at, marks, tagsOf, shows, onOpen }: Props) {
  const { t, f, lang, tokens: c } = useUi();
  const w = AUDIO_LIB_TEXT[lang];
  const [open, setOpen] = useState<LibId | null>(null);
  useEffect(() => {
    if (visible) setOpen(at.lib === 'marks' ? null : at.lib);
  }, [visible, at.lib]);
  const choose = (to: ClipsAt) => {
    onClose();
    onOpen(to);
  };
  const tile = (icon: IconName, color: string) => {
    // By night the colour is a little lighter, so its drawing reads on the dark card.
    const ink = c.mode === 'dark' ? lighter(color, 0.45) : color;
    return (
      <View style={[styles.tile, { backgroundColor: `${ink}24` }]}>
        <Icon name={icon} size={23} color={ink} />
      </View>
    );
  };
  return (
    <SideDrawer
      visible={visible}
      onClose={onClose}
      testID="audio-drawer"
      tools="audio-drawer"
      title={
        <View style={styles.title}>
          <Icon name="cloudSound" size={28} color={SECTION_COLORS.clips} />
          <Text accessibilityRole="header" style={[styles.titleText, { color: c.ink }]}>{t.clips.title}</Text>
        </View>
      }
    >
      <ScrollView contentContainerStyle={styles.list}>
        {marks ? (
          <Pressable testID="audio-marks" accessibilityRole="button" accessibilityState={{ selected: at.lib === 'marks' }} onPress={() => choose({ lib: 'marks' })} style={[styles.lib, styles.box, { backgroundColor: at.lib === 'marks' ? c.accentSoft : c.card }]}>
            {tile('bookmark', MARK)}
            <Text style={[styles.libName, { color: c.ink }]}>{w.libs.marks}</Text>
            <Text style={[styles.count, { color: c.muted }]}>{f.num(marks)}</Text>
          </Pressable>
        ) : null}
        {LIBS.map((l) => {
          const tags = tagsOf(l.id);
          if (!shows(l.id)) return null;
          const on = open === l.id;
          return (
            <View key={l.id} style={[styles.box, { backgroundColor: c.card }]}>
              <Pressable testID={`audio-lib-${l.id}`} accessibilityRole="button" accessibilityState={{ expanded: on }} onPress={() => setOpen(on ? null : l.id)} style={styles.lib}>
                {tile(l.icon, l.color)}
                <Text style={[styles.libName, { color: c.ink }]}>{w.libs[l.id]}</Text>
                <Icon name={on ? 'up' : 'down'} size={18} color={c.muted} />
              </Pressable>
              {on
                ? [{ id: '', name: CLIP_PLAYER_TEXT[lang].all, n: 0, color: l.color }, ...tags].map((x) => {
                    const here = at.lib === l.id && (at.tag ?? '') === x.id;
                    return (
                      <Pressable key={x.id} testID={`audio-tag-${l.id}-${x.id || 'all'}`} accessibilityRole="button" accessibilityState={{ selected: here }} onPress={() => choose({ lib: l.id, ...(x.id ? { tag: x.id } : {}) })} style={[styles.tag, here && { backgroundColor: c.accentSoft }]}>
                        <View style={[styles.dot, { backgroundColor: x.color }]} />
                        <Text style={[styles.tagName, { color: c.ink }, here && styles.here]}>{x.name}</Text>
                        {x.n ? <Text style={[styles.count, { color: c.muted }]}>{f.num(x.n)}</Text> : null}
                      </Pressable>
                    );
                  })
                : null}
              {on ? <View style={styles.end} /> : null}
            </View>
          );
        })}
      </ScrollView>
    </SideDrawer>
  );
}

const styles = StyleSheet.create({
  title: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titleText: { flex: 1, minWidth: 0, fontFamily: FONTS.bold, fontSize: 19, lineHeight: 30 },
  list: { paddingHorizontal: 12, paddingTop: 6, paddingBottom: 12, gap: 10 },
  box: { borderRadius: 18 },
  lib: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62, paddingHorizontal: 12, paddingVertical: 8 },
  tile: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  libName: { flex: 1, minWidth: 0, fontFamily: FONTS.bold, fontSize: 16, lineHeight: 26 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: MIN_TOUCH + 2, marginHorizontal: 8, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 13 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  tagName: { flex: 1, minWidth: 0, fontFamily: FONTS.medium, fontSize: 14.5, lineHeight: 23 },
  here: { fontFamily: FONTS.bold },
  count: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21 },
  end: { height: 8 },
});
