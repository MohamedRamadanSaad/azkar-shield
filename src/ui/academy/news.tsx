/** The announcements: written by the academy or a teacher with how many read them, and read by the students. */
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { tidyName, type StudentHome } from '../../domain/academy';
import type { News, SentNews } from '../../domain/academyFollow';
import { isManager } from '../../domain/academyManage';
import { dateKey } from '../../domain/sessions';
import { academyText as A } from '../../i18n/academy';
import { useApp } from '../../state/AppState';
import { useBackStep } from '../backSteps';
import { useUi } from '../useUi';
import { MorphButton, MorphForm, useFormMorph } from './morph';
import { wordOfError } from './circles';
import { Asking, Button, Card, Chips, dayText, Field, Hint, HUES, Input, Page, Pill, Row, styles as k, Tile, whole, Wrong } from './kit';
import { Filtered } from './filter';
import { Report } from './safety';
import { useCircle } from './staff';
import { useAcademy, useAsk, useStaff, useStudent, useWork } from './store';

const useDayOf = () => {
  const { f } = useUi();
  const { now } = useApp();
  return (at: number) => dayText(dateKey(new Date(at * 1000)), dateKey(now), f);
};

/** One announcement; `end` is what stands beside its title. */
export function NewsCard({ x, to, fresh = false, children }: { x: News; to?: string; fresh?: boolean; children?: React.ReactNode }) {
  const { tokens: c } = useUi();
  const day = useDayOf();
  return (
    <Card testID={`news-${x.id}`}>
      <Row last lead={<Tile icon="broadcast" hue={fresh ? HUES.amber : HUES.violet} />} title={x.title} sub={to ? `${day(x.at)}${A.comma}${to}` : day(x.at)} />
      {x.body ? <Text selectable style={[k.hint, { color: c.ink, paddingBottom: 12 }]}>{whole(x.body)}</Text> : null}
      {children}
    </Card>
  );
}

export function NewsPage() {
  const { f } = useUi();
  const staff = useStaff();
  const { api } = useAcademy();
  const { data, error, reload } = useAsk<{ news: readonly SentNews[] }>('news', { staff: staff.id });
  const circles = useCircle().data?.circles ?? [];
  const [adding, setAdding] = useState(false);
  const [sure, setSure] = useState<string | null>(null);
  const { busy, error: failed, run } = useWork();
  const t = A.follow.news;
  const morph = useFormMorph();
  const show = (on: boolean) => morph.turn(on, () => setAdding(on));
  useBackStep(adding, () => show(false));
  if (!data) return <Page testID="academy-news"><Asking error={error} onRetry={reload} /></Page>;
  // A teacher writes to a circle of his; the whole academy is for those who run it.
  const to = [...(isManager(staff) ? [{ value: '-', label: t.all }] : []), ...circles.map((x) => ({ value: x.id, label: x.name }))];
  return (
    <Page testID="academy-news" footer={to.length && !adding ? <MorphButton morph={morph}><Button testID="news-new" icon="plus" text={t.add} onPress={() => show(true)} /></MorphButton> : undefined}>
      {adding ? <MorphForm morph={morph}><NewsForm staff={staff.id} to={to} onDone={() => reload().then(() => show(false))} onCancel={() => show(false)} /></MorphForm> : null}
      {failed ? <Wrong>{wordOfError(failed)}</Wrong> : null}
      {data.news.length || adding ? null : <Hint center>{t.none}</Hint>}
      <Filtered id="news" items={data.news} nameOf={(x) => x.title} groups={[
        { id: 'to', label: A.more.filter.to, quick: true, options: [{ value: '-', label: t.all }, ...circles.map((x) => ({ value: x.id, label: x.name }))], has: (x, v) => (x.circle || '-') === v },
      ]}>{(some) => some.map((x) => (
        <NewsCard key={x.id} x={x} to={x.circle ? circles.find((y) => y.id === x.circle)?.name : t.all}>
          <View style={[k.buttons, { alignItems: 'center' }]}>
            <View style={{ flex: 1, alignItems: 'flex-start' }}><Pill testID={`news-read-${x.id}`} text={t.read(f.num(x.read), f.num(x.reached))} /></View>
            {x.mine ? (
              <Button
                testID={`news-remove-${x.id}`}
                flex
                kind="danger"
                busy={busy && sure === x.id}
                text={sure === x.id ? t.removeYes : t.remove}
                onPress={() => {
                  if (sure !== x.id) return setSure(x.id);
                  void run(async () => {
                    await api.send('DELETE', `news/${x.id}`, { staff: staff.id });
                    await reload();
                    setSure(null);
                  });
                }}
              />
            ) : null}
          </View>
        </NewsCard>
      ))}</Filtered>
    </Page>
  );
}

function NewsForm({ staff, to, onDone, onCancel }: { staff: string; to: readonly { value: string; label: string }[]; onDone: () => Promise<void>; onCancel: () => void }) {
  const { api } = useAcademy();
  const [x, setX] = useState({ to: to[0].value, title: '', body: '' });
  const { busy, error, run } = useWork();
  const t = A.follow.news;
  return (
    <Card testID="news-form">
      <View style={k.gap}>
        {to.length > 1 ? <Field label={t.to}><Chips testID="news-to" label={t.to} options={to} value={x.to} onPick={(v) => setX({ ...x, to: v })} /></Field> : null}
        <Field label={t.name}><Input testID="news-title" value={x.title} onChangeText={(title) => setX({ ...x, title })} placeholder={t.example} maxLength={80} accessibilityLabel={t.name} /></Field>
        <Field label={t.body}><Input testID="news-body" value={x.body} onChangeText={(body) => setX({ ...x, body })} multiline maxLength={1000} accessibilityLabel={t.body} style={{ minHeight: 110, textAlignVertical: 'top', paddingTop: 12 }} /></Field>
        <Hint>{t.hint}</Hint>
        {error ? <Wrong>{wordOfError(error)}</Wrong> : null}
        <View style={k.buttons}>
          <Button testID="news-send" flex busy={busy} disabled={tidyName(x.title).length < 2} text={t.send} onPress={() => void run(async () => {
            await api.send('POST', 'news', { staff, circle: x.to === '-' ? '' : x.to, title: tidyName(x.title), body: x.body.trim() });
            await onDone();
          })} />
          <Button testID="news-cancel" flex kind="soft" text={A.cancel} onPress={onCancel} />
        </View>
      </View>
    </Card>
  );
}

export function StudentNews() {
  const { now } = useApp();
  const { api } = useAcademy();
  const student = useStudent();
  const { data, error, reload } = useAsk<StudentHome>('home', { student: student.id, day: dateKey(now) });
  /** What was new when he came in stays marked while he reads. */
  const [fresh, setFresh] = useState<readonly string[] | null>(null);
  const news = data?.news;
  useEffect(() => {
    if (!news || fresh) return;
    const unread = news.filter((x) => !x.seen).map((x) => x.id);
    setFresh(unread);
    if (unread.length) void api.send('POST', 'reads', { student: student.id }).then(reload).catch(() => undefined);
  }, [news, fresh, api, student.id, reload]);
  if (!data) return <Page testID="academy-news"><Asking error={error} onRetry={reload} /></Page>;
  return (
    <Page testID="academy-news">
      {news?.length ? (
        <Filtered id="mynews" items={news} nameOf={(x) => x.title} groups={[
          { id: 'read', label: A.more.filter.state, quick: true, options: [{ value: 'no', label: A.more.filter.unread }, { value: 'yes', label: A.more.filter.read }], has: (x, v) => !!fresh?.includes(x.id) === (v === 'no') },
        ]}>{(some) => some.map((x) => <NewsCard key={x.id} x={x} fresh={fresh?.includes(x.id)}><Report kind="news" id={x.id} /></NewsCard>)}</Filtered>
      ) : <Hint center>{A.follow.news.none}</Hint>}
    </Page>
  );
}
