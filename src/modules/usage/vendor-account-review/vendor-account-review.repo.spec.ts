import { VendorAccountReviewRepo } from './vendor-account-review.repo';

describe('VendorAccountReviewRepo.upsertMany', () => {
  it('returns identifiers and inserted flags so a reopened row has its own notification key', async () => {
    const returned = [{ id: 'new-row', source: 'NO_ASSIGNMENT', employeeId: 'it', inserted: true }];
    const $queryRaw = jest
      .fn<Promise<typeof returned>, [TemplateStringsArray, ...unknown[]]>()
      .mockResolvedValue(returned);
    const repo = new VendorAccountReviewRepo({} as never);
    expect(
      await repo.upsertMany({ $queryRaw } as never, [
        {
          organizationId: 'org',
          source: 'NO_ASSIGNMENT',
          sourceRef: 'finding',
          applicationId: 'app',
          vendorId: null,
          employeeId: 'it',
          identity: null,
          internalValue: 'none',
          vendorValue: 'active',
          evidenceOn: '2026-12-04',
          now: new Date('2026-12-04T00:00:00Z'),
        },
      ]),
    ).toEqual(returned);
    expect($queryRaw.mock.calls[0][0].join('')).toContain('RETURNING id, source');
  });

  it('does not issue a statement for an empty batch', async () => {
    const $queryRaw = jest.fn();
    expect(await new VendorAccountReviewRepo({} as never).upsertMany({ $queryRaw } as never, [])).toEqual([]);
    expect($queryRaw).not.toHaveBeenCalled();
  });
});
