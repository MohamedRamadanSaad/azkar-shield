/** Eine Akademie führen, auf Deutsch (Form und Hinweise: academyManage.ts). Anrede: du. */
import type { AcademyText } from './academy';

const counted = (one: string, many: string) => (n: number, s: string) => `${s} ${n === 1 ? one : many}`;

export const manageDe: AcademyText['manage'] = {
  kinds: { academy: 'Akademie', charity: 'Wohltätiger Verein', circle: 'Koran-Kreis' },
  kindHints: { academy: 'Viele Lehrer und Kreise', charity: 'Koranunterricht und gute Werke', circle: 'Ein Scheich und seine Schüler' },
  pages: { web: 'Website', fb: 'Facebook', yt: 'YouTube', ig: 'Instagram', tg: 'Telegram', wa: 'WhatsApp', x: 'X', tt: 'TikTok' },
  members: counted('Schüler', 'Schüler'),
  stars: (n, raters) => `Bewertung ${n} von 5, ${raters} Stimmen`,
  errors: {
    bad_link_web: 'Der Link zur Website stimmt nicht.', bad_link_fb: 'Der Facebook-Link stimmt nicht.', bad_link_yt: 'Der YouTube-Link stimmt nicht.', bad_link_ig: 'Der Instagram-Link stimmt nicht.',
    bad_link_tg: 'Der Telegram-Link stimmt nicht.', bad_link_wa: 'Die WhatsApp-Nummer oder ihr Link stimmt nicht.', bad_link_x: 'Der X-Link stimmt nicht.', bad_link_tt: 'Der TikTok-Link stimmt nicht.',
    bad_meet: 'Der Link zum Treffen stimmt nicht.', bad_logo: 'Dieses Bild wurde nicht angenommen. Wähle ein anderes.', bad_code: 'Dieser Code stimmt nicht, oder die Einladung ist beendet.',
    bad_circle: 'Dieser Kreis passt nicht zum Schüler. Wähle einen anderen.', bad_perms: 'Wähle mindestens eine Aufgabe.', bad_name: 'Schreib den vollen Namen in Buchstaben: drei Namen.',
    full: 'Der Kreis ist voll. Wähle einen anderen oder erhöhe die Plätze.', already: 'Diese Nummer ist schon eingetragen.', has_students: 'Er hat Schüler. Gib sie zuerst einem anderen Lehrer.',
  },
  find: {
    search: 'Akademie oder Stadt', filter: 'Filtern', none: 'Keine Akademie passt dazu.', clear: 'Filter löschen', kind: 'Art', all: 'Alle', country: 'Land', members: 'Zahl der Schüler',
    from: (n) => `ab ${n}`, rating: 'Bewertung', sort: 'Reihenfolge', sorts: { name: 'Name', members: 'Meiste Schüler', stars: 'Beste Bewertung' }, show: (n) => `${n} zeigen`,
    code: 'Ich habe einen Einladungscode', codeAsk: 'Gib den Code ein, den dir der Lehrer geschickt hat', codeGo: 'Kreis öffnen', invited: (circle) => `Einladung: ${circle}`, with: (teacher) => `mit ${teacher}`,
  },
  apply: {
    plus: 'Deine Akademie anmelden', title: 'Antrag auf Aufnahme', step: (n, of) => `Schritt ${n} von ${of}`, kind: 'Was meldest du an?', name: 'Name',
    names: { academy: 'z. B. Al-Furqan-Akademie', charity: 'z. B. Verein Al-Birr', circle: 'z. B. Kreis der Nur-Moschee' }, country: 'Land', city: 'Stadt', boss: 'Name des Leiters', sheikh: 'Name des Scheichs',
    phone: 'Seine WhatsApp-Nummer', phoneWhy: 'Wir prüfen die Nummer mit einem WhatsApp-Code; nach der Zusage meldet er sich damit an.', phoneOk: 'Geprüfte Nummer', way: 'Unterricht', ways: { in: 'Vor Ort', on: 'Online', both: 'Beides' },
    links: 'Eure Seiten (alle freiwillig)', linksHint: 'Tippe an, was ihr habt. Der Rest wird niemandem gezeigt.', linkOf: (page) => `${page}: Link oder Name`, color: 'Farbe der Karte',
    preview: 'So sieht man sie nach der Zusage. Das Logo fügst du danach hinzu.', next: 'Weiter', back: 'Zurück', send: 'Antrag senden',
    problems: { name: 'Schreib den Namen.', country: 'Wähle das Land.', city: 'Schreib die Stadt.', boss: 'Schreib den Namen.', phone: 'Die Telefonnummer stimmt nicht.' },
    mine: 'Deine Anträge', state: { waiting: 'In Prüfung', accepted: 'Angenommen', declined: 'Abgelehnt' }, waitingHint: 'Wir prüfen ihn, dann erscheint deine Akademie hier und du leitest sie.', open: 'Verwaltung öffnen',
    owner: 'Anträge, die auf dich warten', accept: 'Annehmen', decline: 'Ablehnen', reason: 'Der Grund, für den Antragsteller sichtbar (freiwillig)', declineYes: 'Ablehnung senden', acceptHint: 'Die Zusage legt sie an und macht den Inhaber der Nummer sofort zum Leiter.',
  },
  panel: {
    students: 'Schüler', circles: 'Kreise', teachers: 'Lehrer', supers: 'Betreuer', contests: 'Wettbewerbe', follow: 'Begleitung', look: 'Seite der Akademie',
    followHint: 'Wirds, Vorträge, Fragen', contestsHint: 'Ankündigen und bewerten', lookHint: 'Logo, Farbe, Links', supersHint: 'Wer dir hilft',
    waiting: counted('Antrag wartet', 'Anträge warten'), circlesN: counted('Kreis', 'Kreise'), teachersN: counted('Lehrer', 'Lehrer'), supersN: counted('Betreuer', 'Betreuer'),
    noneYet: 'Jetzt hinzufügen', start: 'Richte deine Akademie ein', steps: ['Logo und Links', 'Lehrer', 'Kreise', 'Schüler einladen'], noRating: 'Noch keine Bewertung',
  },
  staff: {
    add: { teacher: 'Lehrer hinzufügen', super: 'Betreuer hinzufügen' }, none: { teacher: 'Noch kein Lehrer.', super: 'Noch kein Betreuer. Er hilft dir bei den Aufgaben, die du wählst.' },
    name: 'Name', phone: 'Seine WhatsApp-Nummer', who: 'Unterrichtet', whoAll: { all: 'Alle', m: 'Jungen', f: 'Mädchen' }, perms: 'Was er darf',
    permNames: { academy: 'Seite der Akademie', teachers: 'Lehrer', circles: 'Kreise', students: 'Schüler', contests: 'Wettbewerbe' }, save: 'Speichern', invite: 'Einladung per WhatsApp senden',
    inviteText: (name, academy, role, link) => `Assalamu alaikum ${name},\nwir haben dich (${role}) bei „${academy}“ in der App Muslim Shield eingetragen.\nInstalliere die App und melde dich mit dieser Nummer unter „Akademien“ an:\n${link}`,
    roles: { teacher: 'Lehrer', super: 'Betreuer' }, stopped: 'Pausiert', stop: 'Vorerst pausieren', stopHint: 'Er öffnet nichts, bis du ihn zurückholst. Seine Schüler bleiben.', resume: 'Zurückholen',
    move: 'Seine Schüler und Kreise einem anderen geben', remove: 'Aus der Akademie entfernen', removeYes: 'Ja, entfernen',
  },
  circles: {
    add: 'Kreis hinzufügen', edit: 'Kreis ändern', none: 'Noch kein Kreis.', name: 'Name des Kreises', example: 'z. B. Fadschr-Kreis', teacher: 'Lehrer', noTeacher: 'Noch ohne Lehrer', days: 'Tage', time: 'Uhrzeit', noTime: 'Ohne feste Zeit',
    seats: 'Plätze', open: 'Offen', way: 'Ort', ways: { in: 'Vor Ort', on: 'Online' }, meet: 'Link zum Treffen (freiwillig)', who: 'Für wen?', save: 'Kreis speichern', remove: 'Löschen',
    removeAsk: 'Seine Schüler bleiben bei ihrem Lehrer, und die Einladung endet.', removeYes: 'Ja, löschen', count: (n, of) => (of ? `${n} von ${of}` : n), invite: 'Schüler einladen', inviteTitle: 'Einladung zum Kreis',
    inviteHint: 'Wer den Link öffnet oder den Code scannt, stellt den Antrag direkt an diesen Kreis.', share: 'Einladung teilen',
    shareText: (circle, academy, link, code) => `Komm zu ${circle}, ${academy}.\nÖffne diesen Link auf dem Handy:\n${link}\nOder gib den Code ${code} unter „Akademien“ in der App Muslim Shield ein.`, mine: 'Meine Kreise', yours: 'Dein Kreis', enter: 'Zum Treffen',
  },
  students: {
    waiting: 'Wartend', all: 'Schüler', noneWaiting: 'Keine neuen Anträge.', none: 'Noch keine Schüler. Verschicke die Einladung eines Kreises.', checked: 'Geprüfte Nummer', byCode: (circle) => `eingeladen zu ${circle}`, write: 'Schreiben', written: (day) => `Angeschrieben: ${day}`,
    writeText: (name, academy) => `Assalamu alaikum,\nhier ist die Leitung von „${academy}“. Wir haben den Antrag von ${name} erhalten und möchten euch vor der Aufnahme kennenlernen.`,
    accept: 'Annehmen', acceptIn: 'In welchen Kreis?', acceptWith: 'Zu welchem Lehrer?', decline: 'Ablehnen', add: 'Schüler per Nummer eintragen', addHint: 'Er kommt mit seiner Nummer sofort hinein, ohne Antrag.', phone: 'Seine Nummer oder die des Vormunds',
    guardianOk: 'Sein Vormund stimmt der Teilnahme zu', needPlace: 'Füge zuerst einen Lehrer oder Kreis hinzu.', move: 'In einen anderen Kreis', remove: 'Aus der Akademie entfernen', removeYes: 'Ja, entfernen', search: 'Schüler suchen', gender: 'Junge oder Mädchen?', direct: 'Direkt beim Lehrer', toCircle: 'In einen Kreis setzen', toTeacher: 'Zu einem anderen Lehrer',
  },
  look: { logo: 'Logo', logoPick: 'Bild wählen', logoChange: 'Bild ändern', logoRemove: 'Entfernen', motion: 'Hintergrund', motions: { stars: 'Sterne', waves: 'Wellen', light: 'Licht', still: 'Ruhig' }, save: 'Speichern', saved: 'Gespeichert. Die Schüler sehen es schon.' },
  join: {
    send: 'Antrag senden', hint: 'Er geht an die Leitung; sie schreibt dir auf WhatsApp und nimmt dich dann auf.', waitTitle: 'Dein Antrag ist da', waitBody: 'Die Leitung schreibt dir auf WhatsApp, dann öffnet sich deine Akademie hier.', office: 'die Leitung',
    cardTitle: 'Vervollständige deine Karte', cardHint: 'Deine Klasse, was du auswendig kannst und dein Gefährte', cardSave: 'Karte speichern', leave: 'Diese Akademie verlassen', leaveAsk: 'Alles von dir dort wird gelöscht: Wirds, Aufnahmen und Noten. Das ist endgültig.', leaveYes: 'Ja, verlassen',
  },
  rate: { title: 'Bewerte deine Akademie', hint: 'Dein Name wird niemandem gezeigt, auch nicht der Leitung.', yours: 'Deine Bewertung, änderbar', star: (n) => `${n} von 5` },
};
