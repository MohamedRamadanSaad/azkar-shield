/**
 * «الكل في واحد» (Mohamed, 28 Dec, board «ويدجت واحد فيه أكثر من بطاقة», ب; its cards since 29 Dec): the
 * prayers, the day's hadith of «طالب العلم» whole (a long one goes on to a second card), the khatma and the
 * alerts, in one widget of 4×2, one card at a time (widget/cards). Each is also a widget of its own.
 */
import type { Snapshot } from '../domain/snapshot';
import type { MarkStyle } from '../art/weatherMark';
import { AlertsWidget } from './AlertsWidget';
import { besideRail, CardStack, MAX_CARDS } from './cards';
import { hadithPages } from './HadithWidget';
import { PrayerWide } from './PrayerWidgets';
import { TimesWidget, WirdWidget, type WidgetSize } from './ShieldWidgets';

/** The times widget needs this width; beside the arrows of a narrower one the «الصلاة القادمة» card stands in. */
const TIMES_MIN = 250;

export function AllWidget({ snapshot: s, size, markStyle }: { snapshot: Snapshot; size?: WidgetSize; markStyle?: MarkStyle }) {
  const inner = besideRail(size);
  const cards = [
    // The shield says how far the open session has got, as in the times widget.
    inner.width >= TIMES_MIN ? <TimesWidget snapshot={s} size={inner} /> : <PrayerWide snapshot={{ ...s, azkarDay: { ...s.azkarDay, percent: s.summary.percent } }} size={inner} />,
    ...hadithPages(s, inner, MAX_CARDS - 3),
    <WirdWidget snapshot={s} size={inner} />,
    <AlertsWidget snapshot={s} size={inner} />,
  ];
  return <CardStack snapshot={s} size={size} markStyle={markStyle} cards={cards} />;
}
