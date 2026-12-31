import type { FocusMode } from '../domain/focus';
import type { Lang } from '../domain/types';

export interface FocusText {
  readonly tab: string;
  readonly lead: string;
  readonly open: string;
  readonly close: string;
  readonly tryIt: string;
  readonly modes: Readonly<Record<FocusMode, readonly [name: string, what: string]>>;
}

export const FOCUS_TEXT: Readonly<Record<Lang, FocusText>> = {
  ar: {
    tab: 'وضع التركيز', lead: 'تظلم الشاشة إلا الذكر وزر العد. يفتحه زر اللمبة تحت البطاقة.', open: 'افتح وضع التركيز', close: 'اخرج من وضع التركيز', tryIt: 'جرّبه الآن',
    modes: { light: ['انسحاب الضوء', 'ينسحب الضوء إلى اللمبة ويكبر الذكر'], curtain: ['ستارة الليل', 'ينزل الظلام من أعلى كستارة'], lantern: ['القنديل', 'ظلام دافئ، والذكر بلون الضوء'] },
  },
  en: {
    tab: 'Focus', lead: 'The screen goes dark, all but the dhikr and the counter. The lamp button under the card opens it.', open: 'Open focus mode', close: 'Leave focus mode', tryIt: 'Try it now',
    modes: { light: ['Withdrawing light', 'The light draws back to the lamp and the dhikr grows'], curtain: ['Night curtain', 'The dark comes down like a curtain'], lantern: ['Lantern', 'A warm dark, and the dhikr in the lamp’s light'] },
  },
  ur: {
    tab: 'یکسوئی', lead: 'ذکر اور گنتی کے بٹن کے سوا اسکرین تاریک ہو جاتی ہے۔ کارڈ کے نیچے لیمپ کا بٹن اسے کھولتا ہے۔', open: 'یکسوئی کا انداز کھولیں', close: 'یکسوئی کے انداز سے نکلیں', tryIt: 'ابھی آزمائیں',
    modes: { light: ['سمٹتی روشنی', 'روشنی لیمپ کی طرف سمٹتی ہے اور ذکر بڑا ہو جاتا ہے'], curtain: ['رات کا پردہ', 'اندھیرا اوپر سے پردے کی طرح اترتا ہے'], lantern: ['قندیل', 'نرم گرم تاریکی، اور ذکر چراغ کی روشنی میں'] },
  },
  fr: {
    tab: 'Focus', lead: 'L’écran s’assombrit, sauf le dhikr et le compteur. Le bouton lampe, sous la carte, l’ouvre.', open: 'Ouvrir le mode concentration', close: 'Quitter le mode concentration', tryIt: 'Essaie maintenant',
    modes: { light: ['Lumière qui se retire', 'La lumière revient à la lampe et le dhikr grandit'], curtain: ['Rideau de nuit', 'L’obscurité descend comme un rideau'], lantern: ['Lanterne', 'Une obscurité chaude, et le dhikr à la lueur de la lampe'] },
  },
  de: {
    tab: 'Fokus', lead: 'Der Bildschirm wird dunkel, bis auf den Dhikr und den Zähler. Der Lampenknopf unter der Karte öffnet ihn.', open: 'Fokusmodus öffnen', close: 'Fokusmodus verlassen', tryIt: 'Jetzt ausprobieren',
    modes: { light: ['Weichendes Licht', 'Das Licht zieht sich zur Lampe zurück und der Dhikr wird größer'], curtain: ['Nachtvorhang', 'Das Dunkel senkt sich wie ein Vorhang'], lantern: ['Laterne', 'Warmes Dunkel, und der Dhikr im Schein der Lampe'] },
  },
  pt: {
    tab: 'Foco', lead: 'O ecrã escurece, exceto o dhikr e o contador. O botão da lâmpada, por baixo do cartão, abre-o.', open: 'Abrir o modo de foco', close: 'Sair do modo de foco', tryIt: 'Experimentar agora',
    modes: { light: ['Luz que se retira', 'A luz recolhe-se à lâmpada e o dhikr cresce'], curtain: ['Cortina da noite', 'A escuridão desce como uma cortina'], lantern: ['Lanterna', 'Uma escuridão quente, e o dhikr à luz da lâmpada'] },
  },
};
