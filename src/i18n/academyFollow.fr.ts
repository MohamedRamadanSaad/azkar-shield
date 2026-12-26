/** Following the students, in French (shape and notes: academyFollow.ts). */
import type { AcademyText } from './academy';

const counted = (one: string, many: string) => (n: number, s: string) => `${s} ${n === 1 ? one : many}`;

export const followFr: AcademyText['follow'] = {
  came: {
    title: 'Présences', before: 'Jour précédent', after: 'Jour suivant', sub: 'Qui est venu aujourd’hui', hint: 'Tous sont présents jusqu’à ce que vous touchiez. Chaque appui passe à l’état suivant.', states: { here: 'Présent', late: 'En retard', away: 'Absent', excused: 'Excusé' }, girls: { here: 'Présente', late: 'En retard', away: 'Absente', excused: 'Excusée' },
    circle: 'Quel cercle ?', noCircle: 'Sans cercle', nobody: 'Pas encore d’élèves dans ce cercle.', holiday: (name) => `Congé : ${name}`, save: 'Enregistrer les présences', saved: 'Présences enregistrées', run: counted('absence', 'absences de suite'),
    absent: 'Absents', tell: 'Prévenir la famille',
    tellText: (name, circle, academy) => `As-salamu alaykum,\nNous n’avons pas vu ${name} aujourd’hui : ${circle}, ${academy}.\nNous espérons que tout va bien, et à la prochaine fois, in cha Allah.`,
    mine: 'Vos présences', month: (here, of) => `${here} sur ${of} ce dernier mois`, none: 'Aucune présence notée pour l’instant.',
  },
  lost: {
    title: 'Ceux qui s’éloignent', hint: 'Deux absences de suite, un wird laissé une semaine, ou une semaine sans ouvrir l’application.', none: 'Personne ne s’éloigne, al-hamdu lillah.',
    why: { away: 'Absences répétées', wird: 'Un wird laissé depuis une semaine', open: 'Une semaine sans ouvrir l’application' }, write: 'Prendre des nouvelles',
    text: (name, academy) => `As-salamu alaykum,\nIci ${academy}. ${name} nous a manqué ces derniers jours et nous espérons que vous allez tous bien. Sa place est gardée, et nous serons heureux de le revoir.`,
    girlText: (name, academy) => `As-salamu alaykum,\nIci ${academy}. ${name} nous a manqué ces derniers jours et nous espérons que vous allez tous bien. Sa place est gardée, et nous serons heureux de la revoir.`,
  },
  table: {
    title: 'Horaires et congés', none: 'Aucun cercle n’a encore de jours. Choisissez-les dans « Cercles ».', off: 'Prochains congés', noOff: 'Aucun congé à venir.', add: 'Ajouter un congé', name: 'Nom du congé', example: 'ex. Congé de l’Aïd',
    from: 'Premier jour', to: 'Dernier jour', save: 'Enregistrer le congé', remove: 'Supprimer', removeYes: 'Oui, supprimer', hint: 'Pendant un congé, pas de rappel du cercle, et les nouveaux plans n’y placent aucun wird.',
    wrong: 'Le dernier jour ne peut pas précéder le premier, et un congé dure 90 jours au plus.', span: (from, to) => `du ${from} au ${to}`, remind: 'Me rappeler le cercle', remindHint: 'Une demi-heure avant', next: (when) => `Prochain cercle : ${when}`,
  },
  news: {
    title: 'Annonces', add: 'Nouvelle annonce', to: 'Pour qui ?', all: 'Toute l’académie', name: 'Titre', example: 'ex. Contrôle du juz Amma jeudi', body: 'Détails (facultatif)', send: 'Envoyer l’annonce', none: 'Pas encore d’annonces.',
    read: (n, of) => `Lue par ${n} sur ${of}`, remove: 'Supprimer', removeYes: 'Oui, supprimer', fresh: counted('nouvelle annonce', 'nouvelles annonces'), hint: 'Les élèves la voient sur leur page, et les parents aussi.',
  },
  plan: {
    title: 'Plan de mémorisation', row: 'L’application répartit mémorisation et révision sur les jours', from: 'Commence à', way: 'Sens', ways: { down: 'Vers an-Nas', up: 'Vers al-Baqara' }, amount: 'Nouveau à chaque fois',
    amounts: { 0.25: 'Quart de page', 0.5: 'Demi-page', 1: 'Une page', 2: 'Deux pages' }, days: 'Jours de mémorisation', needDay: 'Choisissez au moins un jour.', weeks: 'Durée', weeksN: counted('semaine', 'semaines'), review: 'Révision avant chaque nouvelle part',
    reviews: { 0: 'Sans révision', 1: 'Dernier wird', 3: '3 derniers wirds', 5: '5 derniers wirds' }, preview: 'Les premiers jours', sum: counted('wird de mémorisation', 'wirds de mémorisation'), ends: (day, at) => `Le dernier, ${day} : ${at}`, start: 'Commencer le plan', replace: 'Remplacer l’ancien plan',
    now: 'Plan actuel', done: (n, of) => `${n} sur ${of} faits`, again: 'Répartir le reste à nouveau', againHint: 'Choisissez ce qui lui convient maintenant, puis commencez. Ce qui est fait reste.', stop: 'Arrêter le plan', stopAsk: 'Les wirds du plan non faits sont supprimés. Ce qui est fait reste.', stopYes: 'Oui, l’arrêter',
  },
  guardian: {
    title: 'Numéro du tuteur', hint: 'Le tuteur ouvre « Académies » avec ce numéro et voit les présences, les wirds et les mots du cheikh.', none: 'Ajoutez-le pour qu’il suive avec vous', noneStaff: 'Ajoutez-le pour qu’il suive et soit prévenu d’une absence', save: 'Enregistrer le numéro', remove: 'Retirer le numéro',
  },
  child: {
    title: 'Vos enfants', hint: 'Ici vous suivez ; rien ne change de votre côté.', came: 'Présences du dernier mois', week: 'Sept derniers jours', azkar: 'Invocations du matin et du soir complètes', open: 'Application ouverte', ofWeek: (n) => `${n} sur 7`, wirds: 'Wirds', noWirds: 'Aucun wird pour l’instant.',
    done: 'Fait', late: 'Pas encore fait', due: (day) => `Pour ${day}`, words: 'Les mots du cheikh', noWords: 'Pas encore de réponse du cheikh à une récitation.',
  },
};
