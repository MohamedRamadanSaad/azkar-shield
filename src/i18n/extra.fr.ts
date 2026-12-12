/** French names for Islamic events, colour themes and places (where French differs from English). */

/** Event id → French name (see domain/islamicEvents.ts). */
export const EVENT_NAMES_FR: Readonly<Record<string, string>> = {
  'new-year': 'Nouvel An hégirien',
  'ramadan': 'Premier jour du Ramadan',
  'last-ten': 'Dix dernières nuits du Ramadan',
  'eid-fitr': 'Aïd al-Fitr',
  'first-ten': 'Dix premiers jours de Dhou al-Hijja',
  'tarwiyah': 'Jour de Tarwiya',
  'arafah': 'Jour d’Arafat',
  'eid-adha': 'Aïd al-Adha',
  'tashreeq': 'Jours de Tachriq',
  'fast-arafah': 'Jeûne du jour d’Arafat',
  'tasua': 'Jeûne de Tassou’a',
  'ashura': 'Jeûne d’Achoura',
  'six-shawwal': 'Jeûne des six jours de Chawwal',
  'monday': 'Jeûne du lundi',
  'kahf': 'Lecture de la sourate al-Kahf',
  'thursday': 'Jeûne du jeudi',
  'white-1': 'Jeûne des jours blancs (1er jour)',
  'white-2': 'Jeûne des jours blancs (2e jour)',
  'white-3': 'Jeûne des jours blancs (3e jour)',
};

/** Theme id → French name (see ui/themes.ts). */
export const THEME_NAMES_FR: Readonly<Record<string, string>> = {
  'emerald': 'Émeraude',
  'lavender': 'Lavande',
  'purple': 'Violet',
  'teal-sand': 'Turquoise et sable',
  'navy-ivory': 'Marine et ivoire',
  'plum-rose': 'Prune et rose',
  'olive-cream': 'Olive et crème',
  'terracotta-desert': 'Terracotta et désert',
};

/** Place id → French name, only where French differs from the English name (see data/places.ts). */
export const PLACE_NAMES_FR: Readonly<Record<string, string>> = {
  'riyadh': 'Riyad (centre-ville)',
  'makkah': 'La Mecque',
  'madinah': 'Médine',
  'jeddah': 'Djeddah',
  'taif': 'Taïf',
  'jubail': 'Jubaïl',
  'hail': 'Haïl',
  'tabuk': 'Tabouk',
  'cairo': 'Le Caire',
  'giza': 'Gizeh',
  'alexandria': 'Alexandrie',
  'damietta': 'Damiette',
  'kafr-elsheikh': 'Kafr el-Cheikh',
  'port-said': 'Port-Saïd',
  'ismailia': 'Ismaïlia',
  'beni-suef': 'Beni Souef',
  'minya': 'Minieh',
  'assiut': 'Assiout',
  'luxor': 'Louxor',
  'aswan': 'Assouan',
  'hamburg': 'Hambourg',
  'frankfurt': 'Francfort',
  'bremen': 'Brême',
  'hanover': 'Hanovre',
  'lisbon': 'Lisbonne',
  'setubal': 'Setúbal',
  'evora': 'Évora',
};
