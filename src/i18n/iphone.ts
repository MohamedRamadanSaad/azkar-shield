/**
 * The words only an iPhone shows: what its notifications can and cannot do, said plainly, and «الأذان كمنبّه».
 */
import type { Lang } from '../domain/types';

export interface IphoneWords {
  /** Under the prayers' alerts. */
  readonly limits: string;
  /** The last notification of the schedule. */
  readonly renewTitle: string;
  readonly renewBody: string;
  readonly alarm: { readonly title: string; readonly show: string; readonly hint: string; readonly off: string; readonly stop: string; readonly failed: string };
}

export const IPHONE_TEXT: Readonly<Record<Lang, IphoneWords>> = {
  ar: {
    limits: 'يسمح الآيفون بنحو 30 ثانية من الأذان في التنبيه. اضغط التنبيه لتسمعه كاملًا. وفي الوضع الصامت يظهر التنبيه بلا صوت.',
    renewTitle: 'افتح درع المسلم',
    renewBody: 'لتستمر تنبيهات الأذان في الأيام القادمة',
    alarm: {
      title: 'الأذان كمنبّه',
      show: 'يُسمع حتى في الوضع الصامت',
      hint: 'يرن الأذان كمنبّه الهاتف، في الوضع الصامت ومع «التركيز»، ويقف بضغطة. مدته نحو 30 ثانية.',
      off: 'اسمح للتطبيق بالمنبّهات من إعدادات الهاتف ليعمل هذا',
      stop: 'إيقاف',
      failed: 'تعذّر ضبط المنبّهات على هذا الهاتف، فبقي الأذان تنبيهًا',
    },
  },
  en: {
    limits: 'An iPhone allows about 30 seconds of the adhan in a notification. Tap it to hear the whole adhan. In silent mode it shows without sound.',
    renewTitle: 'Open Muslim Shield',
    renewBody: 'So the adhan alerts go on in the coming days',
    alarm: {
      title: 'The adhan as an alarm',
      show: 'Heard even in silent mode',
      hint: 'The adhan rings like the phone’s own alarm, in silent mode and in Focus, and one tap stops it. It lasts about 30 seconds.',
      off: 'Allow alarms for the app in the phone’s settings for this to work',
      stop: 'Stop',
      failed: 'The alarms could not be set on this phone, so the adhan stays a notification',
    },
  },
  fr: {
    limits: 'L’iPhone permet environ 30 secondes d’adhan dans une notification. Touchez-la pour entendre l’adhan entier. En mode silencieux, elle s’affiche sans son.',
    renewTitle: 'Ouvrez Muslim Shield',
    renewBody: 'Pour que les alertes de l’adhan continuent les prochains jours',
    alarm: {
      title: 'L’adhan comme alarme',
      show: 'Audible même en mode silencieux',
      hint: 'L’adhan sonne comme l’alarme du téléphone, en mode silencieux et en mode Concentration, et s’arrête d’un toucher. Il dure environ 30 secondes.',
      off: 'Autorisez les alarmes pour l’application dans les réglages du téléphone',
      stop: 'Arrêter',
      failed: 'Les alarmes n’ont pas pu être réglées sur ce téléphone : l’adhan reste une notification',
    },
  },
  de: {
    limits: 'Ein iPhone erlaubt etwa 30 Sekunden des Adhans in einer Mitteilung. Tippe darauf, um den ganzen Adhan zu hören. Im Stummmodus erscheint sie ohne Ton.',
    renewTitle: 'Öffne Muslim Shield',
    renewBody: 'Damit die Adhan-Mitteilungen in den nächsten Tagen weitergehen',
    alarm: {
      title: 'Der Adhan als Wecker',
      show: 'Auch im Stummmodus zu hören',
      hint: 'Der Adhan klingelt wie der Wecker des Telefons, auch im Stummmodus und im Fokus, und ein Tippen beendet ihn. Er dauert etwa 30 Sekunden.',
      off: 'Erlaube der App Wecker in den Einstellungen des Telefons',
      stop: 'Beenden',
      failed: 'Die Wecker konnten auf diesem Telefon nicht gestellt werden, der Adhan bleibt eine Mitteilung',
    },
  },
  pt: {
    limits: 'O iPhone permite cerca de 30 segundos do adhan numa notificação. Toque nela para ouvir o adhan inteiro. No modo silencioso, ela aparece sem som.',
    renewTitle: 'Abra o Muslim Shield',
    renewBody: 'Para que os alertas do adhan continuem nos próximos dias',
    alarm: {
      title: 'O adhan como alarme',
      show: 'Ouvido mesmo no modo silencioso',
      hint: 'O adhan toca como o alarme do telefone, no modo silencioso e no modo Foco, e para com um toque. Dura cerca de 30 segundos.',
      off: 'Permita alarmes para o aplicativo nos ajustes do telefone para isto funcionar',
      stop: 'Parar',
      failed: 'Não foi possível definir os alarmes neste telefone, e o adhan continua como notificação',
    },
  },
  ur: {
    limits: 'آئی فون اطلاع میں اذان کے تقریباً 30 سیکنڈ کی اجازت دیتا ہے۔ پوری اذان سننے کے لیے اطلاع کو دبائیں۔ خاموش موڈ میں اطلاع بغیر آواز کے آتی ہے۔',
    renewTitle: 'درع المسلم کھولیں',
    renewBody: 'تاکہ اگلے دنوں میں اذان کی اطلاعات جاری رہیں',
    alarm: {
      title: 'اذان بطور الارم',
      show: 'خاموش موڈ میں بھی سنائی دے',
      hint: 'اذان فون کے الارم کی طرح بجتی ہے، خاموش موڈ اور فوکس میں بھی، اور ایک بار دبانے سے رک جاتی ہے۔ اس کا دورانیہ تقریباً 30 سیکنڈ ہے۔',
      off: 'اس کے لیے فون کی ترتیبات میں ایپ کو الارم کی اجازت دیں',
      stop: 'روکیں',
      failed: 'اس فون پر الارم نہیں لگ سکے، اس لیے اذان اطلاع ہی رہے گی',
    },
  },
};
