/**
 * Text of Settings → «الودجتات» (Mohamed, 20 Dec 23:14 and 23:24). fr/de/pt are drafts for the
 * muslim-translator.
 */
import type { Lang, WidgetStyle } from '../domain/types';

export interface WidgetSettingsText {
  readonly title: string;
  readonly preview: string;
  readonly look: string;
  readonly styles: Record<WidgetStyle, string>;
  /** One line under the chips, for the chosen look. */
  readonly styleHint: Record<WidgetStyle, string>;
  readonly opacity: string;
  readonly opacityDown: string;
  readonly opacityUp: string;
  readonly shows: string;
  readonly temp: string;
  /** The weather drawn faintly behind the widgets' content (widget/weatherMark). */
  readonly mark: string;
  readonly seconds: string;
  readonly secondsHint: string;
  readonly azkar: string;
  readonly sunrise: string;
  readonly date: string;
  readonly next: string;
}

export const WIDGET_SETTINGS_TEXT: Record<Lang, WidgetSettingsText> = {
  ar: {
    title: 'أدوات الشاشة الرئيسية',
    preview: 'معاينة الأداة',
    look: 'الشكل',
    styles: { auto: 'تلقائي', base: 'الأساسي', navy: 'كحلي', sky: 'سماوي', dawn: 'فجر', emerald: 'زمردي' },
    styleHint: {
      base: 'الشكل الداكن أو الفاتح لكل الأدوات',
      navy: 'كحلي لكل الأدوات',
      sky: 'سماوي لكل الأدوات',
      dawn: 'فجر لكل الأدوات',
      emerald: 'زمردي لكل الأدوات',
      auto: 'سماوي نهارًا، وفجر عند الفجر والمغرب، ونيلي ليلًا',
    },
    opacity: 'شفافية الخلفية',
    opacityDown: 'خلفية أعتم',
    opacityUp: 'خلفية أشف',
    shows: 'ما يظهر',
    temp: 'درجة الحرارة',
    mark: 'رسم الطقس في الخلفية',
    seconds: 'الثواني في العدّ التنازلي',
    secondsHint: 'بلا ثوانٍ يظهر الباقي بالساعات والدقائق، ويتجدّد كل دقيقة',
    azkar: 'الدرع وأذكار الصباح والمساء',
    sunrise: 'الشروق في المواقيت',
    date: 'التاريخ الهجري والميلادي',
    next: 'وقت الصلاة القادمة والعدّ التنازلي',
  },
  en: {
    title: 'Widgets',
    preview: 'Widget preview',
    look: 'Look',
    styles: { auto: 'Automatic', base: 'Classic', navy: 'Navy', sky: 'Sky', dawn: 'Dawn', emerald: 'Emerald' },
    styleHint: {
      base: 'The dark or light look on every widget',
      navy: 'Navy on every widget',
      sky: 'Sky on every widget',
      dawn: 'Dawn on every widget',
      emerald: 'Emerald on every widget',
      auto: 'Sky by day, dawn at Fajr and Maghrib, indigo at night',
    },
    opacity: 'Background transparency',
    opacityDown: 'More solid',
    opacityUp: 'More see-through',
    shows: 'What shows',
    temp: 'Temperature',
    mark: 'Weather picture in the background',
    seconds: 'Seconds in the countdown',
    secondsHint: 'Without seconds the time left shows in hours and minutes, updated every minute',
    azkar: 'The shield and the morning and evening azkar',
    sunrise: 'Sunrise in the prayer times',
    date: 'Hijri and Gregorian date',
    next: 'Next prayer time and countdown',
  },
  fr: {
    title: 'Widgets',
    preview: 'Aperçu du widget',
    look: 'Apparence',
    styles: { auto: 'Automatique', base: 'Classique', navy: 'Marine', sky: 'Ciel', dawn: 'Aube', emerald: 'Émeraude' },
    styleHint: {
      base: 'L’apparence sombre ou claire sur tous les widgets',
      navy: 'Marine sur tous les widgets',
      sky: 'Ciel sur tous les widgets',
      dawn: 'Aube sur tous les widgets',
      emerald: 'Émeraude sur tous les widgets',
      auto: 'Ciel le jour, aube au Fajr et au Maghrib, indigo la nuit',
    },
    opacity: 'Transparence du fond',
    opacityDown: 'Plus opaque',
    opacityUp: 'Plus transparent',
    shows: 'Ce qui s’affiche',
    temp: 'Température',
    mark: 'Illustration de la météo en arrière-plan',
    seconds: 'Secondes dans le compte à rebours',
    secondsHint: 'Sans les secondes, le temps restant s’affiche en heures et minutes, mis à jour chaque minute',
    azkar: 'Le bouclier et les adhkar du matin et du soir',
    sunrise: 'Le Chourouq dans les horaires',
    date: 'Date hégirienne et grégorienne',
    next: 'Heure de la prochaine prière et compte à rebours',
  },
  de: {
    title: 'Widgets',
    preview: 'Widget-Vorschau',
    look: 'Aussehen',
    styles: { auto: 'Automatisch', base: 'Klassisch', navy: 'Marine', sky: 'Himmel', dawn: 'Morgenröte', emerald: 'Smaragd' },
    styleHint: {
      base: 'Das dunkle oder helle Aussehen auf allen Widgets',
      navy: 'Marine auf allen Widgets',
      sky: 'Himmel auf allen Widgets',
      dawn: 'Morgenröte auf allen Widgets',
      emerald: 'Smaragd auf allen Widgets',
      auto: 'Tagsüber Himmel, Morgenröte zu Fadschr und Maghrib, nachts Indigo',
    },
    opacity: 'Transparenz des Hintergrunds',
    opacityDown: 'Deckender',
    opacityUp: 'Durchsichtiger',
    shows: 'Was angezeigt wird',
    temp: 'Temperatur',
    mark: 'Wetterbild im Hintergrund',
    seconds: 'Sekunden im Countdown',
    secondsHint: 'Ohne Sekunden erscheint die Restzeit in Stunden und Minuten, jede Minute aktualisiert',
    azkar: 'Der Schild und die Morgen- und Abend-Adhkar',
    sunrise: 'Sonnenaufgang in den Gebetszeiten',
    date: 'Hidschri- und gregorianisches Datum',
    next: 'Zeit des nächsten Gebets und Countdown',
  },
  pt: {
    title: 'Widgets',
    preview: 'Pré-visualização do widget',
    look: 'Aspeto',
    styles: { auto: 'Automático', base: 'Clássico', navy: 'Azul-marinho', sky: 'Céu', dawn: 'Alvorada', emerald: 'Esmeralda' },
    styleHint: {
      base: 'O aspeto escuro ou claro em todos os widgets',
      navy: 'Azul-marinho em todos os widgets',
      sky: 'Céu em todos os widgets',
      dawn: 'Alvorada em todos os widgets',
      emerald: 'Esmeralda em todos os widgets',
      auto: 'Céu de dia, alvorada no Fajr e no Maghrib, índigo à noite',
    },
    opacity: 'Transparência do fundo',
    opacityDown: 'Mais opaco',
    opacityUp: 'Mais transparente',
    shows: 'O que aparece',
    temp: 'Temperatura',
    mark: 'Ilustração do tempo ao fundo',
    seconds: 'Segundos na contagem decrescente',
    secondsHint: 'Sem segundos, o tempo restante aparece em horas e minutos, atualizado a cada minuto',
    azkar: 'O escudo e os adhkar da manhã e da tarde',
    sunrise: 'O nascer do sol nos horários',
    date: 'Data hijri e gregoriana',
    next: 'Hora da próxima oração e contagem decrescente',
  },
  ur: {
    title: 'ہوم اسکرین ویجٹس',
    preview: 'ویجٹ کا نمونہ',
    look: 'انداز',
    styles: { auto: 'خودکار', base: 'بنیادی', navy: 'نیوی', sky: 'آسمانی', dawn: 'فجر', emerald: 'زمردی' },
    styleHint: {
      base: 'تمام ویجٹس پر گہرا یا ہلکا انداز',
      navy: 'تمام ویجٹس پر نیوی',
      sky: 'تمام ویجٹس پر آسمانی',
      dawn: 'تمام ویجٹس پر فجر',
      emerald: 'تمام ویجٹس پر زمردی',
      auto: 'دن میں آسمانی، فجر اور مغرب کے وقت فجر، رات کو نیلگوں',
    },
    opacity: 'پس منظر کی شفافیت',
    opacityDown: 'پس منظر گہرا کریں',
    opacityUp: 'پس منظر شفاف کریں',
    shows: 'کیا نظر آئے',
    temp: 'درجۂ حرارت',
    mark: 'پس منظر میں موسم کی تصویر',
    seconds: 'الٹی گنتی میں سیکنڈ',
    secondsHint: 'سیکنڈ کے بغیر باقی وقت گھنٹوں اور منٹوں میں دکھتا ہے اور ہر منٹ تازہ ہوتا ہے',
    azkar: 'ڈھال اور صبح و شام کے اذکار',
    sunrise: 'اوقات میں طلوعِ آفتاب',
    date: 'ہجری اور عیسوی تاریخ',
    next: 'اگلی نماز کا وقت اور الٹی گنتی',
  },
};
