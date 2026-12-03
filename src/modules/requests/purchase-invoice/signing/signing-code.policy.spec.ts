import { createHmac } from 'node:crypto';
import { generateSigningCode, hashSigningCode, maskEmail, verifySigningCode } from './signing-code.policy';
import { CURRENT_SIGNING_STATEMENT_VERSION, SIGNING_STATEMENTS, signingStatementOf } from './signing-statement.policy';

describe('signing-code.policy', () => {
  it('produces the exact HMAC-SHA256 vector and verifies with timing-safe equality', () => {
    const pepper = 'test-pepper';
    const challengeId = '00000000-0000-4000-8000-000000000001';
    const code = '042719';
    const expected = createHmac('sha256', pepper)
      .update(`purchase-invoice-signing:v1:${challengeId}:${code}`)
      .digest('hex');
    const actual = hashSigningCode(pepper, challengeId, code);
    expect(actual).toBe(expected);
    expect(actual).not.toContain(code);
    expect(verifySigningCode(pepper, challengeId, code, expected)).toBe(true);
    expect(verifySigningCode(pepper, challengeId, '042718', expected)).toBe(false);
    expect(verifySigningCode(pepper, challengeId, code, 'short')).toBe(false);
  });

  it('generates 6-digit zero-padded codes', () => {
    for (let i = 0; i < 20; i++) {
      expect(generateSigningCode()).toMatch(/^\d{6}$/);
    }
  });

  it.each([
    ['fin@acme.vn', 'fi***@acme.vn'],
    ['a@acme.vn', 'a***@acme.vn'],
    ['ab@acme.vn', 'a***@acme.vn'],
    ['finance.lead@novaproj.site', 'fi***@novaproj.site'],
    ['invalid', '***'],
  ])('masks email %s as %s', (input, expected) => {
    expect(maskEmail(input)).toBe(expected);
  });

  it('exposes the versioned Vietnamese signing statement', () => {
    expect(CURRENT_SIGNING_STATEMENT_VERSION).toBe('PI-SIGN-1');
    expect(signingStatementOf('PI-SIGN-1')).toBe(SIGNING_STATEMENTS['PI-SIGN-1']);
    expect(signingStatementOf('PI-SIGN-999')).toBeNull();
  });
});
