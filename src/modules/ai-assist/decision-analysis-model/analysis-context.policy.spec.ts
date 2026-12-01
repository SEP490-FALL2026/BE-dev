import type { AnalysisFacts } from '../decision-analysis/analysis-facts.types';
import { composeAnalysisContext, fingerprintOf } from './analysis-context.policy';
import { toStoredReadings } from './analysis-readings.policy';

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

  it('stores deterministic TERM for measurement without asking the model to read it', () => {
    const parsed = { readings: {}, relations: {}, pairs: {}, questions: {} };
    const context = composeAnalysisContext([source]);
    expect(context.wire.relationTasks).toEqual([]);
    expect(toStoredReadings(context, parsed).relations).toEqual([
      { requestId: source.requestId, lineEmployeeId: null, factCode: 'TERM', relation: 'SILENT', quote: null },
    ]);
    const explicit = composeAnalysisContext([{ ...source, businessReason: 'Needed for six months.' }]);
    expect(toStoredReadings(explicit, parsed).relations).toMatchObject([
      { factCode: 'TERM', relation: 'CONSISTENT', quote: 'six months' },
    ]);
  });

  it('describes a group reason once and keeps at most twelve prioritized employee-fact pairs', () => {
    const group = Array.from({ length: 20 }, (_, index) => ({
      ...source,
      subjectKind: 'GROUP' as const,
      employeeId: 'member-' + index,
      facts: [
        source.facts[0],
        {
          code: index === 19 ? ('SAME_GROUP_HELD' as const) : ('DEPT_HAS_EQUIVALENT' as const),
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
    const stored = toStoredReadings(context, { readings: {}, relations: {}, pairs: {}, questions: {} });
    expect(stored.relations).toEqual(
      group.map(({ requestId, employeeId }) => ({
        requestId,
        lineEmployeeId: employeeId,
        factCode: 'TERM',
        relation: 'SILENT',
        quote: null,
      })),
    );
  });

  it('keeps the shared purpose for group members with only a deterministic term', () => {
    const termOnly = { ...source, subjectKind: 'GROUP' as const, facts: [source.facts[0]] };
    const withQuoteableFacts = Array.from({ length: 12 }, (_, index) => ({
      ...termOnly,
      employeeId: `other-${index}`,
      facts: [source.facts[0], { ...source.facts[1], code: 'DEPT_HAS_EQUIVALENT' as const }],
    }));
    const context = composeAnalysisContext([termOnly, ...withQuoteableFacts]);
    expect(context.wire.relationTasks).toHaveLength(12);
    const reading = { purpose: 'STATES_TASK' as const, quote: 'Prepare operational reporting' };
    expect(
      toStoredReadings(context, { readings: { R001: reading }, relations: {}, pairs: {}, questions: {} }).tasks,
    ).toEqual(expect.arrayContaining([{ ...reading, requestId: source.requestId, lineEmployeeId: source.employeeId }]));
  });
});
