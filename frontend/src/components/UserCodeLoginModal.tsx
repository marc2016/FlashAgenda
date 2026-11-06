import { useState } from 'react';
import { Dialog } from 'primereact/dialog';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';
import { useTranslation } from 'react-i18next';
import { isPasskeySupported, loginWithPasskey, describePasskeyError } from '../services/passkeyService';
import { apiErrorText } from '../i18n/apiError';

interface Props {
  visible: boolean;
  onHide: () => void;
  onLoginSuccess: (user: any) => void;
}

export default function UserCodeLoginModal({ visible, onHide, onLoginSuccess }: Props) {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const passkeysAvailable = isPasskeySupported();

  const handleReset = () => {
    setCode('');
    setErrorMsg('');
    setLoading(false);
  };

  const handleClose = () => {
    handleReset();
    onHide();
  };

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanCode = code.trim();
    if (!cleanCode) {
      setErrorMsg(t('profile.codeLogin.errors.empty'));
      return;
    }

    setLoading(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/agendas/login-by-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: cleanCode })
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(apiErrorText(data, t('profile.codeLogin.errors.invalid')));
      }

      const data = await res.json();
      if (data.user) {
        localStorage.setItem('flashagenda_last_user', JSON.stringify(data.user));
        onLoginSuccess(data.user);
        handleClose();
      } else {
        throw new Error(t('profile.codeLogin.errors.noUser'));
      }
    } catch (err: any) {
      setErrorMsg(err.message || t('profile.codeLogin.errors.failed'));
    } finally {
      setLoading(false);
    }
  };

  const handlePasskeyLogin = async () => {
    setErrorMsg('');
    setPasskeyBusy(true);
    try {
      const user = await loginWithPasskey();
      localStorage.setItem('flashagenda_last_user', JSON.stringify(user));
      onLoginSuccess(user);
      handleClose();
    } catch (err) {
      setErrorMsg(describePasskeyError(err));
    } finally {
      setPasskeyBusy(false);
    }
  };

  return (
    <Dialog
      visible={visible}
      onHide={handleClose}
      header={
        <div className="flex align-items-center gap-2">
          <i className="pi pi-key text-yellow-400 text-xl" />
          <span>{t('profile.codeLogin.title')}</span>
        </div>
      }
      style={{ width: '90vw', maxWidth: '380px' }}
      modal
      className="comic-dialog"
    >
      <form onSubmit={handleLogin} className="flex flex-column gap-3 pt-2">
        <p className="text-sm text-gray-300 m-0 text-center">
          {t('profile.codeLogin.intro')}
        </p>

        {errorMsg && (
          <div className="bg-red-900 border-1 border-red-500 text-white text-xs p-2 border-round flex align-items-center gap-2">
            <i className="pi pi-exclamation-triangle text-red-300" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex flex-column gap-1">
          <label htmlFor="login-code-input" className="text-xs font-bold uppercase tracking-wider text-yellow-400 text-center">
            {t('profile.codeLogin.codeLabel')}
          </label>
          <InputText
            id="login-code-input"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={t('profile.codeLogin.codePlaceholder')}
            maxLength={8}
            autoFocus
            className="p-inputtext-lg font-mono text-center text-2xl font-bold tracking-widest bg-black-alpha-40 text-white border-yellow-400"
          />
        </div>

        <div className="mt-3">
          <Button
            type="submit"
            id="submit-code-login-btn"
            label={t('profile.codeLogin.submit')}
            icon="pi pi-check font-bold"
            loading={loading}
            disabled={!code.trim()}
            className="w-full p-button-warning p-button-sm font-bold comic-button"
          />
        </div>

        {passkeysAvailable && (
          <>
            <div className="flex align-items-center my-1">
              <div className="flex-grow-1 border-top-1 border-gray-600"></div>
              <span className="mx-3 text-gray-400 text-xs">{t('profile.codeLogin.or')}</span>
              <div className="flex-grow-1 border-top-1 border-gray-600"></div>
            </div>
            <Button
              type="button"
              label={t('profile.codeLogin.passkeyLogin')}
              icon="pi pi-shield font-bold"
              data-testid="passkey-login"
              loading={passkeyBusy}
              onClick={handlePasskeyLogin}
              className="w-full p-button-sm font-bold comic-button bg-yellow-400 text-black border-black border-2"
            />
          </>
        )}
      </form>
    </Dialog>
  );
}
