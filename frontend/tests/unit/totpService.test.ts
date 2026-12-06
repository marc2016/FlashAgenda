import { describe, it, expect, vi, afterEach } from 'vitest';
import { getTotpCode, verifyTotpCode } from '../../src/services/totpService';
import { getTotpCode as backendGetTotpCode } from '../../../backend/src/services/totpService';

const GUID = '550e8400-e29b-41d4-a716-446655440000';

afterEach(() => vi.useRealTimers());

describe('frontend TOTP', () => {
  it('returns 0000 without secret', () => {
    expect(getTotpCode('', 60)).toEqual({ code: '0000', remainingSeconds: 60 });
  });

  it('produces stable 4-digit codes within a window and the remaining seconds', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(300_000 * 1000 + 100_000));
    const a = getTotpCode(GUID);
    vi.setSystemTime(new Date(300_000 * 1000 + 200_000));
    const b = getTotpCode(GUID);
    expect(a.code).toMatch(/^[1-9]\d{3}$/);
    expect(a.code).toBe(b.code);
    expect(a.remainingSeconds).toBe(200);
    expect(b.remainingSeconds).toBe(100);
  });

  it('matches the backend implementation (codes shown on the device are accepted by the server)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-15T12:34:56Z'));
    expect(getTotpCode(GUID, 300).code).toBe(backendGetTotpCode(GUID, 300).code);
    expect(getTotpCode(GUID, 60).code).toBe(backendGetTotpCode(GUID, 60).code);
  });

  it('verifies current and neighbouring windows, trimmed', () => {
    vi.useFakeTimers();
    const t = new Date('2026-06-15T12:00:00Z').getTime();
    vi.setSystemTime(t);
    const code = getTotpCode(GUID, 300).code;
    expect(verifyTotpCode(` ${code} `, GUID)).toBe(true);
    vi.setSystemTime(t + 300_000);
    expect(verifyTotpCode(code, GUID)).toBe(true);
    vi.setSystemTime(t + 3 * 300_000);
    expect(verifyTotpCode(code, GUID, 300)).toBe(false);
  });

  it('accepts a 60 s code when checking the 300 s window and vice versa', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-15T12:00:30Z'));
    expect(verifyTotpCode(getTotpCode(GUID, 60).code, GUID, 300)).toBe(true);
    expect(verifyTotpCode(getTotpCode(GUID, 300).code, GUID, 60)).toBe(true);
  });

  it('rejects empty input and other secrets', () => {
    expect(verifyTotpCode('', GUID)).toBe(false);
    expect(verifyTotpCode('1234', '')).toBe(false);
    expect(verifyTotpCode('abcd', GUID)).toBe(false);
  });
});
