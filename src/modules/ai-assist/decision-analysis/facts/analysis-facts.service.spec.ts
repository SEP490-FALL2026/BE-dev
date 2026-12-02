import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import type { BudgetsReadApi } from '../../../budgets/public/budgets-read.api';
import type { LicensingApi } from '../../../licensing/public/licensing.api';
import type { OptimizationDecisionFactsApi } from '../../../optimization/public/optimization-decision-facts.api';
import type { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import type { RequestsDecisionFactsApi } from '../../../requests/public/requests-decision-facts.api';
import { ruleAnalysisOf } from '../rules/analysis-rules.policy';
import { AnalysisFactsService } from './analysis-facts.service';

describe('AnalysisFactsService', () => {
  it('links a held plan from the cross-check to the unused seat and asks for more information', async () => {
    const observedAt = new Date('2026-12-01T00:00:00Z');
    const held = { planId: 'held', planName: 'Writer Pro' };
    const source = {
      requestId: 'request',
      organizationId: 'org',
      employeeId: 'employee',
      departmentId: 'department',
      role: 'NEED',
      businessReason: 'Need the requested tool for a project report',
      openedAt: observedAt.toISOString(),
      costCenterId: null,
      budgetYear: null,
      termMonths: 12,
      sameGroupHeld: { systemResult: 'FAIL', heldPlanName: held.planName, heldPlans: [held] },
      sameGroupOpen: [],
      similarPlans: [held],
      systemQuestionCodes: [],
    };
    const service = new AnalysisFactsService(
      { factsOf: () => Promise.resolve([source]) } as unknown as RequestsDecisionFactsApi,
      {
        departmentEquivalentsOf: () => Promise.resolve(new Map()),
        freeSeatsOfPlans: () => Promise.resolve(new Map()),
      } as unknown as LicensingApi,
      {} as BudgetsReadApi,
      {
        unusedSeatsAwaitingDecision: () =>
          Promise.resolve([
            { planId: held.planId, employeeId: source.employeeId, assignmentId: 'seat', updatedAt: observedAt },
          ]),
      } as unknown as OptimizationDecisionFactsApi,
      { businessToday: () => Promise.resolve('2026-12-01') } as unknown as OrganizationReadApi,
    );

    const [result] = await service.collect({ employeeId: 'approver' } as AuthenticatedPrincipal, ['request']);
    expect(result.facts).toContainEqual(expect.objectContaining({ code: 'SAME_GROUP_HELD', planId: held.planId }));
    expect(ruleAnalysisOf(result, null)).toMatchObject({
      level: 'ASK_MORE',
      findings: [expect.objectContaining({ code: 'DUP_HELD_UNUSED' })],
    });
  });
});
