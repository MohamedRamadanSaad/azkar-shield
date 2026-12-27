/** The academies' third stage, in German (shape and notes: academyShine.ts). */
import type { AcademyText } from './academy';

const counted = (one: string, many: string) => (n: number, s: string) => `${s} ${n === 1 ? one : many}`;

export const shineDe: AcademyText['shine'] = {
  exams: {
    title: 'Dschuz-Prüfungen', tile: 'Termin, Jury, Urkunde', add: 'Prüfung ansetzen', who: 'Wer wird geprüft?', juz: 'In welchem Dschuz?', juzN: (n) => `Dschuz ${n}`, day: 'Tag', time: 'Uhrzeit', noTime: 'Noch offen', committee: 'Jury (freiwillig)', save: 'Termin speichern',
    coming: 'Kommende', past: 'Abgelegt', none: 'Noch keine Prüfungen.', grade: 'Bewertung', note: 'Worte der Jury (freiwillig)', send: 'Ergebnis speichern', change: 'Ergebnis ändern', remove: 'Termin absagen', removeYes: 'Ja, absagen', mine: 'Deine nächste Prüfung', with: (c) => `Jury: ${c}`,
  },
  cert: {
    title: 'Deine Urkunden', open: 'Urkunde', name: 'Urkunde', given: 'Die Akademie bestätigt:', givenGirl: 'Die Akademie bestätigt:',
    text: (juz, grade) => `hat Dschuz ${juz} auswendig gelernt und die Prüfung bestanden. Bewertung: ${grade}.`, textGirl: (juz, grade) => `hat Dschuz ${juz} auswendig gelernt und die Prüfung bestanden. Bewertung: ${grade}.`,
    pray: 'Wir bitten Allah, ihn zu den Leuten des Koran zu zählen.', prayGirl: 'Wir bitten Allah, sie zu den Leuten des Koran zu zählen.', number: 'Nummer der Urkunde', share: 'Als Bild teilen', hint: 'Zum Behalten, Drucken oder Senden.',
    none: 'Noch keine Urkunde. Die erste kommt mit der ersten bestandenen Prüfung.', some: counted('Urkunde', 'Urkunden'),
  },
  honor: { title: 'Ehrentafel', hint: 'Wer diesen Monat einen Dschuz beendet hat', pray: 'Möge Allah sie segnen und nützlich machen.' },
  report: {
    title: 'Bericht', tile: 'Monatlich, auch je Schüler', month: 'Monat', circle: 'Kreis', all: 'Alle', branch: 'Zweigstelle', students: 'Schüler', came: 'Anwesend', fresh: 'Seiten gelernt', review: 'Seiten wiederholt', juz: 'Bestandene Dschuz',
    share: 'Bericht als Bild teilen', each: 'Jeder Schüler', send: 'An die Eltern senden', empty: 'Keine Schüler in dieser Auswahl.', line: (came, fresh, review) => `Anwesend ${came}, gelernt ${fresh}, wiederholt ${review}`,
    text: (name, month, academy, lines) => `As-salamu alaykum,\nBericht über ${name} für ${month}, von ${academy}:\n${lines}\nMöge Allah euch für eure Begleitung belohnen.`,
    lineCame: (n) => `Anwesend: ${n}`, lineFresh: (n) => `Gelernte Seiten: ${n}`, lineReview: (n) => `Wiederholte Seiten: ${n}`, lineAzkar: (n) => `Tage mit vollständigen Morgen- und Abend-Adhkar: ${n}`, lineJuz: (l) => `Bestanden: ${l}`, noCame: 'nicht eingetragen',
  },
  watch: {
    title: 'Lehrer im Blick', sub: 'Wer Hilfe beim Antworten braucht', hint: 'Nur du siehst das, um zu helfen, wo etwas liegen bleibt.', waiting: counted('wartet auf Antwort', 'warten auf Antwort'), clear: 'Nichts wartet auf Antwort', answers: (n, h) => `${n} Antworten im Monat, im Schnitt nach ${h} Stunden`,
    came: (n) => `Anwesenheit an ${n} Tagen im Monat eingetragen`, seen: (d) => `Zuletzt da: ${d}`, never: 'Noch nicht angemeldet', behind: 'Im Rückstand', write: 'Schreiben', none: 'Noch keine Lehrer.',
  },
  branches: {
    title: 'Zweigstellen', sub: 'Eine Akademie in mehreren Städten', hint: 'Wähle unter „Kreise“ die Zweigstelle jedes Kreises, dann filtere den Bericht danach.', add: 'Zweigstelle hinzufügen', name: 'Name der Zweigstelle', example: 'z. B. Zweigstelle Tanta', city: 'Stadt (freiwillig)', save: 'Zweigstelle speichern', remove: 'Zweigstelle löschen',
    removeAsk: 'Ihre Kreise und Schüler bleiben, ohne Zweigstelle.', removeYes: 'Ja, löschen', none: 'Keine Zweigstellen. Füge sie hinzu, wenn die Akademie mehrere Orte hat.', circles: counted('Kreis', 'Kreise'), pick: 'Zweigstelle', noBranch: 'Ohne Zweigstelle',
  },
  log: {
    title: 'Protokoll', sub: 'Wer was wann getan hat', hint: 'Sechs Monate aufbewahrt, nur für die Leitung.', none: 'Noch nichts.',
    acts: {
      remove: 'Löschung eines Kontos zugestimmt', keep: 'Konto trotz Löschantrag behalten',
      accept: 'Schüler aufgenommen', decline: 'Schüler abgelehnt', addStudent: 'Schüler hinzugefügt', moveStudent: 'Schüler verschoben', dropStudent: 'Schüler entfernt', addStaff: 'Mitarbeiter hinzugefügt', editStaff: 'Mitarbeiter geändert', dropStaff: 'Mitarbeiter entfernt', stop: 'Mitarbeiter pausiert', resume: 'Mitarbeiter zurückgeholt',
      addCircle: 'Kreis erstellt', editCircle: 'Kreis geändert', dropCircle: 'Kreis gelöscht', look: 'Seite der Akademie geändert', contest: 'Wettbewerb angekündigt oder geändert', results: 'Ergebnisse verkündet', holiday: 'Ferien hinzugefügt', dropHoliday: 'Ferien gelöscht', news: 'Mitteilung gesendet', dropNews: 'Mitteilung gelöscht',
      setExam: 'Prüfung angesetzt', pass: 'Bestandene Prüfung eingetragen', again: 'Prüfung zum Wiederholen eingetragen', dropExam: 'Prüfung abgesagt', addBranch: 'Zweigstelle hinzugefügt', editBranch: 'Zweigstelle geändert', dropBranch: 'Zweigstelle gelöscht', came: 'Anwesenheit eingetragen', plan: 'Lernplan erstellt', dropPlan: 'Lernplan beendet', other: 'Etwas anderes',
    },
  },
  cup: {
    title: 'Wettbewerb der Akademien', sub: 'Nach Teilnahme der Schüler', how: 'Jede Akademie hat einen Anteil von hundert: an wie vielen Tagen ihre Schüler die Akademie im Schnitt geöffnet haben. So überholt eine große die kleine nicht durch ihre Zahl. Mindestens fünf Schüler sind nötig.',
    none: 'Zurzeit kein Wettbewerb. Er wird hier und auf der Website vor Beginn angekündigt.', enter: 'Meine Akademie anmelden', entered: 'Deine Akademie ist dabei', leave: 'Zurückziehen', dates: (a, b) => `${a} bis ${b}`, entrants: counted('Akademie nimmt teil', 'Akademien nehmen teil'), prize: (w) => `Preis: ${w}`, first: 'Die ersten drei',
    share: (n) => `${n} von 100`, yours: (p, s) => `Deine Akademie ist auf Platz ${p}, Teilnahme ${s} von 100`, few: 'Ab fünf Schülern steht sie in der Rangliste.', done: 'Beendet', add: 'Wettbewerb ankündigen', name: 'Name des Wettbewerbs', example: 'z. B. Erster Wettbewerb der Akademien', prizeAsk: 'Preis (freiwillig)', save: 'Ankündigen',
    wrong: 'Eine Woche bis vier Monate.', end: 'Ergebnis festlegen', cancel: 'Wettbewerb absagen', sure: 'Zum Bestätigen noch einmal tippen',
  },
};
