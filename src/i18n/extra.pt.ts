/** Portuguese names for Islamic events, colour themes and places (where Portuguese differs from English). */

/** Event id → Portuguese name (see domain/islamicEvents.ts). */
export const EVENT_NAMES_PT: Readonly<Record<string, string>> = {
  'new-year': 'Ano Novo islâmico',
  'ramadan': 'Primeiro dia do Ramadão',
  'last-ten': 'Últimas dez noites do Ramadão',
  'eid-fitr': 'Eid al-Fitr',
  'first-ten': 'Primeiros dez dias de Dhul-Hijjah',
  'tarwiyah': 'Dia de Tarwiyah',
  'arafah': 'Dia de Arafah',
  'eid-adha': 'Eid al-Adha',
  'tashreeq': 'Dias de Tashriq',
  'fast-arafah': 'Jejum do Dia de Arafah',
  'tasua': 'Jejum de Tasu’a',
  'ashura': 'Jejum de Ashura',
  'six-shawwal': 'Seis dias de jejum em Shawwal',
  'monday': 'Jejum de segunda-feira',
  'kahf': 'Leitura da surata al-Kahf',
  'thursday': 'Jejum de quinta-feira',
  'white-1': 'Jejum dos dias brancos (1.º dia)',
  'white-2': 'Jejum dos dias brancos (2.º dia)',
  'white-3': 'Jejum dos dias brancos (3.º dia)',
};

/** Theme id → Portuguese name (see ui/themes.ts). */
export const THEME_NAMES_PT: Readonly<Record<string, string>> = {
  'emerald': 'Esmeralda',
  'lavender': 'Lavanda',
  'purple': 'Roxo',
  'teal-sand': 'Petróleo e areia',
  'navy-ivory': 'Marinho e marfim',
  'plum-rose': 'Ameixa e rosa',
  'olive-cream': 'Azeitona e creme',
  'terracotta-desert': 'Terracota e deserto',
};

/** Place id → Portuguese name, only where Portuguese differs from the English name (see data/places.ts). */
export const PLACE_NAMES_PT: Readonly<Record<string, string>> = {
  'riyadh': 'Riade (centro)',
  'makkah': 'Meca',
  'madinah': 'Medina',
  'jeddah': 'Jidá',
  'cairo': 'Cairo',
  'giza': 'Gizé',
  'alexandria': 'Alexandria',
  'damietta': 'Damieta',
  'port-said': 'Porto Said',
  'ismailia': 'Ismaília',
  'aswan': 'Assuão',
  'marseille': 'Marselha',
  'strasbourg': 'Estrasburgo',
  'bordeaux': 'Bordéus',
  'berlin': 'Berlim',
  'hamburg': 'Hamburgo',
  'munich': 'Munique',
  'cologne': 'Colónia',
  'frankfurt': 'Francoforte',
  'stuttgart': 'Estugarda',
  'bremen': 'Brema',
  'hanover': 'Hanôver',
  'nuremberg': 'Nuremberga',
  'lisbon': 'Lisboa',
  'setubal': 'Setúbal',
  'evora': 'Évora',
};
