/** «آخر أذان» in «أدوات التجربة»: what the phone noted at the last adhan, in words. In Arabic alone: only test builds show it. */
import type { LastAdhan } from '../../modules/prayer-vibration';
import type { Fmt } from '../i18n/format';
import { FAJR_ADHANS, MUEZZINS, soundBase } from '../data/muezzins';

const RINGER = ['صامت', 'اهتزاز', 'مفتوح'] as const;

/** Whose adhan a channel's sound is; the sound's own name when it is none of them. */
function voiceOf(sound: string): string {
  const m = FAJR_ADHANS.find((x) => soundBase(x.id, 'fajr') === sound) ?? MUEZZINS.find((x) => soundBase(x.id, undefined) === sound || soundBase(x.id, 'fajr') === sound) ?? MUEZZINS.find((x) => soundBase(x.id, undefined, 'short') === sound);
  return m ? m.name.ar : sound;
}

export function adhanStory(a: LastAdhan | null, f: Pick<Fmt, 'num' | 'clock'>): string {
  if (!a) return 'آخر أذان: لم يُسجَّل بعد.';
  const late = Math.round((a.seen - a.at) / 1000);
  return [
    `آخر أذان: ${a.line}`,
    a.given ? 'فات جدول الهاتف فأعطاه الحارس' : `وصل تنبيهه بعد ${f.num(Math.max(0, late))} ثانية`,
    a.sound ? `صوته: ${voiceOf(a.sound)}` : 'بلا صوت في قناته',
    `رنين الهاتف: ${RINGER[a.ringer] ?? ''}`,
    `صوت الإشعارات: ${f.num(a.volume)} من ${f.num(a.most)}`,
    `عدم الإزعاج: ${a.quiet > 1 ? 'مفعّل' : 'متوقف'}`,
  ].join('، ') + '.';
}
