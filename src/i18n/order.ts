/** «ترتيب الأذكار»: the words of the list the user orders, counts and saves (Mohamed, 31 Dec). */
import type { Lang } from '../domain/types';

export interface OrderText {
  readonly save: string;
  readonly askTitle: string;
  readonly askBody: string;
  readonly leave: string;
  readonly stay: string;
  /** Said before and after the gem. */
  readonly tip: readonly [string, string];
  readonly restore: string;
  readonly grip: (title: string) => string;
  readonly less: (title: string) => string;
  readonly moreOf: (title: string) => string;
  readonly times: (n: number, shown: string) => string;
}

export const ORDER_TEXT: Readonly<Record<Lang, OrderText>> = {
  ar: {
    save: 'حفظ', askTitle: 'هل تريد حفظ التغييرات؟', askBody: 'غيّرت في الأذكار ولم تحفظ بعد.', leave: 'خروج بدون حفظ', stay: 'متابعة التعديل',
    tip: ['اسحب المقبض لتنقل الذكر، و', ' تعني أنه من الأساسيات في «مستعجل؟»'], restore: 'استعادة الأصل',
    grip: (t) => `نقل ${t}`, less: (t) => `إنقاص عدد ${t}`, moreOf: (t) => `زيادة عدد ${t}`,
    times: (n, s) => (n === 1 ? 'مرة واحدة' : n === 2 ? 'مرتان' : n % 100 >= 3 && n % 100 <= 10 ? `${s} مرات` : `${s} مرة`),
  },
  en: {
    save: 'Save', askTitle: 'Save your changes?', askBody: 'You changed the azkar and have not saved yet.', leave: 'Leave without saving', stay: 'Keep editing',
    tip: ['Drag the handle to move a dhikr. ', ' marks the essential ones, in «In a hurry?»'], restore: 'Restore',
    grip: (t) => `Move ${t}`, less: (t) => `Fewer of ${t}`, moreOf: (t) => `More of ${t}`,
    times: (n, s) => (n === 1 ? 'Once' : n === 2 ? 'Twice' : `${s} times`),
  },
  fr: {
    save: 'Enregistrer', askTitle: 'Enregistrer les modifications ?', askBody: 'Vous avez modifié les adhkar sans enregistrer.', leave: 'Quitter sans enregistrer', stay: 'Continuer',
    tip: ['Faites glisser la poignée pour déplacer un dhikr. ', ' indique les essentiels, dans « Peu de temps ? »'], restore: 'Rétablir',
    grip: (t) => `Déplacer ${t}`, less: (t) => `Diminuer le nombre de ${t}`, moreOf: (t) => `Augmenter le nombre de ${t}`,
    times: (_n, s) => `${s} fois`,
  },
  de: {
    save: 'Speichern', askTitle: 'Änderungen speichern?', askBody: 'Du hast die Adhkar geändert und noch nicht gespeichert.', leave: 'Ohne Speichern verlassen', stay: 'Weiter bearbeiten',
    tip: ['Ziehe am Griff, um einen Dhikr zu verschieben. ', ' kennzeichnet die wichtigsten, in „Wenig Zeit?“'], restore: 'Zurücksetzen',
    grip: (t) => `${t} verschieben`, less: (t) => `Anzahl von ${t} verringern`, moreOf: (t) => `Anzahl von ${t} erhöhen`,
    times: (_n, s) => `${s}-mal`,
  },
  pt: {
    save: 'Guardar', askTitle: 'Guardar as alterações?', askBody: 'Alterou os adhkar e ainda não guardou.', leave: 'Sair sem guardar', stay: 'Continuar a editar',
    tip: ['Arraste a pega para mover um dhikr. ', ' indica os essenciais, em «Pouco tempo?»'], restore: 'Repor',
    grip: (t) => `Mover ${t}`, less: (t) => `Diminuir o número de ${t}`, moreOf: (t) => `Aumentar o número de ${t}`,
    times: (n, s) => (n === 1 ? `${s} vez` : `${s} vezes`),
  },
  ur: {
    save: 'محفوظ کریں', askTitle: 'کیا تبدیلیاں محفوظ کریں؟', askBody: 'آپ نے اذکار میں تبدیلی کی ہے اور ابھی محفوظ نہیں کی۔', leave: 'محفوظ کیے بغیر نکلیں', stay: 'ترمیم جاری رکھیں',
    tip: ['ذکر کو منتقل کرنے کے لیے ہینڈل کھینچیں۔ ', ' کا مطلب ہے بنیادی اذکار، «جلدی میں ہیں؟» میں'], restore: 'اصل بحال کریں',
    grip: (t) => `${t} منتقل کریں`, less: (t) => `${t} کی تعداد کم کریں`, moreOf: (t) => `${t} کی تعداد بڑھائیں`,
    times: (_n, s) => `${s} بار`,
  },
};
