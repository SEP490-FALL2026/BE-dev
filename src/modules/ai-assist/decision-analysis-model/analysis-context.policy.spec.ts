import type { AnalysisFacts } from '../decision-analysis/analysis-facts.types';
import { composeAnalysisContext, fingerprintOf } from './analysis-context.policy';

const source: AnalysisFacts = {
  requestId: 'request-a',
  stepId: 'step-a',
  ticketId: null,
  role: 'NEED',
  employeeId: 'employee',
  subjectKind: 'REQUEST',
  planId: 'plan',
  planName: 'Plan',
  softwareName: 'App',
  businessReason: 'Prepare operational reporting',
  replyNote: null,
  quantity: 1,
  facts: [
    { code: 'TERM', label: 'Xin 12 tháng', source: 'requests', observedAt: '2026-11-30', value: 12 },
    { code: 'BUDGET_AFTER', label: '100000', source: 'budgets', observedAt: '2026-11-30' },
  ],
  policyChecks: [],
};

const fingerprint = (row: AnalysisFacts) => fingerprintOf(composeAnalysisContext([row]), 'v1', 'MODEL');

describe('analysis fingerprint', () => {
  it('ignores amount changes but changes when reason, reply note or step changes', () => {
    const original = fingerprint(source);
    const costChanged = { ...source, facts: [source.facts[0], { ...source.facts[1], label: '200000' }] };
    expect(fingerprint(costChanged)).toBe(original);
    expect(fingerprint({ ...source, businessReason: 'New project reporting' })).not.toBe(original);
    expect(fingerprint({ ...source, replyNote: 'Added rationale' })).not.toBe(original);
    expect(fingerprint({ ...source, role: 'SPEND' })).not.toBe(original);
  });

  it('cuts model fields by Unicode code point and uses opaque request references', () => {
    const context = composeAnalysisContext([{ ...source, businessReason: '😀'.repeat(1001) }]);
    expect([...context.wire.requests[0].reason]).toHaveLength(1000);
    expect(context.wire.requests[0].ref).toBe('R001');
    expect(JSON.stringify(context.wire)).not.toContain('request-a');
  });

  it('describes a group reason once and keeps at most twelve prioritized employee-fact pairs', () => {
    const group = Array.from({ length: 20 }, (_, index) => ({
      ...source,
      subjectKind: 'GROUP' as const,
      employeeId: 'member-' + index,
      facts: [
        {
          code: index === 19 ? ('SAME_GROUP_HELD' as const) : ('TERM' as const),
          label: 'fact ' + index,
          observedAt: '2026-11-30',
          source: 'system' as const,
        },
      ],
    }));
    const context = composeAnalysisContext(group);
    expect(context.wire.requests).toHaveLength(1);
    expect(context.wire.relationTasks).toHaveLength(12);
    expect(context.wire.facts[0]).toMatchObject({ label: 'fact 19', requestRef: 'R001' });
    expect(context.factPeople.get('F01')).toBe('member-19');
  });
});
