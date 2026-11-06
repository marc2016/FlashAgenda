import i18n from './index';
import { de, enGB } from 'date-fns/locale';
import type { Locale } from 'date-fns';

/** BCP 47 locale for number/date formatting in the current UI language. */
export const intlLocale = (): string => (i18n.language === 'de' ? 'de-DE' : 'en-GB');

export const formatDate = (value: Date | string | number, options?: Intl.DateTimeFormatOptions): string =>
  new Date(value).toLocaleDateString(intlLocale(), options);

export const formatDateTime = (value: Date | string | number, options?: Intl.DateTimeFormatOptions): string =>
  new Date(value).toLocaleString(intlLocale(), options);

export const formatTime = (value: Date | string | number, options?: Intl.DateTimeFormatOptions): string =>
  new Date(value).toLocaleTimeString(intlLocale(), options);

/** date-fns locale for the current UI language (pass as `{ locale: dateFnsLocale() }`). */
export const dateFnsLocale = (): Locale => (i18n.language === 'de' ? de : enGB);
