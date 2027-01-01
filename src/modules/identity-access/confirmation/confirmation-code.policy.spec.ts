import { createHmac } from 'node:crypto';
import { generateConfirmationCode, hashConfirmationCode, maskEmail } from './confirmation-code.policy';

const PEPPER = 'test-pepper';
const binding = {
  purpose: 'BUDGET_TRANSFER',
  subjectKey: 'subject-1',
  challengeId: '00000000-0000-4000-8000-000000000001',
  code: '042719',
};

describe('confirmation-code.policy', () => {
  it('hashes HMAC-SHA256 over the prefix, the purpose, the subject key, the challenge and the code (AC-2)', () => {
    const expected = createHmac('sha256', PEPPER)
      .update(`confirmation:v1:BUDGET_TRANSFER:subject-1:${binding.challengeId}:042719`)
      .digest('hex');

    expect(hashConfirmationCode(PEPPER, binding)).toBe(expected);
    expect(expected).not.toContain(binding.code);
  });

  it.each([
    ['purpose', { purpose: 'BUDGET_REVIEW_SIGN' }],
    ['subject key', { subjectKey: 'subject-2' }],
    ['challenge', { challengeId: '00000000-0000-4000-8000-000000000002' }],
    ['code', { code: '042718' }],
  ])('gives another hash when the %s changes (AC-2)', (_part, change) => {
    const hash = hashConfirmationCode(PEPPER, binding);

    expect(hashConfirmationCode(PEPPER, { ...binding, ...change })).not.toBe(hash);
  });

  it('generates 6-digit zero-padded codes', () => {
    for (let i = 0; i < 50; i++) expect(generateConfirmationCode()).toMatch(/^\d{6}$/);
  });

  it.each([
    ['abc@x.com', 'ab***@x.com'],
    ['ab@x.com', 'a***@x.com'],
    ['a@x.com', 'a***@x.com'],
    ['finance.lead@novaproj.site', 'fi***@novaproj.site'],
    ['invalid', '***'],
  ])('masks the email %s as %s (AC-2)', (email, masked) => {
    expect(maskEmail(email)).toBe(masked);
  });
});
