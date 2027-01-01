/** The words of «الإعلانات والزينة» in the app. What is written in the moving words comes from the site. */
import type { Lang } from '../domain/types';

export interface DecorText {
  /** In Settings. */
  readonly title: string;
  readonly hint: string;
  /** The lantern, to a screen reader. */
  readonly lantern: string;
  readonly close: string;
  readonly trialOn: string;
  readonly trialOff: string;
}
export const DECOR_TEXT: Readonly<Record<Lang, DecorText>> = {
  ar: { title: 'زينة المناسبات', hint: 'زينة رمضان والعيد أعلى الصفحات، وتظهر في وقتها فقط.', lantern: 'الفانوس، اضغط لعرض الاحتفال', close: 'إغلاق الاحتفال', trialOn: 'اعرض زينة رمضان الآن', trialOff: 'أخفِ زينة التجربة' },
  en: { title: 'Occasion decorations', hint: 'Ramadan and Eid decorations at the top of the pages, only in their time.', lantern: 'The lantern, press for the celebration', close: 'Close the celebration', trialOn: 'Show the Ramadan decoration now', trialOff: 'Hide the trial decoration' },
  fr: { title: 'Décorations des fêtes', hint: 'Décorations du Ramadan et de l’Aïd en haut des pages, seulement en leur temps.', lantern: 'La lanterne, appuyez pour la fête', close: 'Fermer la fête', trialOn: 'Afficher la décoration du Ramadan', trialOff: 'Masquer la décoration d’essai' },
  de: { title: 'Festschmuck', hint: 'Schmuck zu Ramadan und zum Id-Fest oben auf den Seiten, nur zu seiner Zeit.', lantern: 'Die Laterne, für das Fest antippen', close: 'Fest schließen', trialOn: 'Ramadan-Schmuck jetzt zeigen', trialOff: 'Probeschmuck ausblenden' },
  pt: { title: 'Decorações das festas', hint: 'Decorações do Ramadão e do Eid no topo das páginas, só no seu tempo.', lantern: 'A lanterna, toque para a celebração', close: 'Fechar a celebração', trialOn: 'Mostrar já a decoração do Ramadão', trialOff: 'Ocultar a decoração de teste' },
  ur: { title: 'مواقع کی سجاوٹ', hint: 'رمضان اور عید کی سجاوٹ صفحات کے اوپر، صرف اپنے وقت پر۔', lantern: 'فانوس، جشن کے لیے دبائیں', close: 'جشن بند کریں', trialOn: 'رمضان کی سجاوٹ ابھی دکھائیں', trialOff: 'آزمائشی سجاوٹ چھپائیں' },
};
