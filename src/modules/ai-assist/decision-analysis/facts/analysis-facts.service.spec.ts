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

  describe('DEPT_HAS_EQUIVALENT counts only seats held by colleagues or unassigned department seats', () => {
    const observedAt = '2026-12-01T00:00:00Z';
    const equivalent = { planId: 'plan-eq', planName: 'Plus', applicationName: 'ChatGPT' };

    const makeRow = (overrides: Record<string, unknown> = {}) => ({
      requestId: 'req-1',
      organizationId: 'org',
      stepId: 'step-1',
      ticketId: null,
      subjectKind: 'REQUEST',
      employeeId: 'emp-a',
      departmentId: 'dept-eng',
      role: 'NEED',
      planId: 'plan-req',
      plan: { applicationName: 'ChatGPT', planName: 'Team' },
      businessReason: 'Need ChatGPT Team for coding',
      replyNote: null,
      quantity: 1,
      openedAt: observedAt,
      costCenterId: null,
      budgetYear: null,
      termMonths: 6,
      sameGroupHeld: null,
      sameGroupOpen: [],
      similarPlans: [equivalent],
      systemQuestionCodes: [],
      ...overrides,
    });

    const run = (rows: Record<string, unknown>[], equivalents: Map<string, Map<string, string[]>>) => {
      const service = new AnalysisFactsService(
        { factsOf: () => Promise.resolve(rows) } as unknown as RequestsDecisionFactsApi,
        {
          departmentEquivalentsOf: () => Promise.resolve(equivalents),
          freeSeatsOfPlans: () => Promise.resolve(new Map()),
        } as unknown as LicensingApi,
        {} as BudgetsReadApi,
        { unusedSeatsAwaitingDecision: () => Promise.resolve([]) } as unknown as OptimizationDecisionFactsApi,
        { businessToday: () => Promise.resolve('2026-12-01') } as unknown as OrganizationReadApi,
      );
      return service.collect({ employeeId: 'head-eng' } as AuthenticatedPrincipal, ['req-1']);
    };

    const deptMap = (holders: string[]) => new Map([['dept-eng', new Map([[equivalent.planId, holders]])]]);

    it('(a) omits DEPT_HAS_EQUIVALENT when only the beneficiary holds it, keeping DUP_HELD', async () => {
      const row = makeRow({
        sameGroupHeld: { systemResult: 'FAIL', heldPlanName: equivalent.planName, heldPlans: [equivalent] },
      });
      const [result] = await run([row], deptMap(['emp-a']));
      expect(result.facts.some((item) => item.code === 'DEPT_HAS_EQUIVALENT')).toBe(false);
      expect(result.facts.some((item) => item.code === 'SAME_GROUP_HELD')).toBe(true);
      expect(ruleAnalysisOf(result, null).findings.some((item) => item.code === 'DUP_HELD')).toBe(true);
    });

    it('(b) emits DEPT_HAS_EQUIVALENT with unchanged application label when beneficiary and colleague both hold it', async () => {
      const [result] = await run([makeRow()], deptMap(['emp-a', 'emp-b']));
      expect(result.facts).toContainEqual(
        expect.objectContaining({
          code: 'DEPT_HAS_EQUIVALENT',
          label: 'ChatGPT',
          planId: equivalent.planId,
        }),
      );
    });

    it('(c) emits DEPT_HAS_EQUIVALENT when only a colleague holds it', async () => {
      const [result] = await run([makeRow()], deptMap(['emp-b']));
      expect(result.facts).toContainEqual(
        expect.objectContaining({ code: 'DEPT_HAS_EQUIVALENT', label: 'ChatGPT', planId: equivalent.planId }),
      );
    });

    it('(d) filters per request in a same-department batch: A holds, B does not', async () => {
      const [resA, resB] = await run(
        [makeRow({ requestId: 'req-a', employeeId: 'emp-a' }), makeRow({ requestId: 'req-b', employeeId: 'emp-b' })],
        deptMap(['emp-a']),
      );
      expect(resA.facts.some((item) => item.code === 'DEPT_HAS_EQUIVALENT')).toBe(false);
      expect(resB.facts.some((item) => item.code === 'DEPT_HAS_EQUIVALENT')).toBe(true);
    });

    it('(e) filters per line in a group request: line A holds, line B does not', async () => {
      const [lineA, lineB] = await run(
        [
          makeRow({ requestId: 'grp-1', subjectKind: 'GROUP', employeeId: 'emp-a' }),
          makeRow({ requestId: 'grp-1', subjectKind: 'GROUP', employeeId: 'emp-b' }),
        ],
        deptMap(['emp-a']),
      );
      expect(lineA.facts.some((item) => item.code === 'DEPT_HAS_EQUIVALENT')).toBe(false);
      expect(lineB.facts.some((item) => item.code === 'DEPT_HAS_EQUIVALENT')).toBe(true);
    });

    it('(f) filters per beneficiary in ticket items', async () => {
      const [itemA, itemB] = await run(
        [
          makeRow({ requestId: 't-1', ticketId: 'ticket-1', employeeId: 'emp-a' }),
          makeRow({ requestId: 't-2', ticketId: 'ticket-1', employeeId: 'emp-b' }),
        ],
        deptMap(['emp-a']),
      );
      expect(itemA.facts.some((item) => item.code === 'DEPT_HAS_EQUIVALENT')).toBe(false);
      expect(itemB.facts.some((item) => item.code === 'DEPT_HAS_EQUIVALENT')).toBe(true);
    });

    it('(g) counts an unassigned department seat and excludes a department seat assigned to the beneficiary', async () => {
      const [withDeptSeat] = await run([makeRow()], deptMap(['dept-seat:seat-1']));
      expect(withDeptSeat.facts.some((item) => item.code === 'DEPT_HAS_EQUIVALENT')).toBe(true);

      const [withOwnDeptSeat] = await run([makeRow()], deptMap(['emp-a']));
      expect(withOwnDeptSeat.facts.some((item) => item.code === 'DEPT_HAS_EQUIVALENT')).toBe(false);
    });

    it('(h) counts a department head seat as a colleague seat for a department member', async () => {
      const [result] = await run([makeRow({ employeeId: 'emp-a' })], deptMap(['head-eng']));
      expect(result.facts.some((item) => item.code === 'DEPT_HAS_EQUIVALENT')).toBe(true);
    });

    it('(i) excludes nobody for a group request without lines (employeeId = null)', async () => {
      const [result] = await run(
        [makeRow({ requestId: 'grp-empty', subjectKind: 'GROUP', employeeId: null })],
        deptMap(['emp-a']),
      );
      expect(result.facts.some((item) => item.code === 'DEPT_HAS_EQUIVALENT')).toBe(true);
    });
  });

  // budget-lite H2 AC-9: base 200, reserve 20 (cap 4), 190 spent; the estimate at the need step is the first check to come.
  describe('the estimate of the budget at the need step', () => {
    const M = 1_000_000n;
    const estimateOf = async (amountMinor: bigint) => {
      const row = {
        requestId: 'req-1',
        organizationId: 'org',
        employeeId: 'emp-a',
        departmentId: 'dept',
        role: 'NEED',
        businessReason: 'Need the tool',
        openedAt: '2026-12-01T00:00:00Z',
        costCenterId: 'cc',
        budgetYear: 2026,
        amountMinor,
        amountCurrency: 'VND',
        termMonths: 1,
        sameGroupHeld: null,
        sameGroupOpen: [],
        similarPlans: [],
        systemQuestionCodes: [],
      };
      const balance = {
        currency: 'VND',
        baseMinor: 200n * M,
        reserveMinor: 20n * M,
        spentMinor: 190n * M,
        heldMinor: 0n,
        runningUncommittedMinor: 0n,
      };
      const service = new AnalysisFactsService(
        { factsOf: () => Promise.resolve([row]) } as unknown as RequestsDecisionFactsApi,
        {
          departmentEquivalentsOf: () => Promise.resolve(new Map()),
          freeSeatsOfPlans: () => Promise.resolve(new Map()),
        } as unknown as LicensingApi,
        { balancesOfYear: () => Promise.resolve(new Map([['cc', balance]])) } as unknown as BudgetsReadApi,
        { unusedSeatsAwaitingDecision: () => Promise.resolve([]) } as unknown as OptimizationDecisionFactsApi,
        { businessToday: () => Promise.resolve('2026-12-01') } as unknown as OrganizationReadApi,
      );
      const [result] = await service.collect({ employeeId: 'head' } as AuthenticatedPrincipal, ['req-1']);

      return result.facts.find((item) => item.code === 'BUDGET_AFTER')?.value;
    };

    it.each([
      [8n * M, 'WITHIN_BASE'],
      [12n * M, 'USES_RESERVE'],
      [15n * M, 'BLOCKED'],
      [35n * M, 'BLOCKED'],
    ])('a cost of %s is estimated %s', async (amount, outcome) => {
      expect(await estimateOf(amount)).toBe(outcome);
    });
  });
});
