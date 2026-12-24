import { readFileSync } from 'node:fs';
import type { AnalysisContextV2 } from '../ai-service/ai-contract-v2.types';
import type { AnalysisFacts } from '../decision-analysis/analysis-facts.types';
import { ruleAnalysisOf } from '../decision-analysis/rules/analysis-rules.policy';
import type { RequestsDecisionFactsApi } from '../../requests/public/requests-decision-facts.api';
import type { RequestAnalysisRepo } from '../invocation/request-analysis.repo';
import { composeAnalysisContext } from './analysis-context.policy';
import { AnalysisModelViewService } from './analysis-model-view.service';
import { postCheck } from './analysis-postcheck.policy';
import { toStoredDeterministicReadings, toStoredReadings } from './analysis-readings.policy';
import type { AnalysisRunService } from './analysis-run.job';
import type { AnalysisWorkService } from './analysis-work.service';

interface VdRelationCase {
  id: string;
  code: 'SAME_GROUP_HELD' | 'DEPT_HAS_EQUIVALENT' | 'EQUIVALENT_ASSESSED';
  label: string;
  softwareName?: string;
  planName?: string;
  reason: string;
  replyNote?: string | null;
  quote: string;
  models: Array<'CONSISTENT' | 'CONTRADICTS' | 'SILENT'>;
  expect: 'CONSISTENT' | 'CONTRADICTS' | 'SILENT';
}

const vdR3 = JSON.parse(readFileSync('test/fixtures/ai-g4-fix/vd-r3.json', 'utf8')) as {
  relations: VdRelationCase[];
  statedTask: Array<{ id: string; reason: string; expect: string | null }>;
};
const vdR4 = JSON.parse(readFileSync('test/fixtures/ai-g4-fix/vd-r4.json', 'utf8')) as {
  relations: VdRelationCase[];
};

function makeContext(c: VdRelationCase): AnalysisContextV2 {
  return {
    requests: [
      {
        ref: 'R001',
        softwareName: c.softwareName ?? 'SketchPad',
        planName: c.planName ?? 'Pro',
        termLabel: null,
        reason: c.reason,
        replyNote: c.replyNote ?? null,
      },
    ],
    facts: [{ id: 'F01', code: c.code, requestRef: 'R001', label: c.label }],
    relationTasks: [{ key: 'R001_F01', requestRef: 'R001', factId: 'F01' }],
    pairTasks: [],
    questionSlots: [],
  };
}

describe('analysis G4-FIX R3 relations (U1, U5, U6)', () => {
  for (const c of vdR3.relations) {
    it(`VD-${c.id} evaluates relation=${c.expect} across models [${c.models.join(', ')}]`, () => {
      const ctx = makeContext(c);
      for (const modelRel of c.models) {
        const res = postCheck(ctx, {
          readings: { R001: { purpose: 'NO_TASK', quote: null } },
          relations: { R001_F01: { relation: modelRel, quote: modelRel === 'SILENT' ? null : c.quote } },
          pairs: {},
          questions: {},
        });
        expect(res?.relations.R001_F01.relation).toBe(c.expect);
      }
    });
  }
});

describe('analysis G4-FIX R4 relations (W1, W2)', () => {
  for (const c of vdR4.relations) {
    it(`VD-${c.id} evaluates relation=${c.expect} across models [${c.models.join(', ')}]`, () => {
      const ctx = makeContext(c);
      for (const modelRel of c.models) {
        const res = postCheck(ctx, {
          readings: { R001: { purpose: 'NO_TASK', quote: null } },
          relations: { R001_F01: { relation: modelRel, quote: modelRel === 'SILENT' ? null : c.quote } },
          pairs: {},
          questions: {},
        });
        expect(res?.relations.R001_F01.relation).toBe(c.expect);
      }
    });
  }
});

describe('analysis G4-FIX R3 statedTask (U3)', () => {
  for (const c of vdR3.statedTask) {
    it(`VD-${c.id} keeps NO_TASK without upgrading (SPEC 0.8 U3)`, () => {
      const ctx: AnalysisContextV2 = {
        requests: [
          {
            ref: 'R001',
            softwareName: 'SketchPad',
            planName: 'Pro',
            termLabel: null,
            reason: c.reason,
            replyNote: null,
          },
        ],
        facts: [],
        relationTasks: [],
        pairTasks: [],
        questionSlots: [],
      };
      const res = postCheck(ctx, {
        readings: { R001: { purpose: 'NO_TASK', quote: null } },
        relations: {},
        pairs: {},
        questions: {},
      });
      expect(res?.readings.R001).toEqual({ purpose: 'NO_TASK', quote: null });
    });
  }
});

describe('analysis G4-FIX R3 VD-T9 (U1, U2, U3 end-to-end)', () => {
  const heldFact = (toolName: string) => ({
    code: 'SAME_GROUP_HELD' as const,
    label: toolName,
    toolName,
    groupName: 'Thiết kế & sáng tạo',
    source: 'system' as const,
    observedAt: '2026-12-23',
  });

  const makeRow = (overrides: Partial<AnalysisFacts> = {}): AnalysisFacts => ({
    requestId: 'req-t9',
    stepId: 'step-t9',
    ticketId: null,
    role: 'NEED',
    employeeId: 'emp-a',
    subjectKind: 'REQUEST',
    planId: 'plan-1',
    planName: 'Pro',
    softwareName: 'SketchPad',
    businessReason: 'Em không có công cụ thiết kế, chỉ có Figma.',
    replyNote: null,
    quantity: 1,
    facts: [heldFact('Figma')],
    policyChecks: [],
    ...overrides,
  });

  it('VD-T9 row 1: model CONSISTENT prevents deterministic overwrite, stores SILENT, card shows ASK_MORE without quote', () => {
    const row = makeRow();
    const ctx = composeAnalysisContext([row]);
    const checked = postCheck(ctx.wire, {
      readings: { R001: { purpose: 'NO_TASK', quote: null } },
      relations: { R001_F01: { relation: 'CONSISTENT', quote: 'chỉ có Figma' } },
      pairs: {},
      questions: Object.fromEntries(ctx.wire.questionSlots.map((s) => [s.slot, 'Bạn có cần thêm công cụ không?'])),
    });
    const stored = toStoredReadings(ctx, checked!);
    expect(stored.relations).toEqual([
      { requestId: 'req-t9', lineEmployeeId: null, factCode: 'SAME_GROUP_HELD', relation: 'SILENT', quote: null },
    ]);
    const card = ruleAnalysisOf(row, {
      reason: 'NO_TASK',
      facts: [{ factCode: 'SAME_GROUP_HELD', relation: 'SILENT' }],
    });
    expect(card.findings.find((f) => f.code === 'DUP_HELD')).toMatchObject({
      level: 'ASK_MORE',
      aiReading: { relation: 'SILENT', quote: null, quoteB: null },
    });
  });

  it('VD-T9 rows 2 & 3: model SILENT or invalid output keeps deterministic CONTRADICTS with quote', () => {
    const row = makeRow();
    const ctx = composeAnalysisContext([row]);
    const checked = postCheck(ctx.wire, {
      readings: { R001: { purpose: 'NO_TASK', quote: null } },
      relations: { R001_F01: { relation: 'SILENT', quote: null } },
      pairs: {},
      questions: Object.fromEntries(ctx.wire.questionSlots.map((s) => [s.slot, 'Bạn có cần thêm công cụ không?'])),
    });
    const stored = toStoredReadings(ctx, checked!);
    expect(stored.relations).toEqual([
      {
        requestId: 'req-t9',
        lineEmployeeId: null,
        factCode: 'SAME_GROUP_HELD',
        relation: 'CONTRADICTS',
        quote: 'không có công cụ thiết kế',
        deterministic: true,
      },
    ]);
    const detOnly = toStoredDeterministicReadings(ctx);
    expect(detOnly?.relations).toEqual(stored.relations);
    const card = ruleAnalysisOf(row, null);
    expect(card.findings.find((f) => f.code === 'DUP_HELD')).toMatchObject({
      level: 'ASK_MORE',
      aiReading: { relation: 'CONTRADICTS', quote: 'không có công cụ thiết kế', quoteB: null },
    });
  });

  it('VD-T9 row 4: group request isolates per-employee U2 through AnalysisModelViewService', async () => {
    const rowA = makeRow({
      requestId: 'grp-t9',
      subjectKind: 'GROUP',
      employeeId: 'emp-a',
      facts: [heldFact('Figma'), heldFact('Canva')],
    });
    const rowB = makeRow({
      requestId: 'grp-t9',
      subjectKind: 'GROUP',
      employeeId: 'emp-b',
      facts: [heldFact('Miro')],
    });
    const ctx = composeAnalysisContext([rowA, rowB]);
    const figmaTask = ctx.wire.relationTasks.find((t) =>
      ctx.wire.facts.find((f) => f.id === t.factId)?.label.includes('Figma'),
    )!;
    const relations = Object.fromEntries(
      ctx.wire.relationTasks.map((t) => [
        t.key,
        t.key === figmaTask.key
          ? { relation: 'CONSISTENT' as const, quote: 'chỉ có Figma' }
          : { relation: 'SILENT' as const, quote: null },
      ]),
    );
    const checked = postCheck(
      ctx.wire,
      {
        readings: { R001: { purpose: 'NO_TASK', quote: null } },
        relations,
        pairs: {},
        questions: Object.fromEntries(ctx.wire.questionSlots.map((s) => [s.slot, 'Bạn có cần thêm công cụ không?'])),
      },
      ctx.factPeople,
    );
    const stored = toStoredReadings(ctx, checked!);
    expect(stored.relations).toEqual([
      { requestId: 'grp-t9', lineEmployeeId: 'emp-a', factCode: 'SAME_GROUP_HELD', relation: 'SILENT', quote: null },
      { requestId: 'grp-t9', lineEmployeeId: 'emp-a', factCode: 'SAME_GROUP_HELD', relation: 'SILENT', quote: null },
      {
        requestId: 'grp-t9',
        lineEmployeeId: 'emp-b',
        factCode: 'SAME_GROUP_HELD',
        relation: 'CONTRADICTS',
        quote: 'không có công cụ thiết kế',
        deterministic: true,
      },
    ]);

    const step = { stepId: 'step-t9', assignedAt: null };
    const record = {
      id: 'an-t9',
      invocationId: 'inv-t9',
      stepId: 'step-t9',
      status: 'DONE',
      providerMode: 'MODEL',
      readings: stored,
    };
    const view = new AnalysisModelViewService(
      { openAnalysisStep: jest.fn().mockResolvedValue(step) } as unknown as RequestsDecisionFactsApi,
      {
        mode: jest.fn().mockResolvedValue('MODEL'),
        prepare: jest.fn().mockResolvedValue({ work: { stepId: 'step-t9' }, facts: [rowA, rowB] }),
      } as unknown as AnalysisWorkService,
      { findLive: jest.fn().mockResolvedValue(record) } as unknown as RequestAnalysisRepo,
      {} as AnalysisRunService,
    );
    const resolved = await view.resolve('GROUP', 'grp-t9', [rowA, rowB]);
    const cardA = ruleAnalysisOf(rowA, resolved.readings.get('grp-t9:emp-a') ?? null);
    const cardB = ruleAnalysisOf(rowB, resolved.readings.get('grp-t9:emp-b') ?? null);
    expect(cardA.findings.find((f) => f.code === 'DUP_HELD')).toMatchObject({
      level: 'ASK_MORE',
      aiReading: { relation: 'SILENT', quote: null, quoteB: null },
    });
    expect(cardB.findings.find((f) => f.code === 'DUP_HELD')).toMatchObject({
      level: 'ASK_MORE',
      aiReading: { relation: 'CONTRADICTS', quote: 'không có công cụ thiết kế', quoteB: null },
    });
  });

  it('VD-T9 rows 5 & 6: expired account stays SILENT (DUP_HELD ASK_MORE) and generic daily work stays NO_TASK (REASON_NO_TASK)', () => {
    const expiredRow = makeRow({ businessReason: 'Em có Figma nhưng tài khoản đã hết hạn.' });
    const expiredCtx = composeAnalysisContext([expiredRow]);
    const expiredChecked = postCheck(expiredCtx.wire, {
      readings: { R001: { purpose: 'NO_TASK', quote: null } },
      relations: { R001_F01: { relation: 'SILENT', quote: null } },
      pairs: {},
      questions: Object.fromEntries(
        expiredCtx.wire.questionSlots.map((s) => [s.slot, 'Bạn có cần thêm công cụ không?']),
      ),
    });
    expect(expiredChecked?.relations.R001_F01).toEqual({ relation: 'SILENT', quote: null });
    const expiredCard = ruleAnalysisOf(expiredRow, {
      reason: 'NO_TASK',
      facts: [{ factCode: 'SAME_GROUP_HELD', relation: 'SILENT' }],
    });
    expect(expiredCard.findings.find((f) => f.code === 'DUP_HELD')?.level).toBe('ASK_MORE');

    const genericRow = makeRow({
      businessReason: 'Cần SketchPad để phục vụ cho công việc hằng ngày.',
      facts: [],
    });
    const genericCtx = composeAnalysisContext([genericRow]);
    const genericChecked = postCheck(genericCtx.wire, {
      readings: { R001: { purpose: 'NO_TASK', quote: null } },
      relations: {},
      pairs: {},
      questions: Object.fromEntries(genericCtx.wire.questionSlots.map((s) => [s.slot, 'Bạn cần dùng cho việc gì?'])),
    });
    expect(genericChecked?.readings.R001).toEqual({ purpose: 'NO_TASK', quote: null });
    const genericCard = ruleAnalysisOf(genericRow, { reason: 'NO_TASK', facts: [] });
    expect(genericCard.findings.some((f) => f.code === 'REASON_NO_TASK')).toBe(true);
  });

  it('prefers CONTRADICTS over U2-downgraded SILENT when one employee has two SAME_GROUP_HELD facts', () => {
    const row = makeRow({
      businessReason: 'Em không có công cụ thiết kế, chỉ có Figma, chưa từng được cấp Canva.',
      facts: [heldFact('Figma'), heldFact('Canva')],
    });
    const card = ruleAnalysisOf(row, {
      reason: 'NO_TASK',
      facts: [
        { factCode: 'SAME_GROUP_HELD', relation: 'SILENT' },
        { factCode: 'SAME_GROUP_HELD', relation: 'CONTRADICTS', quote: 'chưa từng được cấp Canva' },
      ],
    });
    expect(card.findings.find((f) => f.code === 'DUP_HELD')).toMatchObject({
      level: 'ASK_MORE',
      aiReading: { relation: 'CONTRADICTS', quote: 'chưa từng được cấp Canva', quoteB: null },
    });
  });

  it('MUT-W4-1 keeps model CONTRADICTS and its quote when another SAME_GROUP_HELD fact on the same key is CONSISTENT', () => {
    const row = makeRow({
      businessReason: 'Em không có công cụ thiết kế, chỉ có Figma, chưa từng được cấp Canva.',
      facts: [heldFact('Figma'), heldFact('Canva')],
    });
    const ctx = composeAnalysisContext([row]);
    const relations = Object.fromEntries(
      ctx.wire.relationTasks.map((t) => {
        const label = ctx.wire.facts.find((f) => f.id === t.factId)?.label ?? '';
        return [
          t.key,
          label.includes('Figma')
            ? { relation: 'CONSISTENT' as const, quote: 'chỉ có Figma' }
            : { relation: 'CONTRADICTS' as const, quote: 'chưa từng được cấp Canva' },
        ] as const;
      }),
    );
    const checked = postCheck(
      ctx.wire,
      {
        readings: { R001: { purpose: 'NO_TASK', quote: null } },
        relations,
        pairs: {},
        questions: Object.fromEntries(ctx.wire.questionSlots.map((s) => [s.slot, 'Bạn có cần thêm công cụ không?'])),
      },
      ctx.factPeople,
    );
    const stored = toStoredReadings(ctx, checked!);
    expect(stored.relations).toEqual([
      { requestId: 'req-t9', lineEmployeeId: null, factCode: 'SAME_GROUP_HELD', relation: 'SILENT', quote: null },
      {
        requestId: 'req-t9',
        lineEmployeeId: null,
        factCode: 'SAME_GROUP_HELD',
        relation: 'CONTRADICTS',
        quote: 'chưa từng được cấp Canva',
      },
    ]);
  });
});
