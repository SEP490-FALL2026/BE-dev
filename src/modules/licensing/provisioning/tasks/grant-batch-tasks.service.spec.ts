import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { SeatPurchaseNotInChargeError } from '../../../catalog/public/seat-ledger.api';
import type { AssignmentService } from '../../assignment/assignment.service';
import {
  GrantRequestRefusedError,
  ProvisioningAccountIdentifierRequiredError,
  ProvisioningBeneficiaryDepartedError,
} from '../../public/licensing.errors';
import type { GrantRequestGateHook } from '../../public/licensing.extension-points';
import type { OtherWorkspaceSeatsService } from '../../shared-pool/other-workspace-seats.service';
import { GrantBatchItemError, ProvisioningNotInChargeError } from '../provisioning.errors';
import type { RevocationViewService } from '../revocation-view.service';
import type { ProvisioningGrantPlanner } from './provisioning-grant-planner.service';
import type { PlannedGrant, ProvisioningGrantWriter } from './provisioning-grant-writer.service';
import type { ProvisioningHolderService } from './provisioning-holder.service';
import { GrantBatchTasksService } from './grant-batch-tasks.service';

const actor: AuthenticatedPrincipal = {
  subject: 'u-it',
  appUserId: 'u-it',
  employeeId: 'emp-it',
  directRoles: ['IT_ADMIN'],
  roles: ['IT_ADMIN'],
  sessionId: 's-1',
};

const makePlanned = (employeeId: string, planId = 'plan-1'): PlannedGrant =>
  ({
    answer: {
      status: 'GRANTABLE',
      requestId: 'req-1',
      planId,
      seat: 'PERSONAL',
      employeeId,
      expectedEndDate: null,
      requesterEmployeeId: 'emp-req',
      managerEmployeeId: null,
      approvedAt: new Date('2026-11-10T00:00:00.000Z'),
    },
    plan: { planId, provisioningType: 'K2' },
    serviceIdentifier: null,
    organization: { id: 'org-1' },
    today: '2026-11-01',
    inCharge: { departmentId: 'dept-1', itAdminEmployeeId: 'emp-it' },
    maxAttempts: 3,
    holderContractEnd: null,
    holderHasTerm: false,
  }) as unknown as PlannedGrant;

describe('ProvisioningGrantBatchService (M2)', () => {
  function build() {
    const planSpy = jest.fn();
    const planner = { plan: planSpy } as unknown as ProvisioningGrantPlanner;
    const holders = {
      requireActingItAdmin: jest.fn().mockResolvedValue({ bySubstitute: false }),
      lockPersonalEmployee: jest.fn().mockResolvedValue(undefined),
    } as unknown as ProvisioningHolderService;
    const claimForGrant = jest.fn();
    const gate = { get: () => ({ claimForGrant }) } as unknown as GrantRequestGateHook;
    const assignments = { lockForwardPeriods: jest.fn().mockResolvedValue(undefined) } as unknown as AssignmentService;
    const writer = { openPurchased: jest.fn() } as unknown as ProvisioningGrantWriter;
    const workspaceSeats = {
      otherWorkspacesOf: jest.fn().mockResolvedValue([]),
    } as unknown as OtherWorkspaceSeatsService;
    const revocationView = {
      liveSuccessorOf: jest.fn().mockResolvedValue(null),
      rightChainsOf: jest.fn().mockResolvedValue([]),
      findSwitchSource: jest.fn().mockResolvedValue(null),
    } as unknown as RevocationViewService;
    return {
      planSpy,
      holders,
      claimForGrant,
      assignments,
      writer,
      workspaceSeats,
      revocationView,
      service: new GrantBatchTasksService(planner, holders, gate, assignments, writer, workspaceSeats, revocationView),
    };
  }

  it('authorize collects all unauthorized items into SeatPurchaseNotInChargeError and records substitutes', async () => {
    const { service, holders } = build();
    (holders.requireActingItAdmin as jest.Mock)
      .mockResolvedValueOnce({ bySubstitute: true })
      .mockRejectedValueOnce(new ProvisioningNotInChargeError());

    await expect(
      service.authorize(
        undefined,
        actor,
        [
          { requestId: 'r1', beneficiaryEmployeeId: 'e1' },
          { requestId: 'r2', beneficiaryEmployeeId: 'e2' },
        ],
        new Date(),
      ),
    ).rejects.toMatchObject({
      name: SeatPurchaseNotInChargeError.name,
      items: [{ requestId: 'r2', beneficiaryEmployeeId: 'e2' }],
    });
  });

  it('plan omits subscriptionId, overrides today, and refuses mismatched employeeId / taskId / service-account / refused request', async () => {
    const { service, planSpy } = build();
    planSpy
      .mockResolvedValueOnce(makePlanned('e-lan', 'plan-1'))
      .mockResolvedValueOnce(makePlanned('e-lan', 'plan-1'))
      .mockRejectedValueOnce(new ProvisioningAccountIdentifierRequiredError())
      .mockRejectedValueOnce(new GrantRequestRefusedError('NOT_APPROVED'));

    const res = await service.plan(
      actor,
      [
        { requestId: 'r-ok', beneficiaryEmployeeId: 'e-lan' },
        { requestId: 'r-wrong-emp', beneficiaryEmployeeId: 'e-minh' },
        { requestId: 'r-sa', beneficiaryEmployeeId: 'e-sa' },
        { requestId: 'r-unapproved', beneficiaryEmployeeId: 'e-u' },
        { requestId: 'r-with-task', beneficiaryEmployeeId: 'e-t', taskId: 't-1' },
      ],
      { planId: 'plan-1', subscriptionId: 'sub-1' },
      '2026-11-21',
    );

    expect(planSpy).toHaveBeenCalledWith(actor, { requestId: 'r-ok', beneficiaryEmployeeId: 'e-lan' });
    expect(res.planned.entries).toHaveLength(1);
    expect(res.planned.entries[0].planned.today).toBe('2026-11-21');
    expect(res.refused.map((i) => i.requestId)).toEqual(['r-wrong-emp', 'r-sa', 'r-unapproved', 'r-with-task']);
  });

  it('lockPeople locks unique personal employee ids in ascending order', async () => {
    const { service, holders } = build();
    const tx = {} as DbTx;
    await service.lockPeople(tx, {
      entries: [
        { item: { requestId: 'r2', beneficiaryEmployeeId: 'e-b' }, planned: makePlanned('e-b'), subscriptionId: 's1' },
        { item: { requestId: 'r1', beneficiaryEmployeeId: 'e-a' }, planned: makePlanned('e-a'), subscriptionId: 's1' },
      ],
    });
    expect((holders.lockPersonalEmployee as jest.Mock).mock.calls).toEqual([
      [tx, 'e-a'],
      [tx, 'e-b'],
    ]);
  });

  it('openTasks wraps writer errors in GrantBatchItemError preserving item identity', async () => {
    const { service, writer } = build();
    const tx = {} as DbTx;
    const cause = new ProvisioningBeneficiaryDepartedError('r1');
    (writer.openPurchased as jest.Mock).mockRejectedValueOnce(cause);
    const planned = makePlanned('e1');

    let caught: unknown;
    try {
      await service.openTasks(
        tx,
        actor,
        {
          entries: [
            {
              item: { requestId: 'r1', beneficiaryEmployeeId: 'e1' },
              planned,
              claimed: planned.answer,
              subscriptionId: 'sub-1',
            },
          ],
        },
        { reason: null, substitutes: new Map([['r1:e1', true]]) },
      );
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(GrantBatchItemError);
    expect((caught as GrantBatchItemError).cause).toBe(cause);
    expect((caught as GrantBatchItemError).item).toEqual({ requestId: 'r1', beneficiaryEmployeeId: 'e1' });
  });
});
