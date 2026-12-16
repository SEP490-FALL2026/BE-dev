import { Prisma } from '../../../generated/prisma/client';
import { versionFormLinesJson } from './version-form-lines.json';
import type { VersionFormLine } from './version-form.types';

const line: VersionFormLine = {
  lineCode: 'CS-Slack',
  source: 'CARRIED_OVER',
  software: 'Slack',
  plan: 'Pro',
  requestedMinor: '6000000',
  finalMinor: '0',
  reason: 'Cancelled',
};

describe('budget_versions.form_lines', () => {
  it('round trips the amounts at submission and supports older rows without a form', () => {
    expect(versionFormLinesJson.decode(versionFormLinesJson.encode([line]))).toEqual([line]);
    expect(versionFormLinesJson.decode(null)).toBeNull();
    expect(versionFormLinesJson.encode(null)).toBe(Prisma.DbNull);
  });

  it('rejects a number where the column expects decimal text', () => {
    expect(() => versionFormLinesJson.decode([{ ...line, requestedMinor: 6_000_000 }])).toThrow('form_lines');
  });
});
