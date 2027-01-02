/** Between the student and his sheikh: a recording or a question, the answers, and answering. */
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Pressable, Text, View } from 'react-native';
import { clockOf, GRADES, type Circle, type Grade, type Note, type Submission } from '../../domain/academy';
import type { Amount } from '../../domain/bookPart';
import { dateKey } from '../../domain/sessions';
import { academyText as A } from '../../i18n/academy';
import { voice, VOICE } from '../../services/academyVoice';
import { useApp } from '../../state/AppState';
import { Icon } from '../components/Icon';
import { Segmented } from '../components/Segmented';
import { useLibrary } from '../library/useLibrary';
import { useUi } from '../useUi';
import { Filtered } from './filter';
import { Asking, Avatar, Button, Card, Chips, Field, Heading, Hint, HUES, Input, Page, Pill, amountText, Row, styles as k, Tile, useRed, Wrong } from './kit';
import { amountBody, AmountPicker, goodAmount } from './parts';
import { Report } from './safety';
import { pageStyles as p } from './sheets';
import { currentStaff, useAcademy, useAsk, useWork, useStudent } from './store';
import type { AcademyNav, AcademyView } from './views';
import { clipVoice } from '../../services/oneVoice';

export interface Take {
  readonly uri: string;
  readonly secs: number;
}
const MAX_SECS = 15 * 60;
const BARS = 34;

/** Records one take: press to start, press to stop, hear it, do it again. */
export function Recorder({ take, onTake, testID = 'recorder', label = A.send.record }: { take: Take | null; onTake: (t: Take | null) => void; testID?: string; label?: string }) {
  const { tokens: c, f } = useUi();
  const red = useRed();
  const rec = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, ...VOICE });
  const st = useAudioRecorderState(rec, 200);
  const [on, setOn] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [levels, setLevels] = useState<readonly number[]>([]);
  const secs = st.durationMillis / 1000;
  const start = async () => {
    setProblem(null);
    voice.stop();
    if (!(await requestRecordingPermissionsAsync().catch(() => ({ granted: false }))).granted) return setProblem(A.send.noMic);
    clipVoice.hush();
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await rec.prepareToRecordAsync();
      rec.record();
      setLevels([]);
      onTake(null);
      setOn(true);
    } catch {
      setProblem(A.send.micFailed);
    }
  };
  const stop = async () => {
    const length = rec.currentTime;
    setOn(false);
    try {
      await rec.stop();
    } catch {
      // Already stopped by the phone (a call came in): what was said is kept.
    }
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
    if (rec.uri && length >= 1) onTake({ uri: rec.uri, secs: length });
  };
  useEffect(() => {
    if (!on) return;
    // About -50 dB is quiet, 0 is loud.
    setLevels((x) => [...x.slice(1 - BARS), Math.max(0.12, Math.min(1, 1 + (st.metering ?? -40) / 50))]);
    if (secs >= MAX_SECS) void stop();
  }, [st.durationMillis]); // eslint-disable-line react-hooks/exhaustive-deps
  // Leaving the page ends the sound it was making.
  useEffect(() => () => voice.stop(), []);
  return (
    <Card testID={testID}>
      <View style={k.gap}>
        {on || take ? (
          <View style={p.scoreHead}>
            <Text style={[k.rowTitle, { color: c.ink, alignSelf: 'center' }]}>{on ? A.send.recording : A.send.yours}</Text>
            <Text testID={`${testID}-time`} style={[p.time, { color: on ? red : c.muted }]}>{f.num(clockOf(on ? secs : take!.secs))}</Text>
          </View>
        ) : null}
        {on ? (
          <View style={p.waves} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            {Array.from({ length: BARS }, (_, i) => <View key={i} style={[p.wave, { height: Math.round(42 * (levels[levels.length - BARS + i] ?? 0.12)), backgroundColor: c.accent }]} />)}
          </View>
        ) : null}
        {take && !on ? <Player id={`take:${take.uri}`} source={{ uri: take.uri }} secs={take.secs} /> : null}
        {on ? <Button testID={`${testID}-stop`} kind="danger" icon="pause" text={A.send.stop} onPress={() => void stop()} /> : <Button testID={`${testID}-start`} kind={take ? 'soft' : 'main'} icon={take ? 'restart' : 'mic'} text={take ? A.send.again : label} onPress={() => void start()} />}
        {problem ? <Wrong>{problem}</Wrong> : null}
      </View>
    </Card>
  );
}

/** Plays a recording, with a bar of where it is and marks where the sheikh wrote. */
export function Player({ id, source, secs, marks = [] }: { id: string; source: { uri: string; headers?: Record<string, string> } | null; secs: number; marks?: readonly number[] }) {
  const { tokens: c, f } = useUi();
  const now = useSyncExternalStore(voice.subscribe, voice.get, voice.get);
  const mine = now.key === id;
  const { api } = useAcademy();
  if (!source) return <Hint>{api.demo ? A.replies.demo : A.replies.gone}</Hint>;
  return (
    <View style={p.line}>
      <Pressable testID={`play-${id.split(':')[0]}`} accessibilityRole="button" accessibilityLabel={mine && now.playing ? A.send.pause : A.send.play} onPress={() => void voice.toggle(id, source)} style={[p.small, { backgroundColor: c.accent, borderColor: c.accent }]}>
        <Icon name={mine && now.playing ? 'pause' : 'play'} size={20} color={c.onAccent} />
      </Pressable>
      <View style={[k.words, { justifyContent: 'center' }]}>
        <View style={[k.bar, { backgroundColor: c.track }]}><View style={{ width: `${mine ? Math.min(100, (100 * now.at) / Math.max(1, secs)) : 0}%`, backgroundColor: c.accent }} /></View>
        {marks.map((m, i) => <View key={i} pointerEvents="none" style={{ position: 'absolute', start: `${Math.min(98, (100 * m) / Math.max(1, secs))}%`, width: 5, height: 13, borderRadius: 3, backgroundColor: HUES.amber }} />)}
      </View>
      <Text style={[p.time, { color: c.muted }]}>{f.num(clockOf(mine ? now.at : secs))}</Text>
    </View>
  );
}

export function Send({ view, nav }: { view: Extract<AcademyView, { at: 'send' }>; nav: AcademyNav }) {
  const { tokens: c } = useUi();
  const { api } = useAcademy();
  const student = useStudent();
  const [kind, setKind] = useState(view.kind);
  const [amount, setAmount] = useState<Amount>({ from: view.from ?? [78, 1], to: view.to ?? [78, 40], ...(view.book ? { book: view.book } : {}) });
  const { books } = useLibrary();
  const [take, setTake] = useState<Take | null>(null);
  const [text, setText] = useState('');
  const [sent, setSent] = useState(false);
  const { busy, error, run } = useWork();
  // The words went up and the sound did not: the next press sends the sound alone.
  const begun = useRef<{ id: string; what: string } | null>(null);
  const good = goodAmount(amount, books);
  const ready = kind === 'question' ? text.trim().length > 0 : !!take && good;
  const send = () =>
    void run(async () => {
      const body = { student: student.id, kind, body: text.trim(), ...(kind === 'tasmee' ? amountBody(amount) : {}) };
      const what = JSON.stringify(body);
      if (begun.current?.what !== what) begun.current = { id: (await api.send<{ id: string }>('POST', 'submissions', body)).id, what };
      if (kind === 'tasmee' && take) await api.putAudio(`submissions/${begun.current.id}/audio`, take.uri, take.secs);
      begun.current = null;
      setSent(true);
    });
  if (sent)
    return (
      <Page testID="academy-sent" footer={<Button testID="sent-done" text={A.done} onPress={nav.home} />}>
        <Card>
          <View style={[k.gap, { alignItems: 'center' }]}>
            <Tile icon="check" hue={HUES.green} size={52} />
            <Text accessibilityRole="header" style={[k.big, { color: c.ink }]}>{A.send.sent}</Text>
            <Hint center>{A.send.sentBody}</Hint>
          </View>
        </Card>
      </Page>
    );
  return (
    <Page
      testID="academy-send"
      footer={
        <>
          {error ? <Wrong>{A.error(error)}</Wrong> : null}
          <Button testID="send-go" text={busy ? A.send.sending : A.send.send} busy={busy} disabled={!ready} onPress={send} />
        </>
      }
    >
      <Segmented testID="send-kind" fill label={A.send.title} options={[{ value: 'tasmee', label: A.send.tasmee }, { value: 'question', label: A.send.question }]} value={kind} onChange={setKind} colors={{ track: c.cardAlt, active: c.accent, activeInk: c.onAccent, ink: c.ink }} />
      {kind === 'tasmee' ? (
        <>
          <Heading>{A.send.range}</Heading>
          <AmountPicker value={amount} onChange={setAmount} />
          {good || amount.book ? null : <Wrong>{A.send.badRange}</Wrong>}
          <Recorder take={take} onTake={setTake} />
        </>
      ) : null}
      <Field>
        <Input testID="send-text" multiline value={text} onChangeText={setText} maxLength={1500} placeholder={kind === 'tasmee' ? A.send.note : A.send.ask} accessibilityLabel={kind === 'tasmee' ? A.send.note : A.send.ask} />
      </Field>
      {kind === 'tasmee' ? <Hint>{A.send.kept}</Hint> : null}
    </Page>
  );
}

const HUE: Record<Grade, string> = { mutqin: HUES.green, jayyid2: HUES.blue, jayyid: HUES.amber, repeat: HUES.red };

export function Replies({ nav }: { nav: AcademyNav }) {
  const { tokens: c, f } = useUi();
  const { api } = useAcademy();
  const student = useStudent();
  const { data, error, reload } = useAsk<{ submissions: Submission[] }>('submissions', { student: student.id });
  useEffect(() => () => voice.stop(), []);
  if (!data) return <Page testID="academy-replies"><Asking error={error} onRetry={reload} /></Page>;
  return (
    <Page testID="academy-replies">
      {data.submissions.length ? null : <Hint center>{A.replies.none}</Hint>}
      <Filtered id="replies" items={data.submissions} groups={[
        { id: 'state', label: A.more.filter.state, quick: true, options: [{ value: 'new', label: A.replies.waiting }, ...GRADES.map((g) => ({ value: g, label: A.grade[g] }))], has: (x, v) => (x.state === 'new' ? 'new' : x.grade) === v },
        { id: 'kind', label: A.more.filter.kind, options: [{ value: 'tasmee', label: A.circle.tasmee }, { value: 'question', label: A.circle.questions }], has: (x, v) => x.kind === v },
      ]}>{(some) => some.map((x) => {
        const sound = api.audio(`submissions/${x.id}/audio`);
        const said = api.audio(`submissions/${x.id}/reply-audio`);
        return (
          <Card key={x.id} testID={`reply-${x.id}`}>
            <View style={k.gap}>
              <Row last lead={<Tile icon={x.kind === 'tasmee' ? 'mic' : 'ask'} hue={x.kind === 'tasmee' ? HUES.green : HUES.blue} />} title={x.kind === 'tasmee' ? amountText(x, f) : A.replies.question} sub={f.dayMonth(new Date(x.createdAt * 1000))} end={x.state === 'new' ? <Pill hue={HUES.amber} text={A.replies.waiting} /> : x.grade ? <Pill hue={HUE[x.grade]} text={A.grade[x.grade]} /> : undefined} />
              {x.body ? <Text style={[p.story, { color: c.ink }]}>{x.body}</Text> : null}
              {x.kind === 'tasmee' ? <Player id={`sound:${x.id}`} source={x.audio ? sound : null} secs={x.secs} marks={x.notes.map((n) => n.at)} /> : null}
              {x.reply ? (
                <View style={p.line}>
                  <Avatar name={student.teacher} />
                  <Text testID={`reply-text-${x.id}`} style={[k.rowTitle, k.words, { color: c.ink }]}>{x.reply}</Text>
                </View>
              ) : null}
              {x.notes.length ? <Text style={[k.rowSub, { color: c.muted }]}>{A.replies.notes}</Text> : null}
              {x.notes.map((n, i) => (
                <Row key={i} last={i === x.notes.length - 1} lead={<Pill hue={HUES.amber} text={f.num(clockOf(n.at))} />} title={n.text} onPress={x.audio && sound ? () => void voice.toggle(`sound:${x.id}`, sound, Math.max(0, n.at - 2)) : undefined} />
              ))}
              {x.replySecs ? (
                <>
                  <Text style={[k.rowSub, { color: c.muted }]}>{A.replies.voice}</Text>
                  <Player id={`answer:${x.id}`} source={x.replyAudio ? said : null} secs={x.replySecs} />
                </>
              ) : null}
              {x.grade === 'repeat' ? <Button testID={`reply-again-${x.id}`} text={A.replies.again} icon="mic" onPress={() => nav.go({ at: 'send', kind: 'tasmee', from: x.from, to: x.to })} /> : null}
              {x.state === 'done' ? <Report kind="reply" id={x.id} name={student.teacher} /> : null}
            </View>
          </Card>
        );
      })}</Filtered>
    </Page>
  );
}

/** The sheikh hears, writes at a moment, marks and answers. */
export function Review({ id, nav }: { id: string; nav: AcademyNav }) {
  const { tokens: c, f } = useUi();
  const { now } = useApp();
  const st = useAcademy();
  const staff = currentStaff(st);
  const { data, error, reload } = useAsk<Circle>(staff ? 'circle' : null, { staff: staff?.id ?? '', day: dateKey(now) });
  // Kept once found: after the answer it leaves the inbox while the page is still closing.
  const kept = useRef<Submission | null>(null);
  const x = data?.inbox.find((b) => b.id === id) ?? kept.current;
  kept.current = x ?? null;
  const heard = useSyncExternalStore(voice.subscribe, voice.get, voice.get);
  const [notes, setNotes] = useState<readonly Note[]>([]);
  const [at, setAt] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const [grade, setGrade] = useState<Grade | null>(null);
  const [reply, setReply] = useState('');
  const [take, setTake] = useState<Take | null>(null);
  const [speak, setSpeak] = useState(false);
  const { busy, error: failed, run } = useWork();
  useEffect(() => () => voice.stop(), []);
  if (!data) return <Page testID="academy-review"><Asking error={error} onRetry={reload} /></Page>;
  if (!x) return <Page testID="academy-review"><Hint center>{A.review.gone}</Hint></Page>;
  const who = data.students.find((s) => s.id === x.student);
  const tasmee = x.kind === 'tasmee';
  const key = `sound:${x.id}`;
  const moment = heard.key === key ? Math.floor(heard.at) : 0;
  const missing = tasmee ? (grade ? null : A.review.needGrade) : reply.trim() || take ? null : A.review.needAnswer;
  const send = () =>
    void run(async () => {
      if (take) await st.api.putAudio(`submissions/${x.id}/reply-audio`, take.uri, take.secs);
      await st.api.send('POST', `submissions/${x.id}`, { grade: grade ?? '', reply: reply.trim(), notes });
      nav.back();
    });
  return (
    <Page
      testID="academy-review"
      footer={
        <>
          {failed ? <Wrong>{A.error(failed)}</Wrong> : missing ? <Hint center>{missing}</Hint> : null}
          <Button testID="review-send" text={A.review.send} busy={busy} disabled={!!missing} onPress={send} />
        </>
      }
    >
      <Card>
        <View style={k.gap}>
          <Row last lead={<Avatar name={who?.name ?? ''} />} title={who?.name ?? ''} sub={tasmee ? amountText(x, f) : A.replies.question} />
          {x.body ? <Text style={[p.story, { color: c.ink }]}>{x.body}</Text> : null}
          {tasmee ? <Player id={key} source={x.audio ? st.api.audio(`submissions/${x.id}/audio`) : null} secs={x.secs} marks={notes.map((n) => n.at)} /> : null}
          <Report kind={tasmee ? 'recording' : 'question'} id={x.id} name={who?.name} />
          {tasmee && at === null ? (
            <Button testID="review-comment" kind="soft" icon="edit" text={A.review.comment(f.num(clockOf(moment)))} onPress={() => {
              if (heard.key === key && heard.playing) void voice.toggle(key, st.api.audio(`submissions/${x.id}/audio`) ?? { uri: '' });
              setAt(moment);
            }} />
          ) : null}
          {at !== null ? (
            <Field label={A.review.comment(f.num(clockOf(at)))}>
              <Input testID="review-note" value={draft} onChangeText={setDraft} maxLength={300} placeholder={A.review.write} accessibilityLabel={A.review.write} autoFocus />
              <View style={k.buttons}>
                <Button testID="review-note-add" flex text={A.review.add} disabled={!draft.trim()} onPress={() => {
                  setNotes([...notes, { at, text: draft.trim() }].sort((a, b) => a.at - b.at));
                  setAt(null);
                  setDraft('');
                }} />
                <Button testID="review-note-cancel" flex kind="soft" text={A.cancel} onPress={() => { setAt(null); setDraft(''); }} />
              </View>
            </Field>
          ) : null}
        </View>
      </Card>
      {notes.length ? (
        <>
          <Heading>{A.review.comments}</Heading>
          <Card>
            {notes.map((n, i) => (
              <Row key={`${n.at}-${i}`} last={i === notes.length - 1} lead={<Pill hue={HUES.amber} text={f.num(clockOf(n.at))} />} title={n.text} end={
                <Pressable testID={`review-note-remove-${i}`} accessibilityRole="button" accessibilityLabel={A.review.remove} onPress={() => setNotes(notes.filter((_, j) => j !== i))} style={[p.small, { borderColor: 'transparent' }]}>
                  <Icon name="trash" size={18} color={c.muted} />
                </Pressable>
              } />
            ))}
          </Card>
        </>
      ) : null}
      {tasmee ? (
        <>
          <Heading>{A.review.grade}</Heading>
          <Chips testID="review-grade" label={A.review.grade} options={GRADES.map((g) => ({ value: g, label: A.grade[g] }))} value={grade} onPick={setGrade} />
        </>
      ) : null}
      <Input testID="review-reply" multiline value={reply} onChangeText={setReply} maxLength={1500} placeholder={tasmee ? A.review.reply : A.review.answer} accessibilityLabel={tasmee ? A.review.reply : A.review.answer} />
      {speak || take ? <Recorder testID="review-voice" take={take} onTake={setTake} label={A.review.voice} /> : <Button testID="review-speak" kind="soft" icon="mic" text={A.review.voice} onPress={() => setSpeak(true)} />}
    </Page>
  );
}
