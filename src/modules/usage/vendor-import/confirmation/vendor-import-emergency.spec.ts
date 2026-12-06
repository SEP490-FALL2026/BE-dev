import type { SourceRecord } from '../../vendor-source/vendor-source.types';
import type { StoredRow } from '../vendor-import.types';
import { VendorImportPeopleService } from './vendor-import-people.service';

const source = {
  id: 'src-1',
  organizationId: 'org-1',
  applicationId: 'app-chatgpt',
  identifierType: 'EMAIL',
  capabilities: { memberList: true },
} as unknown as SourceRecord;

const unmatchedRow = (email: string): StoredRow & { candidates: string[] } => ({
  lineNumber: 2,
  identifierRaw: email,
  identifierNormalized: email.trim().toLowerCase(),
  outcome: 'UNMATCHED',
  employeeId: null,
  matchMethod: null,
  cells: { days: [] },
  errors: [],
  candidates: [],
});

describe('VendorImportPeopleService — Task 5d (#85, QĐ-104g): emergency accounts never open UNMATCHED_IDENTITY', () => {
  it('VD-27 & VD-28: ignores declared emergency account (case/whitespace-insensitive) while still opening UNMATCHED_IDENTITY for unknown identities', async () => {
    const upsertUnmatchedMany = jest.fn().mockResolvedValue(undefined);
    const service = new VendorImportPeopleService(
      {
        mappingsInForce: jest.fn().mockResolvedValue(new Map()),
        insertMappingsIfAbsent: jest.fn().mockResolvedValue(new Map()),
        resolveByMappings: jest.fn().mockResolvedValue(undefined),
        upsertUnmatchedMany,
      } as never,
      { openOrWiden: jest.fn(), openRangesOf: jest.fn().mockResolvedValue(new Map()) } as never,
      { listAssignmentIntervals: jest.fn().mockResolvedValue([]) } as never,
      {
        getEmergencyAccountIdentitiesOfApplication: jest
          .fn()
          .mockResolvedValue(['  Emergency.Breakglass@Company.com  ']),
      } as never,
    );

    await service.record(
      {} as never,
      {
        source,
        importId: 'imp-1',
        actorAppUserId: 'user-1',
        now: new Date('2026-12-06T00:00:00Z'),
        today: '2026-12-06',
        window: { from: '2026-11-01', to: '2026-12-05' },
      },
      [unmatchedRow('emergency.breakglass@company.com'), unmatchedRow('stranger@company.com')],
    );

    expect(upsertUnmatchedMany).toHaveBeenCalledWith(expect.anything(), expect.anything(), [
      expect.objectContaining({
        normalizedIdentifier: 'stranger@company.com',
        reason: 'NOT_FOUND',
      }),
    ]);
  });
});
