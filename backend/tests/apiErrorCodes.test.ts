import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

// The frontend translates server texts by `code`; every response text needs one.
const FILES = ['src/server.ts', 'src/routes/admin.ts', 'src/routes/agenda.ts', 'src/routes/passkeys.ts'];

describe('API response codes', () => {
  for (const file of FILES) {
    it(`${file}: every message carries a code`, () => {
      const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
      const withoutCode = source
        .split('\n')
        .map((line, i) => ({ line: line.trim(), no: i + 1 }))
        .filter(({ line }) => /\bmessage:\s*['`"]/.test(line) && !/\bcode:\s*'[A-Z_]+'/.test(line));
      expect(withoutCode, JSON.stringify(withoutCode, null, 2)).toEqual([]);
    });
  }

  it('codes are UPPER_SNAKE_CASE', () => {
    const codes = FILES.flatMap((file) =>
      [...fs.readFileSync(path.join(__dirname, '..', file), 'utf8').matchAll(/\bcode:\s*'([A-Za-z0-9_]+)'/g)].map((m) => m[1])
    );
    expect(codes.length).toBeGreaterThan(50);
    for (const code of codes) expect(code).toMatch(/^[A-Z][A-Z0-9_]*$/);
  });
});
