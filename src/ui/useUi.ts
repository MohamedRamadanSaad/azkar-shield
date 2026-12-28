/**
 * One hook for everything presentational: strings, formatters, direction and
 * colours, all derived from the user's settings.
 */
import { locationLabel as labelFor } from '../data/places';
import { isRtl, type Lang, type Settings } from '../domain/types';
import { fmt, type Fmt } from '../i18n/format';
import { strings, type Strings } from '../i18n/strings';
import { useLook, type Look } from '../state/AppState';
import { tokensFor, type Tokens } from './theme';

export interface Ui {
  lang: Lang;
  t: Strings;
  f: Fmt;
  rtl: boolean;
  tokens: Tokens;
}

export function uiFor(settings: Look): Ui {
  const lang = settings.language;
  return { lang, t: strings(lang), f: fmt(lang), rtl: isRtl(lang), tokens: tokensFor(settings.themeId, settings.appearance) };
}

/** The same look gives the same object, whoever asks. */
const made = new WeakMap<Look, Ui>();

export function useUi(): Ui {
  const look = useLook();
  let ui = made.get(look);
  if (!ui) made.set(look, (ui = uiFor(look)));
  return ui;
}

/** Location label in the interface language (manual places have both names). */
export function locationLabel(settings: Settings): string {
  return labelFor(settings.location, settings.language);
}
