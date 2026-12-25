/** What a student thinks of his academy: five stars, and nobody is told whose they are (Mohamed, 25 Dec). */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { OwnStudent } from '../../domain/academy';
import { academyText as A } from '../../i18n/academy';
import { Icon } from '../components/Icon';
import { useUi } from '../useUi';
import { Card, Field, Hint, Wrong } from './kit';
import { academy, useAcademy, useWork } from './store';

const GOLD = '#E0A526';
export function RateCard({ student }: { student: OwnStudent }) {
  const { tokens: c, f } = useUi();
  const { api } = useAcademy();
  /** Shown at once; what the server keeps follows. */
  const [picked, setPicked] = useState<number | null>(null);
  const { error, run } = useWork();
  const stars = picked ?? student.stars ?? 0;
  const t = A.manage.rate;
  return (
    <Field label={t.title}>
      <Card testID="rate-card">
        <View accessibilityRole="radiogroup" accessibilityLabel={t.title} style={l.stars}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable
              key={n}
              testID={`rate-${n}`}
              accessibilityRole="radio"
              accessibilityState={{ selected: stars === n }}
              accessibilityLabel={t.star(f.num(n))}
              onPress={() => {
                setPicked(n);
                void run(async () => {
                  await api.send('PUT', 'rating', { academy: student.academyId, stars: n });
                  await academy.refresh();
                });
              }}
              style={l.star}
            >
              <Icon name="star" size={30} color={n <= stars ? GOLD : c.muted} fill={n <= stars ? GOLD : 'none'} />
            </Pressable>
          ))}
        </View>
        <Hint center>{stars ? `${t.yours}. ${t.hint}` : t.hint}</Hint>
        {error ? <Wrong>{A.error(error)}</Wrong> : null}
      </Card>
    </Field>
  );
}

const l = StyleSheet.create({
  stars: { flexDirection: 'row', justifyContent: 'center' },
  star: { width: 52, height: 48, alignItems: 'center', justifyContent: 'center' },
});
