import { versionFormWarningsJson } from './version-form-warnings.json';
import type { VersionFormWarning } from './version-form.types';

const item: VersionFormWarning = {
  code: 'CARRIED_OVER_MISSING',
  lineCode: 'CS-Slack',
  expected: '6000000',
  actual: null,
  reason: null,
};

describe('budget_versions.form_warnings', () => {
  it('records the check timestamp and version of the persisted warning format', () => {
    const nameChanged: VersionFormWarning = {
      code: 'LINE_NAME_CHANGED',
      lineCode: 'CS-Slack',
      expected: 'Slack',
      actual: 'Canva · Teams',
      reason: null,
    };
    const value = { schemaVersion: 1 as const, checkedAt: '2026-12-16T10:00:00.000Z', items: [item, nameChanged] };
    expect(versionFormWarningsJson.decode(versionFormWarningsJson.encode(value))).toEqual(value);
  });

  it('rejects an unsupported stored schema version', () => {
    expect(() =>
      versionFormWarningsJson.decode({ schemaVersion: 2, checkedAt: '2026-12-16T10:00:00.000Z', items: [] }),
    ).toThrow('form_warnings');
  });
});
