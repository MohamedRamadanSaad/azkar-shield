/**
 * «طالب العلم» on the home page (Mohamed, 16 Dec): its card under a section «البرامج». Its warning
 * («لم تُكمل درس طالب العلم اليوم») is in the bell beside the light/dark switch (HomeBell, 18 Dec).
 */
import { useUi } from '../useUi';
import { TalibTile } from '../screens/TalibPrograms';
import { SectionLabel } from './HomeTiles';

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
