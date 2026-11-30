import type { AnalysisFact, AnalysisFacts } from '../facts/analysis-facts.types';
import { findingsOf, type AnalysisReadings } from './analysis-findings.policy';
import { levelOf } from './analysis-level.policy';

const request: AnalysisFacts = {
  requestId: 'request',
  stepId: 'step',
  role: 'NEED',
  ticketId: null,
  employeeId: 'employee',
  subjectKind: 'REQUEST',
  planId: 'requested',
  planName: 'Requested plan',
  softwareName: 'Requested application',
  businessReason: 'Deliver project reporting for the finance team',
  replyNote: null,
  quantity: 3,
  facts: [],
  policyChecks: [],
};

const fact = (code: AnalysisFact['code'], extra: Partial<AnalysisFact> = {}): AnalysisFact => ({
  code,
  source: 'system',
  label: code,
  observedAt: '2026-11-30T09:00:00Z',
  ...extra,
});

describe('decision-analysis rules', () => {
  it.each([
    ['held', [fact('SAME_GROUP_HELD')], null, 'DUP_HELD', 'CONSIDER'],
    [
      'held unused',
      [fact('SAME_GROUP_HELD', { planId: 'same' }), fact('EXISTING_UNUSED', { planId: 'same' })],
      null,
      'DUP_HELD_UNUSED',
      'ASK_MORE',
    ],
    [
      'distinct unused',
      [fact('SAME_GROUP_HELD', { planId: 'a' }), fact('EXISTING_UNUSED', { planId: 'b' })],
      null,
      'DUP_HELD',
      'CONSIDER',
    ],
    [
      'held and silent',
      [fact('SAME_GROUP_HELD')],
      { facts: [{ factCode: 'SAME_GROUP_HELD', relation: 'SILENT' }] },
      'DUP_HELD',
      'ASK_MORE',
    ],
    ['open', [fact('SAME_GROUP_OPEN')], { duplicate: 'SAME' }, 'DUP_OPEN', 'ASK_MORE'],
    [
      'equivalent assessed',
      [fact('EQUIVALENT_ASSESSED')],
      { facts: [{ factCode: 'EQUIVALENT_ASSESSED', relation: 'CONTRADICTS' }] },
      'DEPT_HAS_EQUIVALENT',
      'ASK_MORE',
    ],
    ['reserve', [fact('RESERVE_USED')], null, 'BUDGET_WATCH', 'CONSIDER'],
    ['budget', [fact('BUDGET_AFTER', { value: 'USES_RESERVE' })], null, 'BUDGET_WATCH', 'CONSIDER'],
    ['stock', [fact('STOCK_FREE', { value: 3 })], null, 'STOCK_AVAILABLE', 'NO_ISSUE_FOUND'],
    [
      'contrary term',
      [fact('TERM')],
      { facts: [{ factCode: 'TERM', relation: 'CONTRADICTS' }] },
      'REASON_CONTRADICTS_DATA',
      'ASK_MORE',
    ],
  ] satisfies [string, AnalysisFact[], AnalysisReadings | null, string, string][])(
    'derives %s at the specified level',
    (_name, facts, readings, code, level) => {
      const findings = findingsOf({ ...request, facts }, readings);
      expect(findings.map((finding) => finding.code)).toContain(code);
      expect(levelOf(findings)).toBe(level);
    },
  );

  it('combines a short reason and an independently detected duplicate into ASK_MORE', () => {
    const findings = findingsOf({ ...request, businessReason: 'Need license', facts: [fact('SAME_GROUP_HELD')] }, null);
    expect(findings).toContainEqual(expect.objectContaining({ code: 'REASON_NO_TASK', level: 'ASK_MORE' }));
    expect(levelOf(findings)).toBe('ASK_MORE');
  });

  it('never lowers the rule result when a model says the reason is distinct', () => {
    const facts = [fact('SAME_GROUP_OPEN')];
    const findings = findingsOf({ ...request, facts }, { duplicate: 'DISTINCT', reason: 'STATES_TASK' });
    expect(levelOf(findings)).toBe('CONSIDER');
  });

  it('has no issue on a complete reason with no findings', () => {
    expect(levelOf(findingsOf(request, null))).toBe('NO_ISSUE_FOUND');
  });
});
