/**
 * «طالب العلم» on the home page (Mohamed, 16 Dec): its card under a section «البرامج», and a
 * banner with a blinking «!» like the azkar one while today's lesson or review is still waiting.
 * The programme's data (the hadith books, the verses) is only touched once it is turned on.
 */
import { useApp } from '../../state/AppState';
import { dateKey } from '../../domain/sessions';
import { waitsToday } from '../../domain/talib';
import { useTalib } from '../talibData';
import { useUi } from '../useUi';
import { TalibTile } from '../screens/TalibPrograms';
import { AzkarAlertBanner } from './AzkarAlertBanner';
import { SectionLabel } from './HomeTiles';

/** «لم تُكمل درس طالب العلم اليوم», only while the programme is on and today's work waits. */
export function TalibHomeBanner({ onPress }: { onPress: () => void }) {
  const { settings } = useApp();
  return settings.talib.on || settings.talibPrograms.some((p) => p.on) ? <Waiting onPress={onPress} /> : null;
}

function Waiting({ onPress }: { onPress: () => void }) {
  const { t, tokens: c } = useUi();
  const v = useTalib();
  const { settings, now } = useApp();
  // The open programme from its lessons; the others from their own state (Mohamed, 16 Dec).
  const today = dateKey(now);
  const waits = v.waiting || settings.talibPrograms.some((p) => waitsToday(p, today));
  return <AzkarAlertBanner testID="talib-alert-banner" level={waits ? 'due' : 'none'} title={t.talib.notDone} action={t.talib.notDoneGo} dark={c.mode === 'dark'} onPress={onPress} />;
}

/** The programmes: for now «طالب العلم». */
export function ProgramsSection({ onPress }: { onPress: () => void }) {
  const { t, tokens: c } = useUi();
  return (
    <>
      <SectionLabel text={t.talib.programs} color={c.muted} testID="home-sec-programs" />
      <TalibTile onPress={onPress} />
    </>
  );
}
