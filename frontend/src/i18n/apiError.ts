import i18n from './index';

interface ApiErrorBody {
  code?: unknown;
  message?: unknown;
}

/**
 * Text for a server response in the current UI language: the translation of its `code`,
 * otherwise the server's own `message`, otherwise the given fallback.
 */
export const apiErrorText = (body: ApiErrorBody | null | undefined, fallback?: string): string => {
  const code = typeof body?.code === 'string' ? body.code : '';
  if (code && i18n.exists(`errors.codes.${code}`)) return i18n.t(`errors.codes.${code}`);
  if (typeof body?.message === 'string' && body.message) return body.message;
  return fallback ?? i18n.t('errors.fallback');
};
