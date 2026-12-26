/** Following the students, in German (shape and notes: academyFollow.ts). */
import type { AcademyText } from './academy';

const counted = (one: string, many: string) => (n: number, s: string) => `${s} ${n === 1 ? one : many}`;
const states = { here: 'Anwesend', late: 'Verspätet', away: 'Abwesend', excused: 'Entschuldigt' };

export const followDe: AcademyText['follow'] = {
  came: {
    title: 'Anwesenheit', before: 'Tag davor', after: 'Nächster Tag', sub: 'Wer heute da war', hint: 'Alle sind anwesend, bis du tippst. Jedes Tippen wechselt zum nächsten Stand.', states, girls: states, circle: 'Welcher Kreis?', noCircle: 'Ohne Kreis',
    nobody: 'Noch keine Schüler in diesem Kreis.', holiday: (name) => `Ferien: ${name}`, save: 'Anwesenheit speichern', saved: 'Anwesenheit gespeichert', run: counted('Fehltag', 'Fehltage in Folge'),
    absent: 'Abwesende', tell: 'Familie benachrichtigen',
    tellText: (name, circle, academy) => `As-salamu alaykum,\nwir haben ${name} heute vermisst: ${circle}, ${academy}.\nWir hoffen, dass alles gut ist, und freuen uns auf das nächste Mal, in scha Allah.`,
    mine: 'Deine Anwesenheit', month: (here, of) => `${here} von ${of} im letzten Monat`, none: 'Noch keine Anwesenheit eingetragen.',
  },
  lost: {
    title: 'Wer sich entfernt', hint: 'Zweimal in Folge gefehlt, ein Wird seit einer Woche offen oder eine Woche ohne die App.', none: 'Niemand entfernt sich, al-hamdu lillah.',
    why: { away: 'Wiederholt gefehlt', wird: 'Ein Wird seit einer Woche offen', open: 'Eine Woche ohne die App' }, write: 'Nachfragen',
    text: (name, academy) => `As-salamu alaykum,\nhier ist ${academy}. Wir haben ${name} in den letzten Tagen vermisst und hoffen, dass es euch allen gut geht. Sein Platz bei uns bleibt frei, und wir freuen uns, wenn er wiederkommt.`,
    girlText: (name, academy) => `As-salamu alaykum,\nhier ist ${academy}. Wir haben ${name} in den letzten Tagen vermisst und hoffen, dass es euch allen gut geht. Ihr Platz bei uns bleibt frei, und wir freuen uns, wenn sie wiederkommt.`,
  },
  table: {
    title: 'Zeitplan und Ferien', none: 'Noch hat kein Kreis Tage. Wähle Tage und Uhrzeit unter „Kreise“.', off: 'Kommende Ferien', noOff: 'Keine Ferien geplant.', add: 'Ferien hinzufügen', name: 'Name der Ferien', example: 'z. B. Eid-Ferien',
    from: 'Erster Tag', to: 'Letzter Tag', save: 'Ferien speichern', remove: 'Löschen', removeYes: 'Ja, löschen', hint: 'In den Ferien gibt es keine Erinnerung an den Kreis, und neue Pläne legen keinen Wird darauf.',
    wrong: 'Der letzte Tag darf nicht vor dem ersten liegen, höchstens 90 Tage.', span: (from, to) => `${from} bis ${to}`, remind: 'Vor dem Kreis erinnern', remindHint: 'Eine halbe Stunde vorher', next: (when) => `Nächster Kreis: ${when}`,
  },
  news: {
    title: 'Mitteilungen', add: 'Neue Mitteilung', to: 'Für wen?', all: 'Die ganze Akademie', name: 'Titel', example: 'z. B. Prüfung zu Dschuz Amma am Donnerstag', body: 'Einzelheiten (freiwillig)', send: 'Mitteilung senden', none: 'Noch keine Mitteilungen.',
    read: (n, of) => `Gelesen von ${n} von ${of}`, remove: 'Löschen', removeYes: 'Ja, löschen', fresh: counted('neue Mitteilung', 'neue Mitteilungen'), hint: 'Die Schüler sehen sie auf ihrer Seite, die Eltern auch.',
  },
  plan: {
    title: 'Lernplan', row: 'Die App verteilt Lernen und Wiederholen auf die Tage', from: 'Beginnt bei', way: 'Richtung', ways: { down: 'Bis an-Nas', up: 'Bis al-Baqara' }, amount: 'Neues jedes Mal',
    amounts: { 0.25: 'Viertelseite', 0.5: 'Halbe Seite', 1: 'Eine Seite', 2: 'Zwei Seiten' }, days: 'Lerntage', needDay: 'Wähle mindestens einen Tag.', weeks: 'Dauer', weeksN: counted('Woche', 'Wochen'), review: 'Wiederholung vor jedem neuen Teil',
    reviews: { 0: 'Keine Wiederholung', 1: 'Letzter Wird', 3: 'Letzte 3', 5: 'Letzte 5' }, preview: 'Die ersten Tage', sum: counted('Lern-Wird', 'Lern-Wirds'), ends: (day, at) => `Letzter am ${day}: ${at}`, start: 'Plan beginnen', replace: 'Alten Plan ersetzen',
    now: 'Aktueller Plan', done: (n, of) => `${n} von ${of} geschafft`, again: 'Rest neu verteilen', againHint: 'Wähle, was jetzt passt, und beginne. Geschafftes bleibt.', stop: 'Plan beenden', stopAsk: 'Offene Wirds des Plans werden gelöscht. Geschafftes bleibt.', stopYes: 'Ja, beenden',
  },
  guardian: {
    title: 'Nummer der Eltern', hint: 'Mit dieser Nummer öffnen die Eltern „Akademien“ und sehen Anwesenheit, Wirds und die Worte des Lehrers.', none: 'Hinzufügen, damit sie dich begleiten', noneStaff: 'Hinzufügen, damit sie folgen und von Fehltagen erfahren', save: 'Nummer speichern', remove: 'Nummer entfernen',
  },
  child: {
    title: 'Deine Kinder', hint: 'Hier siehst du zu; von dir aus ändert sich nichts.', came: 'Anwesenheit im letzten Monat', week: 'Letzte sieben Tage', azkar: 'Morgen- und Abend-Adhkar vollständig', open: 'App geöffnet', ofWeek: (n) => `${n} von 7`, wirds: 'Wirds', noWirds: 'Gerade kein Wird.',
    done: 'Geschafft', late: 'Noch offen', due: (day) => `Fällig: ${day}`, words: 'Worte des Lehrers', noWords: 'Noch keine Antwort des Lehrers auf eine Rezitation.',
  },
};
