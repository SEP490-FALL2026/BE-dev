import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { LicensingApi } from '../../licensing/public/licensing.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { AccessRequestWithdrawalRefusedError } from '../access-request/access-request.errors';
import type { AccessRequestRepo } from '../access-request/access-request.repo';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import type { GroupWithdrawalService } from '../group-request/group-withdrawal.service';
import type { SpendStatusService } from '../spend/spend-status.service';
import { WithdrawalPreconditions } from './withdrawal-preconditions.service';
import type { WithdrawalWriter } from './withdrawal-writer.service';
import { WithdrawalService } from './withdrawal.service';

const REQUESTER = 'emp-req';
const OTHER = 'emp-other';
const actor: AuthenticatedPrincipal = {
  subject: REQUESTER,
  appUserId: 'user-1',
  sessionId: 's-1',
  employeeId: REQUESTER,
  directRoles: ['EMPLOYEE'],
  roles: ['EMPLOYEE'],
};

const makeRecord = (over: Partial<AccessRequestRecord> = {}): AccessRequestRecord =>
  ({
    id: 'req-1',
    type: 'GRANT',
    state: 'PENDING',
    departmentId: 'dept-1',
    requesterEmployeeId: REQUESTER,
    beneficiaryEmployeeIds: [REQUESTER],
    policy: { chain: ['NEED', 'SPEND_APPROVAL'], slaWorkingDays: 3 },
    needStep: { state: 'PENDING', assigneeEmployeeId: 'emp-head' },
    needSteps: [{ assigneeEmployeeId: 'emp-head' }],
    spendStep: null,
    assessmentStep: null,
    withdrawal: null,
    ...over,
  }) as unknown as AccessRequestRecord;

function build(locked: AccessRequestRecord) {
  const tx = {} as DbTx;
  const runner = { run: jest.fn((fn: (t: DbTx) => Promise<unknown>) => fn(tx)) };
  const repo = { lockById: jest.fn().mockResolvedValue(locked) };
  const licensing = { lockGrantOfRequest: jest.fn().mockResolvedValue(undefined) };
  const organizationReads = {
    businessToday: jest.fn().mockResolvedValue('2026-06-01'),
    getHeadedDepartment: jest.fn().mockResolvedValue(null),
  };
  const spendStatus = { of: jest.fn().mockResolvedValue(null) };
  const writer = { finish: jest.fn().mockResolvedValue(undefined), cancelGrant: jest.fn() };
  const preconditions = new WithdrawalPreconditions(
    repo as unknown as AccessRequestRepo,
    licensing as unknown as LicensingApi,
    organizationReads as unknown as OrganizationReadApi,
    spendStatus as unknown as SpendStatusService,
  );
  const service = new WithdrawalService(
    runner as unknown as TransactionRunner,
    repo as unknown as AccessRequestRepo,
    {} as unknown as GroupWithdrawalService,
    preconditions,
    writer as unknown as WithdrawalWriter,
  );

  return { service, writer, repo };
}

describe('WithdrawalService.withdrawTicketItem', () => {
  it('returns ALREADY_WITHDRAWN inside the locked transaction when the locked row was withdrawn by the caller', async () => {
    const { service, writer, repo } = build(
      makeRecord({
        state: 'WITHDRAWN',
        withdrawal: {
          requestedAt: new Date('2026-06-01T08:00:00.000Z'),
          requestedByEmployeeId: REQUESTER,
          reason: null,
          withdrawnAt: new Date('2026-06-01T08:00:00.000Z'),
        },
      }),
    );

    await expect(service.withdrawTicketItem(actor, 'req-1', {})).resolves.toBe('ALREADY_WITHDRAWN');
    expect(repo.lockById).toHaveBeenCalledTimes(1);
    expect(writer.finish).not.toHaveBeenCalled();
  });

  it('throws ALREADY_ENDED when the locked row was withdrawn by someone else or completed', async () => {
    const byOther = build(
      makeRecord({
        state: 'WITHDRAWN',
        withdrawal: {
          requestedAt: new Date('2026-06-01T08:00:00.000Z'),
          requestedByEmployeeId: OTHER,
          reason: 'Head withdrew',
          withdrawnAt: new Date('2026-06-01T08:00:00.000Z'),
        },
      }),
    );
    await expect(byOther.service.withdrawTicketItem(actor, 'req-1', {})).rejects.toEqual(
      new AccessRequestWithdrawalRefusedError('ALREADY_ENDED'),
    );

    const rejected = build(makeRecord({ state: 'REJECTED' }));
    await expect(rejected.service.withdrawTicketItem(actor, 'req-1', {})).rejects.toEqual(
      new AccessRequestWithdrawalRefusedError('ALREADY_ENDED'),
    );
  });

  it('withdraws a pending item inside the locked transaction and returns WITHDRAWN', async () => {
    const { service, writer } = build(makeRecord());

    await expect(service.withdrawTicketItem(actor, 'req-1', { reason: 'No longer needed' })).resolves.toBe('WITHDRAWN');
    expect(writer.finish).toHaveBeenCalledTimes(1);
  });
});
