/**
 * One hook for everything presentational: strings, formatters, direction and
 * colours, all derived from the user's settings.
 */
import { useMemo } from 'react';
import { locationLabel as labelFor } from '../data/places';
import { isRtl, type Lang, type Settings } from '../domain/types';
import { fmt, type Fmt } from '../i18n/format';
import { strings, type Strings } from '../i18n/strings';
import { useApp } from '../state/AppState';
import { tokensFor, type Tokens } from './theme';

export interface Ui {
  lang: Lang;
  t: Strings;
  f: Fmt;
  rtl: boolean;
  tokens: Tokens;
}

export function uiFor(settings: Pick<Settings, 'language' | 'themeId' | 'appearance'>): Ui {
  const lang = settings.language;
  return { lang, t: strings(lang), f: fmt(lang), rtl: isRtl(lang), tokens: tokensFor(settings.themeId, settings.appearance) };
}

export function useUi(): Ui {
  const { settings } = useApp();
  return useMemo(() => uiFor(settings), [settings.language, settings.themeId, settings.appearance]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Location label in the interface language (manual places have both names). */
export function locationLabel(settings: Settings): string {
  return labelFor(settings.location, settings.language);
}
