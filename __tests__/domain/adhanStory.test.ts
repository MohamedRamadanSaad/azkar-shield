import { adhanStory } from '../../src/domain/adhanStory';
import { fmt } from '../../src/i18n/format';

const a = { line: 'الفجر، ٥:١٥ ص', at: 1000, seen: 3000, given: false, channel: 'adhan_october_fajr_still', sound: 'adhan_october_fajr', importance: 5, ringer: 2, quiet: 1, volume: 7, most: 15 };
it('says how the last adhan came, in words', () => {
  const f = fmt('ar');
  expect(adhanStory(null, f)).toBe('آخر أذان: لم يُسجَّل بعد.');
  expect(adhanStory(a, f)).toBe('آخر أذان: الفجر، ٥:١٥ ص، وصل تنبيهه بعد ٢ ثانية، صوته: أذان فجر يوم نصر أكتوبر، رنين الهاتف: مفتوح، صوت الإشعارات: ٧ من ١٥، عدم الإزعاج: متوقف.');
  expect(adhanStory({ ...a, given: true, sound: '', ringer: 1, quiet: 2, volume: 0 }, f)).toBe('آخر أذان: الفجر، ٥:١٥ ص، فات جدول الهاتف فأعطاه الحارس، بلا صوت في قناته، رنين الهاتف: اهتزاز، صوت الإشعارات: ٠ من ١٥، عدم الإزعاج: مفعّل.');
  for (const [sound, name] of [['adhan_mulla_fajr', 'أذان للفجر'], ['adhan_tobar', 'نصر الدين طوبار'], ['adhan_tobar_short', 'نصر الدين طوبار'], ['other', 'other']]) expect(adhanStory({ ...a, sound }, f)).toContain(`صوته: ${name}،`);
});
