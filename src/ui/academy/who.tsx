/** Who is in, under the header's title (Mohamed, 27 Dec): his part in the academy and his name, small and in one piece. */
import { StyleSheet, Text, View } from 'react-native';
import { academyText as A } from '../../i18n/academy';
import { Icon, type IconName } from '../components/Icon';
import { FONTS } from '../theme';
import { useUi } from '../useUi';
import { whole } from './kit';
import { currentStaff, currentStudent, type AcademyState } from './store';

type Part = keyof typeof A.gone.who;
const LOOK: Readonly<Record<Part, IconName>> = { m: 'school', f: 'school', teacher: 'teacher', super: 'userShield', admin: 'userShield' };

/** Null while nobody is in a place of his: signed out, choosing an academy, or not in one yet. */
export function whoIsIn(s: AcademyState): { part: Part; name: string } | null {
  if (!s.session || !s.me || s.choosing) return null;
  if (s.session.role === 'student') {
    const x = currentStudent(s);
    return x ? { part: x.gender, name: x.name } : null;
  }
  const x = currentStaff(s);
  return x ? { part: x.role, name: x.name } : null;
}

/** His first two names, so the badge stays on one line. */
export const shortName = (name: string) => name.trim().split(/\s+/).slice(0, 2).join(' ');

export function WhoBadge({ part, name }: { part: Part; name: string }) {
  const { tokens: c } = useUi();
  const role = A.gone.who[part];
  return (
    <View testID="academy-who" accessible accessibilityLabel={`${role}${A.comma}${name}`} style={[l.badge, { backgroundColor: c.card, borderColor: c.line }]}>
      <View style={[l.role, { backgroundColor: c.accent }]}>
        <Icon name={LOOK[part]} size={13} color={c.onAccent} strokeWidth={2.2} />
        <Text maxFontSizeMultiplier={1.2} style={[l.roleText, { color: c.onAccent }]}>{whole(role)}</Text>
      </View>
      <Text maxFontSizeMultiplier={1.2} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={[l.name, { color: c.ink }]}>{whole(shortName(name))}</Text>
    </View>
  );
}

const l = StyleSheet.create({
  badge: { alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', borderRadius: 13, borderWidth: 1 },
  role: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2 },
  roleText: { fontFamily: FONTS.bold, fontSize: 12, lineHeight: 20 },
  name: { flexShrink: 1, paddingHorizontal: 9, fontFamily: FONTS.semibold, fontSize: 12.5, lineHeight: 20 },
});
