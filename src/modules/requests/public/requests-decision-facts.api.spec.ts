import type { PolicyChecklistApi } from '../../policies/public/policy-checklist.api';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { PolicyCrossCheckService } from '../policy-cross-check/policy-cross-check.service';
import { DecisionFactsRepo } from '../request-view/decision-facts.repo';
import { RequestsDecisionFactsApi } from './requests-decision-facts.api';

const when = new Date('2026-11-30T09:00:00.000Z');
function fixture(index: number, type = 'GRANT') {
  const id = `request-${index}`;
  return {
    id: `step-${index}`,
    requestId: id,
    kind: 'NEED',
    assigneeEmployeeId: 'employee-holder',
    createdAt: when,
    request: {
      id,
      organizationId: 'org',
      departmentId: 'dept',
      costCenterId: null,
      ticketId: null,
      type,
      routingMode: 'VIA_HEAD',
      planId: 'plan',
      businessReason: 'Complete the approved project tasks',
      termMonths: 1,
      amountMinor: null,
      budgetYear: null,
      amountCurrency: null,
      beneficiaries: [{ employeeId: `employee-${index}` }],
      lines: [],
      assessment: null,
      budgetChecks: [],
      replies: [],
    },
    reserveConfirmation: null,
  };
}

function setup(rows = Array.from({ length: 20 }, (_, index) => fixture(index))) {
  const held = jest.fn().mockResolvedValue(rows);
  const peers = jest.fn().mockResolvedValue([]);
  const scan = jest.fn().mockResolvedValue(rows.slice(0, 2));
  const similarPlanIdsOf = jest.fn().mockResolvedValue(new Map([['plan', { planIds: ['other'], truncated: false }]]));
  const getPlanSummaries = jest.fn().mockResolvedValue([]);
  const check = jest.fn().mockResolvedValue([]);
  const accountIdsOfEmployees = jest.fn().mockResolvedValue(new Map([['employee-holder', 'account']]));
  const run = jest.fn((work: (tx: unknown) => unknown) => work({}));
  const analysisItemsInForce = jest
    .fn()
    .mockResolvedValue(new Map([['1.2', { crossCheckCodes: ['1.2-08'], systemCodes: ['1.2-01'] }]]));
  const api = new RequestsDecisionFactsApi(
    { held, peers, scan } as unknown as DecisionFactsRepo,
    { similarPlanIdsOf, getPlanSummaries } as unknown as CatalogApi,
    { check } as unknown as PolicyCrossCheckService,
    { accountIdsOfEmployees } as unknown as IdentityAccessApi,
    { run } as unknown as TransactionRunner,
    { analysisItemsInForce } as unknown as PolicyChecklistApi,
  );
  return { api, held, peers, similarPlanIdsOf, getPlanSummaries, check, accountIdsOfEmployees, analysisItemsInForce };
}

describe('RequestsDecisionFactsApi', () => {
  it('batch-20 reads each source once for 20 requests held by the acting employee', async () => {
    const { api, held, peers, similarPlanIdsOf, getPlanSummaries, check } = setup();
    const ids = Array.from({ length: 20 }, (_, index) => `request-${index}`);
    const facts = await api.factsOf('employee-holder', [...ids, 'unassigned-request']);

    expect(facts.map((row) => row.requestId)).toEqual(ids);
    expect(held).toHaveBeenCalledTimes(1);
    expect(peers).toHaveBeenCalledTimes(1);
    expect(similarPlanIdsOf).toHaveBeenCalledTimes(1);
    expect(getPlanSummaries).toHaveBeenCalledTimes(1);
    expect(check).toHaveBeenCalledTimes(1);
  });

  it('keeps published system codes and never checks a cross-check code absent from the active version', async () => {
    const { api, check, analysisItemsInForce } = setup([fixture(1)]);
    analysisItemsInForce.mockResolvedValueOnce(new Map([['1.2', { crossCheckCodes: [], systemCodes: ['1.2-01'] }]]));
    await expect(api.factsOf('employee-holder', ['request-1'])).resolves.toMatchObject([
      { systemQuestionCodes: ['1.2-01'], activeCrossCheckCodes: [], sameGroupHeld: null },
    ]);
    expect(check).not.toHaveBeenCalled();
    expect(analysisItemsInForce).toHaveBeenCalledTimes(1);
  });

  it('marks a group without choosing a beneficiary on behalf of the reader', async () => {
    const { api } = setup([fixture(1, 'GROUP_GRANT')]);

    await expect(api.factsOf('employee-holder', ['request-1'])).resolves.toMatchObject([
      { requestId: 'request-1', subjectKind: 'GROUP', employeeId: null },
    ]);
  });

  it('scans the next page and resolves assignee accounts in one lookup', async () => {
    const { api, accountIdsOfEmployees } = setup();
    const { items, next } = await api.openStepsAfter(null, 2);

    expect(items.map((row) => row.assigneeAppUserId)).toEqual(['account', 'account']);
    expect(next).toEqual({ createdAt: when.toISOString(), stepId: 'step-1' });
    expect(accountIdsOfEmployees).toHaveBeenCalledTimes(1);
  });
});
