/** The academies' third stage, in French (shape and notes: academyShine.ts). */
import type { AcademyText } from './academy';

const counted = (one: string, many: string) => (n: number, s: string) => `${s} ${n === 1 ? one : many}`;

export const shineFr: AcademyText['shine'] = {
  exams: {
    title: 'Examens de juz', tile: 'Date, jury, certificat', add: 'Fixer un examen', who: 'Qui passe l’examen ?', juz: 'Quel juz ?', juzN: (n) => `Juz ${n}`, day: 'Jour', time: 'Heure', noTime: 'À préciser', committee: 'Jury (facultatif)', save: 'Enregistrer la date',
    coming: 'À venir', past: 'Passés', none: 'Pas encore d’examens.', grade: 'Appréciation', note: 'Le mot du jury (facultatif)', send: 'Enregistrer le résultat', change: 'Modifier le résultat', remove: 'Annuler la date', removeYes: 'Oui, annuler', mine: 'Votre prochain examen', with: (c) => `Jury : ${c}`,
  },
  cert: {
    title: 'Vos certificats', open: 'Certificat', name: 'Certificat de réussite', given: 'L’académie certifie que', givenGirl: 'L’académie certifie que',
    text: (juz, grade) => `a mémorisé le juz ${juz} et réussi son examen. Appréciation : ${grade}.`, textGirl: (juz, grade) => `a mémorisé le juz ${juz} et réussi son examen. Appréciation : ${grade}.`,
    pray: 'Nous demandons à Allah de le compter parmi les gens du Coran.', prayGirl: 'Nous demandons à Allah de la compter parmi les gens du Coran.', number: 'Numéro du certificat', share: 'Partager en image', hint: 'À garder, à imprimer ou à envoyer.',
    none: 'Pas encore de certificat. Le premier vient avec la réussite d’un examen de juz.', some: counted('certificat', 'certificats'),
  },
  honor: { title: 'Tableau d’honneur', hint: 'Ceux qui ont terminé un juz ce mois-ci', pray: 'Qu’Allah les bénisse et les rende utiles.' },
  report: {
    title: 'Rapport mensuel', tile: 'Pour l’académie et chaque élève', month: 'Mois', circle: 'Cercle', all: 'Tous', branch: 'Antenne', students: 'Élèves', came: 'Présence', fresh: 'Pages apprises', review: 'Pages révisées', juz: 'Juz réussis',
    share: 'Partager le rapport en image', each: 'Chaque élève', send: 'Envoyer au tuteur', empty: 'Aucun élève ici.', line: (came, fresh, review) => `Présence ${came}, appris ${fresh}, révisé ${review}`,
    text: (name, month, academy, lines) => `As-salamu alaykum,\nRapport de ${name} pour ${month}, de ${academy} :\n${lines}\nQu’Allah vous récompense pour votre suivi.`,
    lineCame: (n) => `Présence : ${n}`, lineFresh: (n) => `Pages apprises : ${n}`, lineReview: (n) => `Pages révisées : ${n}`, lineAzkar: (n) => `Jours avec les invocations du matin et du soir complètes : ${n}`, lineJuz: (l) => `Réussi : ${l}`, noCame: 'non notée',
  },
  watch: {
    title: 'Suivi des enseignants', sub: 'Qui a besoin d’aide pour répondre', hint: 'Vous seul le voyez, pour aider celui qui a pris du retard.', waiting: counted('attend sa réponse', 'attendent sa réponse'), clear: 'Rien n’attend sa réponse', answers: (n, h) => `${n} réponses ce mois-ci, en ${h} heures en moyenne`,
    came: (n) => `Présences notées ${n} jours ce mois-ci`, seen: (d) => `Vu : ${d}`, never: 'Pas encore connecté', behind: 'En retard', write: 'Écrire', none: 'Pas encore d’enseignants.',
  },
  branches: {
    title: 'Antennes', sub: 'Une académie dans plusieurs villes', hint: 'Choisissez l’antenne de chaque cercle dans « Cercles », puis filtrez le rapport.', add: 'Ajouter une antenne', name: 'Nom de l’antenne', example: 'ex. Antenne de Tanta', city: 'Ville (facultatif)', save: 'Enregistrer l’antenne', remove: 'Supprimer l’antenne',
    removeAsk: 'Ses cercles et ses élèves restent, sans antenne.', removeYes: 'Oui, supprimer', none: 'Aucune antenne. Ajoutez-en si l’académie est en plusieurs lieux.', circles: counted('cercle', 'cercles'), pick: 'Antenne', noBranch: 'Sans antenne',
  },
  log: {
    title: 'Journal', sub: 'Qui a fait quoi, et quand', hint: 'Gardé six mois, vu par le directeur seul.', none: 'Rien pour l’instant.',
    acts: {
      remove: 'A accepté la suppression d’un compte', keep: 'A gardé un compte à supprimer',
      accept: 'A accepté un élève', decline: 'A refusé un élève', addStudent: 'A ajouté un élève', moveStudent: 'A déplacé un élève', dropStudent: 'A retiré un élève', addStaff: 'A ajouté un membre', editStaff: 'A modifié un membre', dropStaff: 'A retiré un membre', stop: 'A suspendu un membre', resume: 'A rétabli un membre',
      addCircle: 'A créé un cercle', editCircle: 'A modifié un cercle', dropCircle: 'A supprimé un cercle', look: 'A modifié la page de l’académie', contest: 'A annoncé ou modifié un concours', results: 'A annoncé des résultats', holiday: 'A ajouté un congé', dropHoliday: 'A supprimé un congé', news: 'A envoyé une annonce', dropNews: 'A supprimé une annonce',
      setExam: 'A fixé un examen', pass: 'A noté une réussite', again: 'A noté un examen à refaire', dropExam: 'A annulé un examen', addBranch: 'A ajouté une antenne', editBranch: 'A modifié une antenne', dropBranch: 'A supprimé une antenne', came: 'A noté les présences', plan: 'A établi un plan', dropPlan: 'A arrêté un plan', other: 'Autre chose',
    },
  },
  cup: {
    title: 'Concours des académies', sub: 'Classé par la participation', how: 'Chaque académie a une part sur cent : combien de jours ses élèves ont ouvert leur académie, en moyenne. Une grande ne dépasse donc pas une petite par son nombre. Il faut au moins cinq élèves.',
    none: 'Pas de concours pour l’instant. Il est annoncé ici et sur le site avant son début.', enter: 'Inscrire mon académie', entered: 'Votre académie participe', leave: 'Se retirer', dates: (a, b) => `du ${a} au ${b}`, entrants: counted('académie participe', 'académies participent'), prize: (w) => `Prix : ${w}`, first: 'Les trois premières',
    share: (n) => `${n} sur 100`, yours: (p, s) => `Votre académie est numéro ${p}, participation ${s} sur 100`, few: 'Elle entre au classement avec cinq élèves.', done: 'Terminé', add: 'Annoncer un concours', name: 'Nom du concours', example: 'ex. Premier concours des académies', prizeAsk: 'Prix (facultatif)', save: 'Annoncer',
    wrong: 'D’une semaine à quatre mois.', end: 'Fixer le résultat', cancel: 'Annuler le concours', sure: 'Appuyez encore pour confirmer',
  },
};
