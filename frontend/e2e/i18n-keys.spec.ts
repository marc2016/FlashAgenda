import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Every German text needs an English counterpart and vice versa (no browser needed).
const LOCALES_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'i18n', 'locales');

const flatten = (obj: Record<string, unknown>, prefix = ''): string[] =>
  Object.entries(obj).flatMap(([key, value]) =>
    value && typeof value === 'object'
      ? flatten(value as Record<string, unknown>, `${prefix}${key}.`)
      : [`${prefix}${key}`]
  );

const loadArea = async (lang: string, file: string) =>
  (await import(path.join(LOCALES_DIR, lang, file))).default as Record<string, unknown>;

test.describe('i18n dictionaries', () => {
  test('de and en have the same areas and keys', async ({}, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Runs once; independent of the device');
    const deFiles = fs.readdirSync(path.join(LOCALES_DIR, 'de')).sort();
    const enFiles = fs.readdirSync(path.join(LOCALES_DIR, 'en')).sort();
    expect(enFiles).toEqual(deFiles);

    for (const file of deFiles) {
      const deKeys = flatten(await loadArea('de', file)).sort();
      const enKeys = flatten(await loadArea('en', file)).sort();
      expect(enKeys, `keys in en/${file}`).toEqual(deKeys);
    }
  });

  test('no text is empty', async ({}, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Runs once; independent of the device');
    for (const lang of ['de', 'en']) {
      for (const file of fs.readdirSync(path.join(LOCALES_DIR, lang))) {
        const area = await loadArea(lang, file);
        const walk = (obj: Record<string, unknown>, at: string) => {
          for (const [key, value] of Object.entries(obj)) {
            if (value && typeof value === 'object') walk(value as Record<string, unknown>, `${at}.${key}`);
            else expect(String(value).trim(), `${lang}/${file}${at}.${key}`).not.toBe('');
          }
        };
        walk(area, '');
      }
    }
  });
});
