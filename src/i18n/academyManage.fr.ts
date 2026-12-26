/** Gérer une académie, en français (forme et notes : academyManage.ts). */
import type { AcademyText } from './academy';

const counted = (one: string, many: string) => (n: number, s: string) => `${s} ${n <= 1 ? one : many}`;

export const manageFr: AcademyText['manage'] = {
  kinds: { academy: 'Académie', charity: 'Association', circle: 'Cercle de Coran' },
  kindHints: { academy: 'Plusieurs enseignants et cercles', charity: 'Coran et bonnes œuvres', circle: 'Un cheikh et ses élèves' },
  pages: { web: 'Site', fb: 'Facebook', yt: 'YouTube', ig: 'Instagram', tg: 'Telegram', wa: 'WhatsApp', x: 'X', tt: 'TikTok' },
  members: counted('élève', 'élèves'),
  stars: (n, raters) => `Note ${n} sur 5, ${raters} avis`,
  errors: {
    bad_link_web: 'Le lien du site est incorrect.', bad_link_fb: 'Le lien Facebook est incorrect.', bad_link_yt: 'Le lien YouTube est incorrect.', bad_link_ig: 'Le lien Instagram est incorrect.',
    bad_link_tg: 'Le lien Telegram est incorrect.', bad_link_wa: 'Le numéro ou le lien WhatsApp est incorrect.', bad_link_x: 'Le lien X est incorrect.', bad_link_tt: 'Le lien TikTok est incorrect.',
    bad_meet: 'Le lien de la réunion est incorrect.', bad_logo: 'Cette image n’a pas été acceptée. Choisissez-en une autre.', bad_code: 'Ce code est incorrect, ou son invitation a pris fin.',
    bad_circle: 'Ce cercle ne convient pas à l’élève. Choisissez-en un autre.', bad_perms: 'Choisissez au moins une tâche.', bad_name: 'Écrivez le nom complet en lettres : trois noms.',
    full: 'Le cercle est complet. Choisissez-en un autre ou ajoutez des places.', already: 'Ce numéro est déjà ajouté.', has_students: 'Il a des élèves. Confiez-les d’abord à un autre enseignant.',
  },
  find: {
    search: 'Académie ou ville', filter: 'Filtrer', none: 'Aucune académie ne correspond.', clear: 'Effacer le filtre', kind: 'Type', all: 'Tout', country: 'Pays', members: 'Nombre d’élèves',
    from: (n) => `${n} ou plus`, rating: 'Note', sort: 'Ordre', sorts: { name: 'Nom', members: 'Plus d’élèves', stars: 'Mieux notées' }, show: (n) => `Afficher ${n}`,
    code: 'J’ai un code d’invitation', codeAsk: 'Saisissez le code envoyé par l’enseignant', codeGo: 'Ouvrir le cercle', invited: (circle) => `Invitation : ${circle}`, with: (teacher) => `avec ${teacher}`,
  },
  apply: {
    plus: 'Demander l’adhésion de votre académie', title: 'Demande d’adhésion', step: (n, of) => `Étape ${n} sur ${of}`, kind: 'Qu’inscrivez-vous ?', name: 'Nom',
    names: { academy: 'ex. Académie Al-Furqan', charity: 'ex. Association Al-Birr', circle: 'ex. Cercle de la mosquée An-Nour' }, country: 'Pays', city: 'Ville', boss: 'Nom du directeur', sheikh: 'Nom du cheikh',
    phone: 'Son numéro WhatsApp', phoneWhy: 'Nous vérifions le numéro par un code WhatsApp ; il entre avec ce numéro après l’accord.', phoneOk: 'Numéro vérifié', way: 'Enseignement', ways: { in: 'Sur place', on: 'À distance', both: 'Les deux' },
    links: 'Vos pages (facultatives)', linksHint: 'Touchez celles que vous avez. Le reste n’est montré à personne.', linkOf: (page) => `Lien ou nom ${page}`, color: 'Couleur de la carte',
    preview: 'Voici ce que l’on verra après l’accord. Le logo s’ajoute ensuite.', next: 'Suivant', back: 'Retour', send: 'Envoyer la demande',
    problems: { name: 'Écrivez le nom.', country: 'Choisissez le pays.', city: 'Écrivez la ville.', boss: 'Écrivez le nom.', phone: 'Le numéro est incorrect.' },
    mine: 'Vos demandes', state: { waiting: 'À l’étude', accepted: 'Acceptée', declined: 'Refusée' }, waitingHint: 'Nous l’étudions, puis votre académie apparaît ici et vous la dirigez.', open: 'Ouvrir son espace',
    owner: 'Demandes en attente de votre accord', accept: 'Accepter', decline: 'Refuser', reason: 'La raison, montrée au demandeur (facultatif)', declineYes: 'Envoyer le refus', acceptHint: 'L’accord la crée et fait aussitôt du titulaire du numéro son directeur.',
  },
  panel: {
    students: 'Élèves', circles: 'Cercles', teachers: 'Enseignants', supers: 'Superviseurs', contests: 'Concours', follow: 'Suivi', look: 'Page de l’académie',
    followHint: 'Wirds, récitations, questions', contestsHint: 'Annonce et notes', lookHint: 'Logo, couleur, liens', supersHint: 'Ceux qui vous aident',
    waiting: counted('demande en attente', 'demandes en attente'), circlesN: counted('cercle', 'cercles'), teachersN: counted('enseignant', 'enseignants'), supersN: counted('superviseur', 'superviseurs'),
    noneYet: 'Ajouter', start: 'Préparez votre académie', steps: ['Logo et liens', 'Enseignants', 'Cercles', 'Inviter des élèves'], noRating: 'Pas encore de note',
  },
  staff: {
    add: { teacher: 'Ajouter un enseignant', super: 'Ajouter un superviseur' }, none: { teacher: 'Aucun enseignant pour l’instant.', super: 'Aucun superviseur. Il vous aide dans les tâches que vous choisissez.' },
    name: 'Nom', phone: 'Son numéro WhatsApp', who: 'Enseigne à', whoAll: { all: 'Tous', m: 'Garçons', f: 'Filles' }, perms: 'Ce qu’il peut faire',
    permNames: { academy: 'Page de l’académie', teachers: 'Enseignants', circles: 'Cercles', students: 'Élèves', contests: 'Concours' }, save: 'Enregistrer', invite: 'Lui envoyer l’invitation par WhatsApp',
    inviteText: (name, academy, role, link) => `Assalamou alaykoum ${name},\nNous vous avons ajouté (${role}) à « ${academy} » dans l’application Muslim Shield.\nInstallez-la, puis entrez avec ce numéro dans « Académies » :\n${link}`,
    roles: { teacher: 'enseignant', super: 'superviseur' }, stopped: 'Suspendu', stop: 'Suspendre', stopHint: 'Il n’ouvre rien jusqu’à son retour. Ses élèves restent.', resume: 'Le rétablir',
    move: 'Confier ses élèves et cercles à un autre', remove: 'Retirer de l’académie', removeYes: 'Oui, le retirer',
  },
  circles: {
    add: 'Ajouter un cercle', edit: 'Modifier le cercle', none: 'Aucun cercle pour l’instant.', name: 'Nom du cercle', example: 'ex. Cercle du Fajr', teacher: 'Enseignant', noTeacher: 'Sans enseignant', days: 'Jours', time: 'Heure', noTime: 'Sans heure fixe',
    seats: 'Places', open: 'Illimité', way: 'Lieu', ways: { in: 'Sur place', on: 'À distance' }, meet: 'Lien de réunion (facultatif)', who: 'Pour qui ?', save: 'Enregistrer le cercle', remove: 'Supprimer',
    removeAsk: 'Ses élèves restent avec leur enseignant, et son invitation s’arrête.', removeYes: 'Oui, supprimer', count: (n, of) => (of ? `${n} sur ${of}` : n), invite: 'Inviter des élèves', inviteTitle: 'Invitation au cercle',
    inviteHint: 'Qui ouvre le lien ou scanne le code envoie sa demande directement à ce cercle.', share: 'Partager l’invitation',
    shareText: (circle, academy, link, code) => `Rejoignez ${circle}, ${academy}.\nOuvrez ce lien sur votre téléphone :\n${link}\nOu saisissez le code ${code} dans « Académies » de l’application Muslim Shield.`, mine: 'Mes cercles', yours: 'Votre cercle', enter: 'Rejoindre la réunion',
  },
  students: {
    waiting: 'En attente', all: 'Élèves', noneWaiting: 'Aucune nouvelle demande.', none: 'Aucun élève. Envoyez l’invitation d’un cercle.', checked: 'Numéro vérifié', byCode: (circle) => `invité à ${circle}`, write: 'Écrire', written: (day) => `Contacté : ${day}`,
    writeText: (name, academy) => `Assalamou alaykoum,\nIci l’administration de « ${academy} ». Nous avons reçu la demande de ${name} et souhaitons faire connaissance avant de l’accepter.`,
    accept: 'Accepter', acceptIn: 'Dans quel cercle ?', acceptWith: 'Avec quel enseignant ?', decline: 'Refuser', add: 'Ajouter un élève par numéro', addHint: 'Il entre aussitôt avec son numéro, sans demande.', phone: 'Son numéro ou celui du tuteur',
    guardianOk: 'Son tuteur accepte son inscription', needPlace: 'Ajoutez d’abord un enseignant ou un cercle.', move: 'Changer de cercle', remove: 'Retirer de l’académie', removeYes: 'Oui, le retirer', search: 'Chercher un élève', gender: 'Garçon ou fille ?', direct: 'Avec l’enseignant directement', toCircle: 'Le mettre dans un cercle', toTeacher: 'Changer d’enseignant',
  },
  look: { logo: 'Logo', logoPick: 'Choisir une image', logoChange: 'Changer l’image', logoRemove: 'Retirer', motion: 'Arrière-plan', motions: { stars: 'Étoiles', waves: 'Vagues', light: 'Lumière', still: 'Fixe' }, save: 'Enregistrer', saved: 'Enregistré. Les élèves le voient déjà.' },
  join: {
    send: 'Envoyer la demande', hint: 'Elle arrive à l’administration, qui vous écrit sur WhatsApp puis vous accepte.', waitTitle: 'Votre demande est arrivée', waitBody: 'L’administration vous écrit sur WhatsApp, puis votre académie s’ouvre ici.', office: 'l’administration',
    cardTitle: 'Complétez votre fiche', cardHint: 'Votre classe, ce que vous avez mémorisé et votre compagnon', cardSave: 'Enregistrer la fiche', leave: 'Quitter cette académie', leaveAsk: 'Tout ce que vous y avez est supprimé : wirds, enregistrements et notes. C’est irréversible.', leaveYes: 'Oui, la quitter',
  },
  rate: { title: 'Notez votre académie', hint: 'Votre nom n’est montré à personne, pas même à l’administration.', yours: 'Votre note, modifiable', star: (n) => `${n} sur 5` },
};
