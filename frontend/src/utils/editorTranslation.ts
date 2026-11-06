// Translation function for the MDXEditor UI in the current UI language.
// Texts live in src/i18n/locales/<lang>/editor.ts under the editor's own keys.
import i18n from '../i18n';

type Translation = (key: string, defaultValue: string, interpolations?: Record<string, unknown>) => string;

export const editorTranslation: Translation = (key, defaultValue, interpolations) => {
  const text = i18n.t(`editor.${key}`, { ...(interpolations ?? {}), defaultValue });
  // Some tooltips carry an optional {{shortcut}}; drop leftovers when no value was given.
  return String(text).replace(/\s*\{\{\w+\}\}/g, '').trim();
};
