import { useTranslation } from 'react-i18next';
import { SUPPORTED_LANGUAGES, setLanguage, type Language } from '../i18n';

interface LanguageSwitchProps {
  className?: string;
}

/** DE | EN switch in comic style; the active language is highlighted. */
export const LanguageSwitch = ({ className = '' }: LanguageSwitchProps) => {
  const { t, i18n } = useTranslation();
  const active: Language = i18n.language === 'de' ? 'de' : 'en';

  return (
    <div
      role="group"
      aria-label={t('common.languageSwitch.label')}
      className={`language-switch ${className}`}
      data-testid="language-switch"
    >
      {SUPPORTED_LANGUAGES.map((lang) => (
        <button
          key={lang}
          type="button"
          lang={lang}
          aria-pressed={active === lang}
          title={t(`common.languageSwitch.${lang}`)}
          className={`language-switch-option${active === lang ? ' is-active' : ''}`}
          onClick={() => setLanguage(lang)}
        >
          {lang.toUpperCase()}
        </button>
      ))}
    </div>
  );
};

export default LanguageSwitch;
