import { describe, it, expect, vi, beforeEach } from 'vitest';

const webauthn = vi.hoisted(() => {
  class WebAuthnError extends Error {
    code: string;
    constructor({ message, code, name }: { message: string; code: string; name?: string }) {
      super(message);
      this.code = code;
      this.name = name || 'WebAuthnError';
    }
  }
  return {
    startRegistration: vi.fn(),
    startAuthentication: vi.fn(),
    browserSupportsWebAuthn: vi.fn(() => true),
    WebAuthnError,
  };
});
vi.mock('@simplewebauthn/browser', () => webauthn);

import {
  PasskeyError,
  PASSKEY_MESSAGES,
  isPasskeySupported,
  ownProofCode,
  suggestPasskeyLabel,
  describePasskeyError,
  registerPasskey,
  loginWithPasskey,
  listPasskeys,
  deletePasskey,
} from '../../src/services/passkeyService';
import { getTotpCode } from '../../src/services/totpService';

const user = { id: 'p1', name: 'Erika', securityCode: '1234' };
const res = (status: number, body: any) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  vi.clearAllMocks();
  webauthn.browserSupportsWebAuthn.mockReturnValue(true);
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

describe('helpers', () => {
  it('detects WebAuthn support and treats exceptions as unsupported', () => {
    expect(isPasskeySupported()).toBe(true);
    webauthn.browserSupportsWebAuthn.mockReturnValue(false);
    expect(isPasskeySupported()).toBe(false);
    webauthn.browserSupportsWebAuthn.mockImplementation(() => { throw new Error('x'); });
    expect(isPasskeySupported()).toBe(false);
  });

  it('proves identity with the fixed code, else the current TOTP', () => {
    expect(ownProofCode(null)).toBe('');
    expect(ownProofCode({})).toBe('');
    expect(ownProofCode({ securityCode: ' 4321 ' })).toBe('4321');
    expect(ownProofCode({ secretGuid: 'g-1' })).toBe(getTotpCode('g-1', 300).code);
  });

  it('suggests a label from the user agent', () => {
    expect(suggestPasskeyLabel('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)')).toBe('iPhone');
    expect(suggestPasskeyLabel('Mozilla/5.0 (iPad; CPU OS 17_0)')).toBe('iPad');
    expect(suggestPasskeyLabel('Mozilla/5.0 (Linux; Android 14; Pixel 7)')).toBe('Android-Gerät');
    expect(suggestPasskeyLabel('Mozilla/5.0 (Windows NT 10.0; Win64)')).toBe('Windows-PC');
    expect(suggestPasskeyLabel('Mozilla/5.0 (Macintosh; Intel Mac OS X)')).toBe('Mac');
    expect(suggestPasskeyLabel('Mozilla/5.0 (X11; Linux x86_64)')).toBe('Linux-PC');
    expect(suggestPasskeyLabel('curl/8')).toBe('Gerät');
  });

  it('describes passkey and browser errors', () => {
    const E = webauthn.WebAuthnError as any;
    expect(describePasskeyError(new PasskeyError('locked', 'x'))).toBe(PASSKEY_MESSAGES.locked);
    expect(describePasskeyError(new E({ message: '', code: 'ERROR_CEREMONY_ABORTED' }))).toBe(PASSKEY_MESSAGES.cancelled);
    expect(describePasskeyError(new E({ message: '', code: 'ERROR_INVALID_RP_ID' }))).toBe(PASSKEY_MESSAGES.config);
    expect(describePasskeyError(new E({ message: '', code: 'ERROR_INVALID_DOMAIN' }))).toBe(PASSKEY_MESSAGES.config);
    expect(describePasskeyError(new E({ message: '', code: 'ERROR_AUTHENTICATOR_GENERAL_ERROR' }))).toBe(PASSKEY_MESSAGES.unsupported);
    expect(describePasskeyError(new E({ message: '', code: 'ERROR_SOMETHING' }))).toBe(PASSKEY_MESSAGES.failed);
    expect(describePasskeyError({ name: 'NotAllowedError' })).toBe(PASSKEY_MESSAGES.cancelled);
    expect(describePasskeyError({ name: 'AbortError' })).toBe(PASSKEY_MESSAGES.cancelled);
    expect(describePasskeyError({ name: 'SecurityError' })).toBe(PASSKEY_MESSAGES.config);
    expect(describePasskeyError({ name: 'NotSupportedError' })).toBe(PASSKEY_MESSAGES.unsupported);
    expect(describePasskeyError(new Error('?'))).toBe(PASSKEY_MESSAGES.failed);
    expect(describePasskeyError(null)).toBe(PASSKEY_MESSAGES.failed);
  });
});

describe('registerPasskey', () => {
  it('runs the options → browser → verify ceremony', async () => {
    fetchMock
      .mockResolvedValueOnce(res(200, { options: { challenge: 'c' }, challengeToken: 't' }))
      .mockResolvedValueOnce(res(200, { credential: { id: 'cred', label: 'Mac' } }));
    webauthn.startRegistration.mockResolvedValue({ id: 'att' });
    const info = await registerPasskey(user, 'Mac');
    expect(info).toEqual({ id: 'cred', label: 'Mac' });
    expect(fetchMock.mock.calls[0][0]).toBe('/api/passkeys/register/options');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ personId: 'p1', code: '1234' });
    expect(webauthn.startRegistration).toHaveBeenCalledWith({ optionsJSON: { challenge: 'c' } });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ challengeToken: 't', response: { id: 'att' }, label: 'Mac' });
  });

  it('refuses without support or identity', async () => {
    webauthn.browserSupportsWebAuthn.mockReturnValue(false);
    await expect(registerPasskey(user)).rejects.toMatchObject({ kind: 'unsupported' });
    webauthn.browserSupportsWebAuthn.mockReturnValue(true);
    await expect(registerPasskey({ name: 'x' })).rejects.toMatchObject({ kind: 'failed' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('classifies a cancelled browser dialog', async () => {
    fetchMock.mockResolvedValueOnce(res(200, { options: {}, challengeToken: 't' }));
    webauthn.startRegistration.mockRejectedValue(Object.assign(new Error('abgebrochen'), { name: 'NotAllowedError' }));
    await expect(registerPasskey(user)).rejects.toMatchObject({ kind: 'cancelled', message: 'abgebrochen' });
  });

  it('maps HTTP 429, other HTTP errors and network failures', async () => {
    fetchMock.mockResolvedValueOnce(res(429, {}));
    await expect(registerPasskey(user)).rejects.toMatchObject({ kind: 'locked', status: 429 });
    fetchMock.mockResolvedValueOnce(res(401, { message: 'Falscher Code' }));
    await expect(registerPasskey(user)).rejects.toMatchObject({ kind: 'failed', status: 401, message: 'Falscher Code' });
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500, json: async () => { throw new Error('no json'); } });
    await expect(registerPasskey(user)).rejects.toMatchObject({ message: 'HTTP 500' });
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await expect(registerPasskey(user)).rejects.toMatchObject({ kind: 'failed', message: 'network' });
  });
});

describe('loginWithPasskey', () => {
  it('returns the user after a successful ceremony', async () => {
    fetchMock
      .mockResolvedValueOnce(res(200, { options: { c: 1 }, challengeToken: 't' }))
      .mockResolvedValueOnce(res(200, { user: { id: 'p1' } }));
    webauthn.startAuthentication.mockResolvedValue({ id: 'assert' });
    expect(await loginWithPasskey()).toEqual({ id: 'p1' });
    expect(fetchMock.mock.calls[1][0]).toBe('/api/passkeys/login/verify');
  });

  it('fails without user in the response, without support and on browser errors', async () => {
    fetchMock
      .mockResolvedValueOnce(res(200, { options: {}, challengeToken: 't' }))
      .mockResolvedValueOnce(res(200, {}));
    webauthn.startAuthentication.mockResolvedValue({});
    await expect(loginWithPasskey()).rejects.toMatchObject({ kind: 'failed' });

    fetchMock.mockResolvedValueOnce(res(200, { options: {}, challengeToken: 't' }));
    webauthn.startAuthentication.mockRejectedValue({ name: 'SecurityError' });
    await expect(loginWithPasskey()).rejects.toMatchObject({ kind: 'config', message: 'authentication failed' });

    webauthn.browserSupportsWebAuthn.mockReturnValue(false);
    await expect(loginWithPasskey()).rejects.toMatchObject({ kind: 'unsupported' });
  });
});

describe('listPasskeys / deletePasskey', () => {
  it('lists passkeys with the own proof code', async () => {
    fetchMock.mockResolvedValueOnce(res(200, [{ id: 'k1', label: 'Mac' }]));
    expect(await listPasskeys({ _id: 'p1', securityCode: '1234' })).toEqual([{ id: 'k1', label: 'Mac' }]);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/passkeys/list?personId=p1&code=1234');
  });

  it('returns an empty list without identity and rejects unexpected responses', async () => {
    expect(await listPasskeys({})).toEqual([]);
    fetchMock.mockResolvedValueOnce(res(200, { not: 'a list' }));
    await expect(listPasskeys(user)).rejects.toBeInstanceOf(PasskeyError);
  });

  it('deletes a passkey by encoded id', async () => {
    fetchMock.mockResolvedValueOnce(res(200, {}));
    await deletePasskey(user, 'a/b');
    expect(fetchMock.mock.calls[0][0]).toBe('/api/passkeys/a%2Fb');
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'DELETE', body: JSON.stringify({ personId: 'p1', code: '1234' }) });
  });

  it('refuses to delete without identity', async () => {
    await expect(deletePasskey({}, 'k1')).rejects.toMatchObject({ kind: 'failed' });
  });
});
