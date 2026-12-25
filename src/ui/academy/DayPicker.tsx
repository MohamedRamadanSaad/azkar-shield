/** A day chosen from its month, for the days a contest starts and is recited on. */
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { dateKey } from '../../domain/sessions';
import { monthGrid, toWeeks } from '../../domain/stats';
import { GREG_MONTHS, WEEKDAYS_SHORT } from '../../i18n/format';
import { BottomSheet } from '../components/BottomSheet';
import { Chevron } from '../components/Chevron';
import { SAT_FIRST } from '../stats/statsLook';
import { MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';
import { dayOf, Opener, styles as k } from './kit';
import { contestStyles as s } from './sheets';

export function DayPicker({ label, value, min, onPick, testID }: { label: string; value: string; min?: string; onPick: (day: string) => void; testID: string }) {
  const { t, tokens: c, rtl, f, lang } = useUi();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => dayOf(value));
  const [y, m] = [month.getFullYear(), month.getMonth()];
  const turn = (n: 1 | -1) => setMonth(new Date(y, m + n, 1));
  const arrow = (n: 1 | -1) => (
    <Pressable testID={`${testID}-${n > 0 ? 'next' : 'prev'}`} accessibilityRole="button" accessibilityLabel={n > 0 ? t.stats.nextMonth : t.stats.prevMonth} onPress={() => turn(n)} style={{ width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' }}>
      <Chevron direction={(n > 0) === rtl ? 'left' : 'right'} color={c.ink} />
    </Pressable>
  );
  return (
    <>
      <Opener testID={testID} label={label} hint={label} text={f.gregorianFull(dayOf(value))} onPress={() => { setMonth(dayOf(value)); setOpen(true); }} />
      <BottomSheet visible={open} onClose={() => setOpen(false)} background={c.bg} rtl={rtl} testID={`${testID}-sheet`}>
        <Text style={[k.sheetTitle, { color: c.ink }]}>{label}</Text>
        <View style={s.monthHead}>
          {arrow(-1)}
          <Text style={[k.rowTitle, { color: c.ink, alignSelf: 'center' }]}>{`${GREG_MONTHS[lang][m]} ${f.num(y)}`}</Text>
          {arrow(1)}
        </View>
        <View style={s.week}>{SAT_FIRST.map((d) => <Text key={d} maxFontSizeMultiplier={1} style={[s.weekday, { color: c.muted }]}>{WEEKDAYS_SHORT[lang][d]}</Text>)}</View>
        <View>
          {toWeeks(monthGrid(y, m)).map((week, i) => (
            <View key={i} style={s.week}>
              {week.map((d, j) => {
                if (!d) return <View key={j} style={s.date} />;
                const key = dateKey(d);
                const on = key === value;
                const off = !!min && key < min;
                return (
                  <Pressable key={j} testID={`${testID}-${key}`} accessibilityRole="button" accessibilityLabel={f.gregorian(d)} accessibilityState={{ selected: on, disabled: off }} disabled={off} onPress={() => { onPick(key); setOpen(false); }} style={({ pressed }) => [s.date, on && { backgroundColor: c.accent }, pressed && k.pressed]}>
                    <Text maxFontSizeMultiplier={1.3} style={[s.dateText, { color: on ? c.onAccent : off ? c.muted : c.ink, opacity: off ? 0.5 : 1 }]}>{f.num(d.getDate())}</Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      </BottomSheet>
    </>
  );
}
