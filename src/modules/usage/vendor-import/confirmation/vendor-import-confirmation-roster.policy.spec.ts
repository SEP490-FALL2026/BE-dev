import { judgeRoster } from './vendor-import-confirmation.policy';

const completedRoster = {
  status: 'COMPLETED',
  sourceRowMeaning: 'MEMBER_LIST' as const,
  sourceRetired: false,
  applicationId: 'app',
  workspaceId: null,
  coverageTo: '2026-12-03',
};
const windowImport = {
  sourceNeedsRoster: true,
  rosterImportIdGiven: true,
  roster: completedRoster,
  applicationId: 'app',
  workspaceId: null,
  serving: [],
  coverageTo: '2026-12-03',
};

describe('judgeRoster', () => {
  it('requires a roster for a leaderboard with negative evidence and refuses one for other sources', () => {
    expect(judgeRoster({ ...windowImport, rosterImportIdGiven: false, roster: null })).toEqual({
      code: 'ROSTER_REQUIRED',
    });
    expect(judgeRoster({ ...windowImport, sourceNeedsRoster: false })).toEqual({ code: 'ROSTER_NOT_ALLOWED' });
    expect(
      judgeRoster({ ...windowImport, sourceNeedsRoster: false, rosterImportIdGiven: false, roster: null }),
    ).toBeNull();
  });

  it('accepts a completed roster of the same application with the same end date', () => {
    expect(judgeRoster(windowImport)).toBeNull();
  });

  it('accepts a historical roster only in the single serving workspace', () => {
    const input = { ...windowImport, workspaceId: 'standard', serving: [{ id: 'standard' }] };
    expect(judgeRoster(input)).toBeNull();
    expect(judgeRoster({ ...input, serving: [...input.serving, { id: 'premium' }] })).toEqual({
      code: 'ROSTER_INVALID',
      reason: 'WORKSPACE',
    });
  });

  it.each([
    [null, 'NOT_A_ROSTER'],
    [{ ...completedRoster, sourceRetired: true }, 'NOT_A_ROSTER'],
    [{ ...completedRoster, sourceRowMeaning: 'EVENT_LOG' as const }, 'NOT_A_ROSTER'],
    [{ ...completedRoster, applicationId: 'another-app' }, 'OTHER_APPLICATION'],
    [{ ...completedRoster, status: 'PREVIEW' }, 'NOT_COMPLETED'],
    [{ ...completedRoster, status: 'CANCELLED' }, 'NOT_COMPLETED'],
    [{ ...completedRoster, coverageTo: '2026-12-02' }, 'DATE_MISMATCH'],
  ] as const)('rejects an invalid roster %j with %s', (roster, reason) => {
    expect(judgeRoster({ ...windowImport, roster })).toEqual({ code: 'ROSTER_INVALID', reason });
  });
});
