import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { TransferGuardService } from '../transfer/transfer-guard.service';
import { SuccessorCandidatesService } from './successor-candidates.service';

describe('successor candidates', () => {
  const tx = {} as DbTx;
  const on = '2026-12-18';
  const runner = {
    run: <T>(read: (db: DbTx) => Promise<T>) => read(tx),
  } as TransactionRunner;

  const candidate = (id: string, employeeCode: string, holdsManager: boolean) => ({
    item: { employeeId: id, employeeCode, fullName: employeeCode },
    facts: {
      isTransferee: false,
      memberOfOldDepartmentOnDay: true,
      stillWorking: true,
      holdsSuperAdmin: false,
      holdsManager,
      holdsSpendingApprover: false,
      hasPendingTransfer: false,
    },
  });

  it('reads without row locks, excludes employees without MANAGER and sorts eligible candidates by employee code', async () => {
    const z = candidate('emp-2', 'Z02', true);
    const a = candidate('emp-3', 'A03', true);
    const employee = candidate('emp-4', 'N04', false);
    const getDepartmentMemberIds = jest.fn().mockResolvedValue(['head', 'emp-2', 'emp-3', 'emp-4']);
    const getHeadedDepartment = jest.fn().mockResolvedValue({ departmentId: 'dep' });
    const successorCandidate = jest
      .fn()
      .mockResolvedValueOnce(z)
      .mockResolvedValueOnce(a)
      .mockResolvedValueOnce(employee);
    const service = new SuccessorCandidatesService(
      runner,
      { getDepartmentMemberIds, getHeadedDepartment } as unknown as OrganizationReadApi,
      { successorCandidate } as unknown as TransferGuardService,
    );

    expect(await service.list('dep', 'head', on)).toEqual({ required: true, candidates: [a.item, z.item] });
    expect(successorCandidate).toHaveBeenCalledTimes(3);
    expect(successorCandidate).toHaveBeenCalledWith(tx, {
      candidateId: 'emp-2',
      transfereeId: 'head',
      oldDepartmentId: 'dep',
      day: on,
      lock: false,
    });
  });
});
