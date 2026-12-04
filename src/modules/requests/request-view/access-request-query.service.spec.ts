import { Test } from '@nestjs/testing';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { LicensingApi } from '../../licensing/public/licensing.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { AccessRequestNotFoundError } from '../access-request/access-request.errors';
import { AccessRequestRepo } from '../access-request/access-request.repo';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import { AssessmentReadRepo } from '../access-request/assessment-read.repo';
import { RequestReplyRepo } from '../request-reply/request-reply.repo';
import { SpendStatusService } from '../spend/spend-status.service';
import { AccessRequestQueryService } from './access-request-query.service';
import { AccessRequestViewFactsService } from './access-request-view-facts.service';
import { PricingViewService } from './pricing-view.service';
import { RequestCostViewService } from './request-cost-view.service';
import { RequestReadAccessService } from './request-read-access.service';

const TS = new Date('2026-06-01T08:00:00.000Z');
const REPLY_TS = new Date('2026-06-02T09:00:00.000Z');

function makeRecord(overrides: Partial<AccessRequestRecord> = {}): AccessRequestRecord {
  return {
    id: 'req-1',
    organizationId: 'org-1',
    type: 'GRANT',
    branch: 'PAID_IN_CATALOG',
    state: 'PENDING',
    routing: { mode: 'VIA_HEAD', oneStepReason: null },
    planId: 'plan-1',
    requesterEmployeeId: 'emp-1',
    departmentId: 'dept-1',
    costCenterId: 'cc-1',
    businessReason: 'Project work',
    termMonths: 3,
    pricing: {
      status: 'PRICED',
      missingReason: null,
      kind: 'RECURRING',
      budgetYear: 2026,
      expectedEndDate: null,
      amountMonths: 3,
      amount: { amountMinor: 1_500_000n, currency: 'VND' },
      unitPrice: { amountMinor: 500_000n, currency: 'VND' },
      monthlyPriceMinor: 500_000n,
      billingCycle: 'MONTHLY',
      nextYearAmount: null,
    },
    planLine: null,
    offPlan: false,
    expectedEndDate: null,
    policy: {
      version: 2,
      branch: 'PAID_IN_CATALOG',
      chain: ['NEED', 'SPEND_APPROVAL', 'IT_EXECUTION'],
      slaWorkingDays: 3,
    },
    submittedAt: TS,
    ticket: null,
    withdrawal: null,
    cancellation: null,
    serviceAccount: null,
    renewal: null,
    beneficiaryEmployeeIds: ['emp-1'],
    needStep: {
      id: 'step-1',
      state: 'PENDING',
      assigneeEmployeeId: 'head-1',
      routingRow: 1,
      waitingReason: null,
      samePersonAsSpend: false,
      slaWorkingDays: 3,
      createdAt: TS,
      assignedAt: TS,
      decidedAt: null,
    },
    needSteps: [],
    needDecision: null,
    lines: [],
    ...overrides,
  };
}

describe('AccessRequestQueryService', () => {
  const actor = { employeeId: 'head-1', roles: ['MANAGER'] } as unknown as AuthenticatedPrincipal;
  const repo = { findById: jest.fn() };
  const organizationReads = {
    getEmployees: jest.fn(),
    getDepartmentBrief: jest.fn(),
    costCentersByIds: jest.fn(),
    businessToday: jest.fn(),
  };
  const catalog = { getPlanSummaries: jest.fn(), findPlanSeatTargets: jest.fn(), getPlanPrice: jest.fn() };
  const licensing = { findAssignmentsByIds: jest.fn() };
  const audit = { pageOfResources: jest.fn() };
  const runner = { run: jest.fn((fn: (tx: unknown) => Promise<unknown>) => fn({})) };
  const pricing = {
    vendorChargeUntilRenewalOf: jest.fn(),
    view: jest.fn(),
    moneyView: jest.fn(),
  };
  const costs = { of: jest.fn() };
  const assessments = { findProposal: jest.fn() };
  const spendStatus = { of: jest.fn() };
  const readAccess = { accessOf: jest.fn(), heads: jest.fn().mockResolvedValue(false) };
  const replies = { latestOf: jest.fn() };

  let service: AccessRequestQueryService;

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        AccessRequestQueryService,
        AccessRequestViewFactsService,
        { provide: AccessRequestRepo, useValue: repo },
        { provide: OrganizationReadApi, useValue: organizationReads },
        { provide: CatalogApi, useValue: catalog },
        { provide: PricingViewService, useValue: pricing },
        { provide: RequestCostViewService, useValue: costs },
        { provide: AssessmentReadRepo, useValue: assessments },
        { provide: SpendStatusService, useValue: spendStatus },
        { provide: RequestReadAccessService, useValue: readAccess },
        { provide: RequestReplyRepo, useValue: replies },
        { provide: LicensingApi, useValue: licensing },
        { provide: AuditApi, useValue: audit },
        { provide: TransactionRunner, useValue: runner },
      ],
    }).compile();

    service = moduleRef.get(AccessRequestQueryService);

    organizationReads.getEmployees.mockResolvedValue([
      { id: 'emp-1', employeeCode: 'E1', fullName: 'Requester' },
      { id: 'head-1', employeeCode: 'H1', fullName: 'Head' },
    ]);
    organizationReads.getDepartmentBrief.mockResolvedValue({ id: 'dept-1', code: 'P-DES', name: 'Design' });
    organizationReads.costCentersByIds.mockResolvedValue([{ id: 'cc-1', code: 'CC-DES' }]);
    catalog.getPlanSummaries.mockResolvedValue([
      { planId: 'plan-1', planName: 'Miro Business', applicationId: 'app-1', applicationName: 'Miro' },
    ]);
    spendStatus.of.mockResolvedValue(null);
    pricing.vendorChargeUntilRenewalOf.mockResolvedValue(undefined);
    pricing.view.mockResolvedValue({ status: 'PRICED' });
    pricing.moneyView.mockImplementation((m: { amountMinor: bigint; currency: string }) =>
      Promise.resolve({ amountMinor: m.amountMinor.toString(), currency: m.currency }),
    );
    organizationReads.businessToday.mockResolvedValue('2026-12-03');
    runner.run.mockImplementation((fn: (tx: unknown) => Promise<unknown>) => fn({}));
    costs.of.mockResolvedValue(null);
  });

  it('returns ticketRef from record.ticket and latestReply from RequestReplyRepo.latestOf without tx', async () => {
    const ticket = { id: 'ticket-1', position: 2, itemCount: 3 };
    const latestReply = {
      kind: 'REQUESTER_RESUBMISSION' as const,
      note: 'dùng cho dự án X, 3 tháng',
      author: { id: 'emp-1', name: 'Requester' },
      createdAt: REPLY_TS,
    };
    const record = makeRecord({ ticket });
    repo.findById.mockResolvedValue(record);
    readAccess.accessOf.mockResolvedValue({ read: true, onlyLineOf: null });
    replies.latestOf.mockResolvedValue({
      kind: 'REQUESTER_RESUBMISSION',
      note: 'dùng cho dự án X, 3 tháng',
      authorEmployeeId: 'emp-1',
      createdAt: REPLY_TS,
    });

    const result = await service.get(actor, 'req-1');

    expect(replies.latestOf).toHaveBeenCalledTimes(1);
    expect(replies.latestOf).toHaveBeenCalledWith('req-1');
    expect(result.ticketRef).toEqual(ticket);
    expect(result.latestReply).toEqual(latestReply);
  });

  it('loads reply author via OrganizationReadApi when author is not in request peopleIds', async () => {
    const record = makeRecord({ ticket: null });
    repo.findById.mockResolvedValue(record);
    readAccess.accessOf.mockResolvedValue({ read: true, onlyLineOf: null });
    replies.latestOf.mockResolvedValue({
      kind: 'HEAD_RESUBMISSION',
      note: 'Head note',
      authorEmployeeId: 'former-head-1',
      createdAt: REPLY_TS,
    });
    organizationReads.getEmployees
      .mockResolvedValueOnce([
        { id: 'emp-1', employeeCode: 'E1', fullName: 'Requester' },
        { id: 'head-1', employeeCode: 'H1', fullName: 'Head' },
      ])
      .mockResolvedValueOnce([{ id: 'former-head-1', employeeCode: 'H0', fullName: 'Former Head' }]);

    const result = await service.get(actor, 'req-1');

    expect(organizationReads.getEmployees).toHaveBeenLastCalledWith(['former-head-1']);
    expect(result.latestReply).toEqual({
      kind: 'HEAD_RESUBMISSION',
      note: 'Head note',
      author: { id: 'former-head-1', name: 'Former Head' },
      createdAt: REPLY_TS,
    });
  });

  it('returns ticketRef: null and latestReply: null for a standalone request without replies', async () => {
    const record = makeRecord({ ticket: null });
    repo.findById.mockResolvedValue(record);
    readAccess.accessOf.mockResolvedValue({ read: true, onlyLineOf: null });
    replies.latestOf.mockResolvedValue(null);

    const result = await service.get(actor, 'req-1');

    expect(result.ticketRef).toBeNull();
    expect(result.latestReply).toBeNull();
  });

  it('throws AccessRequestNotFoundError when caller has no read access', async () => {
    repo.findById.mockResolvedValue(makeRecord());
    readAccess.accessOf.mockResolvedValue({ read: false });

    await expect(service.get(actor, 'req-1')).rejects.toBeInstanceOf(AccessRequestNotFoundError);
    expect(replies.latestOf).not.toHaveBeenCalled();
  });

  it('returns planSwitch with K1 fromPaidThroughOn before completion and outcome after completion', async () => {
    repo.findById.mockResolvedValue(makeRecord({ state: 'COMPLETED', switchFromAssignmentId: 'asg-plus' }));
    readAccess.accessOf.mockResolvedValue({ read: true, onlyLineOf: null });
    replies.latestOf.mockResolvedValue(null);
    licensing.findAssignmentsByIds.mockResolvedValue([
      {
        id: 'asg-plus',
        planId: 'plan-plus',
        employeeId: 'emp-1',
        subscriptionId: 'sub-1',
        billingAnchorOn: '2026-11-01',
        personalCommitmentMonths: 3,
      },
    ]);
    catalog.findPlanSeatTargets.mockResolvedValue([
      { planId: 'plan-plus', planName: 'ChatGPT Plus', applicationId: 'app-1', provisioningType: 'K1' },
    ]);
    catalog.getPlanPrice.mockResolvedValue({
      kind: 'RECURRING',
      billingCycle: 'MONTHLY',
      unitPrice: { amountMinor: 500_000n, currency: 'VND' },
    });
    audit.pageOfResources.mockResolvedValue({
      rows: [
        {
          after: { mode: 'REVOKE_AFTER_GRANT', revocationTaskId: 'task-rev-1' },
        },
      ],
      total: 1,
    });

    const result = await service.get(actor, 'req-1');

    expect(result.planSwitch).toEqual({
      fromAssignmentId: 'asg-plus',
      fromPlan: { id: 'plan-plus', name: 'ChatGPT Plus' },
      fromProvisioningType: 'K1',
      fromMonthlyPrice: { amountMinor: '500000', currency: 'VND' },
      fromPaidThroughOn: '2027-01-31',
      outcome: 'REVOKE_AFTER_GRANT',
      revocationTaskId: 'task-rev-1',
    });
  });

  it('returns planSwitch with null fromPaidThroughOn for K2 and null outcome while pending', async () => {
    repo.findById.mockResolvedValue(makeRecord({ state: 'PENDING', switchFromAssignmentId: 'asg-k2' }));
    readAccess.accessOf.mockResolvedValue({ read: true, onlyLineOf: null });
    replies.latestOf.mockResolvedValue(null);
    licensing.findAssignmentsByIds.mockResolvedValue([
      {
        id: 'asg-k2',
        planId: 'plan-k2',
        employeeId: 'emp-1',
        subscriptionId: 'sub-2',
        billingAnchorOn: null,
        personalCommitmentMonths: null,
      },
    ]);
    catalog.findPlanSeatTargets.mockResolvedValue([
      { planId: 'plan-k2', planName: 'Jira Standard', applicationId: 'app-2', provisioningType: 'K2' },
    ]);
    catalog.getPlanPrice.mockResolvedValue({
      kind: 'RECURRING',
      billingCycle: 'ANNUAL',
      unitPrice: { amountMinor: 2_400_000n, currency: 'VND' },
    });

    const result = await service.get(actor, 'req-1');

    expect(result.planSwitch).toEqual({
      fromAssignmentId: 'asg-k2',
      fromPlan: { id: 'plan-k2', name: 'Jira Standard' },
      fromProvisioningType: 'K2',
      fromMonthlyPrice: { amountMinor: '200000', currency: 'VND' },
      fromPaidThroughOn: null,
      outcome: null,
      revocationTaskId: null,
    });
    expect(audit.pageOfResources).not.toHaveBeenCalled();
  });
});
