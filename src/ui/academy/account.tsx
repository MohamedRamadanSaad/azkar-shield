/** The account of this phone, for a student or a teacher. */
import { useState } from 'react';
import { Text } from 'react-native';
import { academyText as A } from '../../i18n/academy';
import { BottomSheet } from '../components/BottomSheet';
import { useUi } from '../useUi';
import { Avatar, Button, Card, Check, HUES, Row, SheetBody, styles as k, Tile, Wrong } from './kit';
import { academy, currentStudent, useAcademy, useWork } from './store';
import type { AcademyNav } from './views';

/** Brothers on one phone, another request, going out, and deleting everything. */
export function AccountSheet({ visible, onClose, nav }: { visible: boolean; onClose: () => void; nav: AcademyNav }) {
  const { tokens: c, rtl } = useUi();
  const st = useAcademy();
  const [sure, setSure] = useState(false);
  const { busy, error, run } = useWork();
    const now = currentStudent(st);
  const close = () => {
    setSure(false);
    onClose();
  };
  const student = st.session?.role === 'student';
  const mine = student ? (st.me?.students.filter((x) => x.academyId === st.session?.academyId) ?? []) : [];
  return (
    <BottomSheet visible={visible} onClose={close} background={c.bg} rtl={rtl} testID="account-sheet">
      <Text style={[k.sheetTitle, { color: c.ink }]}>{student ? A.account.who : A.home.account}</Text>
      <SheetBody>
        <Card>
          {mine.map((x) => (
            <Row key={x.id} testID={`account-${x.id}`} lead={<Avatar name={x.name} />} title={x.name} sub={x.state === 'accepted' ? x.teacher : x.state === 'waiting' ? A.wait.title : A.wait.declined} end={x.id === now?.id ? <Check /> : undefined} onPress={() => void academy.change({ student: x.id }).then(close)} />
          ))}
          {student ? <Row testID="account-add" lead={<Tile icon="plus" hue={HUES.green} />} title={A.account.add} onPress={() => {
            close();
            academy.set({ form: { ...st.form, name: '', day: '', month: '', year: '', gender: '', grade: '', teacher: '', juz: null, mutun: [], sahabi: '' } });
            nav.go({ at: 'join' });
          }} /> : null}
          <Row last testID="account-role" lead={<Tile icon="userShield" hue={HUES.blue} />} title={A.account.role} onPress={() => {
            close();
            academy.set({ choosing: 'role' });
          }} />
        </Card>
      </SheetBody>
      {error ? <Wrong>{A.error(error)}</Wrong> : null}
      {sure ? (
        <>
          <Wrong testID="account-sure">{A.account.removeAsk}</Wrong>
          <Button testID="account-remove-yes" kind="danger" busy={busy} text={A.account.removeYes} onPress={() => void run(async () => {
            await st.api.send('DELETE', 'me');
            await academy.leave(true);
          })} />
          <Button testID="account-remove-no" kind="soft" text={A.cancel} onPress={() => setSure(false)} />
        </>
      ) : (
        <>
          <Button testID="account-out" kind="soft" icon="external" busy={busy} text={A.account.out} onPress={() => void run(async () => {
            // Out on this phone even with no network: the key is dropped here first.
            await st.api.send('POST', 'logout').catch(() => undefined);
            await academy.leave();
          })} />
          <Button testID="account-remove" kind="danger" icon="trash" text={A.account.remove} onPress={() => setSure(true)} />
        </>
      )}
    </BottomSheet>
  );
}
