/**
 * The sheets of a prayer (its own settings, the alarm before it, its adhan) and which one is open.
 * They live beside the page, not in its state: opening or closing one draws the sheet alone. While
 * the page held them, a press of a bell first drew the whole home page again, and so did back
 * (Mohamed, 28 Dec: «بطيء في الفتح ولما أضغط باك بيتأخر»).
 */
import { memo, useImperativeHandle, useState, type Ref } from 'react';
import { computeDayTimes } from '../../domain/prayerTimes';
import type { PrayerId } from '../../domain/types';
import { useApp } from '../../state/AppState';
import { useOnHide } from '../useOnHide';
import { PrayerAdhanSheet } from './PrayerAdhanSheet';
import { PrayerSheet } from './PrayerSheet';
import { PreAlarmSheet, type SoundPickers } from './PreAlarmSheet';

type Kind = 'prayer' | 'alarm' | 'adhan';

/** What the page calls: it never changes, so the page may hand it to its rows. */
export interface PrayerSheetsHandle {
  open: (kind: Kind, prayer: PrayerId) => void;
}

interface Props {
  readonly ref: Ref<PrayerSheetsHandle>;
  readonly pickers: SoundPickers;
  /** «جميع الإعدادات» in the prayer's sheet. */
  readonly onAllSettings?: () => void;
}

export const PrayerSheets = memo(function PrayerSheets({ ref, pickers, onAllSettings }: Props) {
  const [shown, setShown] = useState<{ kind: Kind; prayer: PrayerId } | null>(null);
  useImperativeHandle(ref, () => ({ open: (kind, prayer) => setShown({ kind, prayer }) }), []);
  const close = () => setShown(null);
  // Left by a reminder's tap, say, with a sheet open: the sheet does not stay over the next page.
  useOnHide(close);
  return shown ? <Shown {...shown} open={(kind) => setShown({ kind, prayer: shown.prayer })} close={close} pickers={pickers} onAllSettings={onAllSettings} /> : null;
});

function Shown({ kind, prayer, open, close, pickers, onAllSettings }: { kind: Kind; prayer: PrayerId; open: (kind: Kind) => void; close: () => void; pickers: SoundPickers; onAllSettings?: () => void }) {
  const { now, settings, snapshot } = useApp();
  if (kind === 'prayer') {
    return (
      <PrayerSheet
        prayer={prayer}
        time={snapshot.prayers.find((p) => p.id === prayer)?.time ?? ''}
        onClose={close}
        onPreAlarm={() => open('alarm')}
        onMuezzin={() => open('adhan')}
        onAllSettings={
          onAllSettings
            ? () => {
                close();
                onAllSettings();
              }
            : undefined
        }
      />
    );
  }
  const at = computeDayTimes(now, settings.location, settings.offsets, settings.method, settings.asr)[prayer];
  const Sheet = kind === 'alarm' ? PreAlarmSheet : PrayerAdhanSheet;
  return <Sheet key={prayer} prayer={prayer} at={at} onClose={close} pickers={pickers} />;
}
