import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { RoleRightGrantService } from './role-right-grant.service';

const actor = { appUserId: 'u-it', employeeId: 'e-it', roles: ['IT_ADMIN'] } as unknown as AuthenticatedPrincipal;

function makeSut(opts: { byEmployee: string | null; byAccount: string | null }) {
  const tx = {} as DbTx;
  const insert = jest.fn();
  const service = new RoleRightGrantService(
    { run: <T>(fn: (t: DbTx) => Promise<T>) => fn(tx) } as never,
    { lockEmployeeForUpdate: jest.fn().mockResolvedValue(undefined) } as never,
    {
      lockSpendingApproverAmong: jest.fn().mockResolvedValue('emp-approver'),
      findDepartureBlock: jest.fn().mockResolvedValue(null),
    } as never,
    { attachRequiredEvidence: jest.fn().mockResolvedValue(undefined) } as never,
    {
      read: jest.fn().mockResolvedValue({
        kind: 'SUBSCRIPTION',
        id: 'sub-1',
        organizationId: 'org-1',
        planId: 'plan-3',
        subscriptionId: 'sub-1',
      }),
      lock: jest.fn().mockResolvedValue(null),
    } as never,
    {
      today: jest.fn().mockResolvedValue('2026-12-19'),
      beneficiaryOf: jest.fn().mockResolvedValue({
        employee: {
          id: 'emp-approver',
          status: 'ACTIVE',
          hireDate: '2025-01-01',
          employmentType: 'STAFF',
          contractEndDate: null,
        },
        companyDomains: ['corp.example'],
      }),
      itemOf: jest.fn(),
    } as never,
    {
      personalOfPlan: jest.fn().mockResolvedValue(false),
      findPendingInPlaceByEmployee: jest.fn().mockResolvedValue(opts.byEmployee),
      findPendingInPlaceByAccount: jest.fn().mockResolvedValue(opts.byAccount),
      insert,
    } as never,
    { record: jest.fn().mockResolvedValue(undefined) } as never,
  );

  return { service, insert };
}

describe('RoleRightGrantService E3 pending in-place switch check (SPEC-S 2.0 §5.5)', () => {
  const input = {
    source: { kind: 'SUBSCRIPTION' as const, id: 'sub-1', planId: 'plan-3' },
    beneficiaryEmployeeId: 'emp-approver',
    accountIdentifier: 'a@corp.example',
    evidenceDocumentIds: ['doc-1'],
  };

  it('VD-32(b) throws ALREADY_HELD before IDENTIFIER_IN_USE when both person and account match pending N, without calling insert', async () => {
    const { service, insert } = makeSut({ byEmployee: 'asg-n', byAccount: 'asg-n' });

    await expect(service.grant(actor, input as never)).rejects.toMatchObject({
      failure: { code: 'ALREADY_HELD' },
    });
    expect(insert).not.toHaveBeenCalled();
  });

  it('VD-32(b) throws IDENTIFIER_IN_USE when only account matches pending N, without calling insert', async () => {
    const { service, insert } = makeSut({ byEmployee: null, byAccount: 'asg-n' });

    await expect(service.grant(actor, input as never)).rejects.toMatchObject({
      failure: { code: 'IDENTIFIER_IN_USE' },
    });
    expect(insert).not.toHaveBeenCalled();
  });
});
