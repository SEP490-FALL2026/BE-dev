import type { DbTx } from '../../infrastructure/database/transaction-runner';
import { AuditRepo } from './audit.repo';

describe('earliest audit string field', () => {
  it.each([
    [[], null],
    [[{ value: null }], null],
    [[{ value: 'SHARED' }], 'SHARED'],
  ] as const)('returns only the projected string, or null for absent/non-string data (%j)', async (rows, expected) => {
    const query = jest.fn().mockResolvedValue(rows);
    expect(
      await new AuditRepo().firstAfterField(
        { $queryRaw: query } as unknown as DbTx,
        'INSTALLATION.ORGANIZATION_CREATED',
        'environment',
      ),
    ).toBe(expected);
    const call = query.mock.calls[0] as unknown[];
    expect(call.slice(1)).toEqual(['environment', 'environment', 'INSTALLATION.ORGANIZATION_CREATED']);
  });
});

describe('AuditRepo.pageOfResources', () => {
  it('selects resource_id and maps resourceId onto each returned ResourceEventSlice', async () => {
    const occurredAt = new Date('2026-10-05T03:00:00.000Z');
    const query = jest
      .fn()
      .mockResolvedValueOnce([{ total: 1 }])
      .mockResolvedValueOnce([
        {
          id: 'evt-1',
          resource_id: 'step-1',
          occurred_at: occurredAt,
          action: 'ACCESS_REQUEST.STEP_ASSIGNED_FROM_WAIT',
          actor_kind: 'SYSTEM',
          actor_app_user_id: null,
          actor_roles: [],
          after: { requestId: 'req-1' },
        },
      ]);

    const result = await new AuditRepo().pageOfResources(
      { $queryRaw: query } as unknown as DbTx,
      [{ type: 'ACCESS_REQUEST_STEP', id: 'step-1' }],
      { actions: ['ACCESS_REQUEST.STEP_ASSIGNED_FROM_WAIT'], onlySubject: null, skip: 0, take: 20 },
    );

    const selectSql = (query.mock.calls[1] as [readonly string[]])[0].join(' ');
    expect(selectSql).toContain('resource_id');
    expect(result.rows[0]).toMatchObject({ id: 'evt-1', resourceId: 'step-1', occurredAt });
  });
});
