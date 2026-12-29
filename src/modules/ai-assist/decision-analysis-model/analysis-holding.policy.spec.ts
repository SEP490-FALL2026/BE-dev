import { readFileSync } from 'node:fs';
import type { AnalysisContextV2 } from '../ai-service/ai-contract-v2.types';
import type { AnalysisFacts } from '../decision-analysis/analysis-facts.types';
import { ruleAnalysisOf } from '../decision-analysis/rules/analysis-rules.policy';
import { composeAnalysisContext } from './analysis-context.policy';
import { postCheck } from './analysis-postcheck.policy';
import { toStoredReadings } from './analysis-readings.policy';

interface VdRelationCase {
  id: string;
  code: 'SAME_GROUP_HELD' | 'DEPT_HAS_EQUIVALENT' | 'EQUIVALENT_ASSESSED';
  label: string;
  softwareName: string;
  planName: string;
  reason: string;
  replyNote: string | null;
  quote: string;
  models: Array<'CONSISTENT' | 'CONTRADICTS' | 'SILENT'>;
  expect: 'CONSISTENT' | 'CONTRADICTS' | 'SILENT';
}

const vd = JSON.parse(readFileSync('test/fixtures/ai-g4-fix/vd.json', 'utf8')) as {
  relations: VdRelationCase[];
  statedTask: Array<{ id: string; reason: string; expect: string | null }>;
};

function makeContext(c: VdRelationCase): AnalysisContextV2 {
  return {
    requests: [
      {
        ref: 'R001',
        softwareName: c.softwareName,
        planName: c.planName,
        termLabel: null,
        reason: c.reason,
        replyNote: c.replyNote,
      },
    ],
    facts: [{ id: 'F01', code: c.code, requestRef: 'R001', label: c.label }],
    relationTasks: [{ key: 'R001_F01', requestRef: 'R001', factId: 'F01' }],
    pairTasks: [],
    questionSlots: [],
  };
}

describe('analysis G4-FIX F6 relations (VD-F11..F14b2, VD-F13d, VD-F17..F17c)', () => {
  for (const c of vd.relations) {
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

  it('VD-F13d resolves reversed plan name through composeAnalysisContext -> postCheck', () => {
    const row: AnalysisFacts = {
      requestId: 'req-1',
      stepId: 'step-1',
      ticketId: null,
      role: 'NEED',
      employeeId: 'emp-1',
      subjectKind: 'REQUEST',
      planId: 'plan-1',
      planName: 'Pro',
      softwareName: 'SketchPad',
      businessReason: 'Tổ chưa từng đánh giá gói Basic của Nimbus',
      replyNote: null,
      quantity: 1,
      facts: [
        {
          code: 'EQUIVALENT_ASSESSED',
          label: 'Basic',
          toolName: 'Nimbus',
          source: 'system',
          observedAt: '2026-12-18',
        },
      ],
      policyChecks: [],
    };
    const ctx = composeAnalysisContext([row]);
    const res = postCheck(ctx.wire, {
      readings: { R001: { purpose: 'NO_TASK', quote: null } },
      relations: { R001_F01: { relation: 'CONTRADICTS', quote: row.businessReason } },
      pairs: {},
      questions: Object.fromEntries(ctx.wire.questionSlots.map((s) => [s.slot, 'Bạn đã thử chưa?'])),
    });
    expect(res?.relations.R001_F01.relation).toBe('CONTRADICTS');
  });

  it('VD-F17 / VD-F17b / VD-F17c stops deterministic denial on "chưa từng dùng" and keeps "không có"', () => {
    const base: AnalysisFacts = {
      requestId: 'req-1',
      stepId: 'step-1',
      ticketId: null,
      role: 'NEED',
      employeeId: 'emp-1',
      subjectKind: 'REQUEST',
      planId: 'plan-1',
      planName: 'Pro',
      softwareName: 'Figma',
      businessReason: 'Tôi chưa từng dùng công cụ thiết kế nào.',
      replyNote: null,
      quantity: 1,
      facts: [
        {
          code: 'SAME_GROUP_HELD',
          label: 'Canva',
          toolName: 'Canva',
          groupName: 'Thiết kế & sáng tạo',
          source: 'system',
          observedAt: '2026-12-18',
        },
      ],
      policyChecks: [],
    };
    const f17 = ruleAnalysisOf(base, null).findings.find((f) => f.code === 'DUP_HELD');
    expect(f17).toMatchObject({ code: 'DUP_HELD', level: 'CONSIDER', aiReading: null });

    const f17bSource: AnalysisFacts = { ...base, businessReason: 'Tôi không có công cụ thiết kế.' };
    const f17b = ruleAnalysisOf(f17bSource, null).findings.find((f) => f.code === 'DUP_HELD');
    expect(f17b).toMatchObject({
      code: 'DUP_HELD',
      level: 'ASK_MORE',
      aiReading: { relation: 'CONTRADICTS', quote: 'không có công cụ thiết kế', quoteB: null },
    });

    const ctx = composeAnalysisContext([base]);
    const checked = postCheck(ctx.wire, {
      readings: { R001: { purpose: 'NO_TASK', quote: null } },
      relations: { R001_F01: { relation: 'CONTRADICTS', quote: base.businessReason } },
      pairs: {},
      questions: Object.fromEntries(ctx.wire.questionSlots.map((s) => [s.slot, 'Bạn đã dùng Canva chưa?'])),
    });
    const stored = toStoredReadings(ctx, checked!);
    expect(stored.relations).toEqual([
      { requestId: 'req-1', factCode: 'SAME_GROUP_HELD', lineEmployeeId: null, relation: 'SILENT', quote: null },
    ]);
    const card = ruleAnalysisOf(base, {
      reason: 'NO_TASK',
      facts: [{ factCode: 'SAME_GROUP_HELD', relation: 'SILENT' }],
    });
    const dup = card.findings.find((f) => f.code === 'DUP_HELD');
    expect(dup?.level).toBe('ASK_MORE');
    expect(dup?.aiReading?.relation).not.toBe('CONTRADICTS');
  });

  it('evaluates group request with two employees independently per each employee fact', () => {
    const baseRow: AnalysisFacts = {
      requestId: 'req-grp',
      stepId: 'step-1',
      ticketId: null,
      role: 'NEED',
      employeeId: 'emp-1',
      subjectKind: 'GROUP',
      planId: 'plan-1',
      planName: 'Pro',
      softwareName: 'SketchPad',
      businessReason: 'Em chưa được cấp PlanBoard để vẽ sơ đồ.',
      replyNote: null,
      quantity: 2,
      facts: [{ code: 'SAME_GROUP_HELD', label: 'Đang giữ PlanBoard', source: 'system', observedAt: '2026-12-18' }],
      policyChecks: [],
    };
    const row2: AnalysisFacts = {
      ...baseRow,
      employeeId: 'emp-2',
      facts: [{ code: 'DEPT_HAS_EQUIVALENT', label: 'Phòng có PlanBoard', source: 'system', observedAt: '2026-12-18' }],
    };
    const ctx = composeAnalysisContext([baseRow, row2]);
    const res = postCheck(
      ctx.wire,
      {
        readings: { R001: { purpose: 'STATES_TASK', quote: baseRow.businessReason } },
        relations: {
          R001_F01: { relation: 'CONTRADICTS', quote: baseRow.businessReason },
          R001_F02: { relation: 'CONTRADICTS', quote: baseRow.businessReason },
        },
        pairs: {},
        questions: Object.fromEntries(ctx.wire.questionSlots.map((s) => [s.slot, 'Nhân viên đã có tài khoản chưa?'])),
      },
      ctx.factPeople,
    );
    expect(res?.relations.R001_F01.relation).toBe('CONTRADICTS');
    expect(res?.relations.R001_F02.relation).toBe('SILENT');
  });

  it('keeps "đề nghị sử dụng Figma" as SILENT instead of AFFIRMED', () => {
    const ctx = makeContext({
      id: 'REV-3',
      code: 'SAME_GROUP_HELD',
      label: 'Đang giữ Figma',
      softwareName: 'SketchPad',
      planName: 'Pro',
      reason: 'Em đề nghị sử dụng Figma để làm wireframe.',
      replyNote: null,
      quote: 'Em đề nghị sử dụng Figma',
      models: ['CONTRADICTS'],
      expect: 'SILENT',
    });
    const res = postCheck(ctx, {
      readings: { R001: { purpose: 'NO_TASK', quote: null } },
      relations: { R001_F01: { relation: 'CONTRADICTS', quote: 'Em đề nghị sử dụng Figma' } },
      pairs: {},
      questions: {},
    });
    expect(res?.relations.R001_F01.relation).toBe('SILENT');
  });

  it('checks semicolon-separated exception clause in general denial before returning CONTRADICTS', () => {
    const ctx = makeContext({
      id: 'REV-4',
      code: 'SAME_GROUP_HELD',
      label: 'Đang giữ Figma',
      softwareName: 'SketchPad',
      planName: 'Pro',
      reason: 'Em không có công cụ nào; ngoại trừ Figma.',
      replyNote: null,
      quote: 'Em không có công cụ nào',
      models: ['CONTRADICTS'],
      expect: 'SILENT',
    });
    const res = postCheck(ctx, {
      readings: { R001: { purpose: 'NO_TASK', quote: null } },
      relations: { R001_F01: { relation: 'CONTRADICTS', quote: 'Em không có công cụ nào' } },
      pairs: {},
      questions: {},
    });
    expect(res?.relations.R001_F01.relation).toBe('SILENT');
  });

  it('matches tool names wrapped in single quotes for both denial and affirmation', () => {
    const deniedCtx = makeContext({
      id: 'REV-5a',
      code: 'SAME_GROUP_HELD',
      label: 'Đang giữ PlanBoard',
      softwareName: 'SketchPad',
      planName: 'Pro',
      reason: "I don't have 'PlanBoard' yet.",
      replyNote: null,
      quote: "I don't have 'PlanBoard'",
      models: ['CONTRADICTS'],
      expect: 'CONTRADICTS',
    });
    const denied = postCheck(deniedCtx, {
      readings: { R001: { purpose: 'NO_TASK', quote: null } },
      relations: { R001_F01: { relation: 'CONTRADICTS', quote: "I don't have 'PlanBoard'" } },
      pairs: {},
      questions: {},
    });
    expect(denied?.relations.R001_F01.relation).toBe('CONTRADICTS');

    const affirmedCtx = makeContext({
      id: 'REV-5b',
      code: 'SAME_GROUP_HELD',
      label: 'Đang giữ PlanBoard',
      softwareName: 'SketchPad',
      planName: 'Pro',
      reason: "I use 'PlanBoard' for maps.",
      replyNote: null,
      quote: "I use 'PlanBoard'",
      models: ['CONTRADICTS'],
      expect: 'SILENT',
    });
    const disagreed = postCheck(affirmedCtx, {
      readings: { R001: { purpose: 'NO_TASK', quote: null } },
      relations: { R001_F01: { relation: 'CONTRADICTS', quote: "I use 'PlanBoard'" } },
      pairs: {},
      questions: {},
    });
    expect(disagreed?.relations.R001_F01.relation).toBe('SILENT');
    const agreed = postCheck(affirmedCtx, {
      readings: { R001: { purpose: 'NO_TASK', quote: null } },
      relations: { R001_F01: { relation: 'CONSISTENT', quote: "I use 'PlanBoard'" } },
      pairs: {},
      questions: {},
    });
    expect(agreed?.relations.R001_F01.relation).toBe('CONSISTENT');
  });
});

describe('analysis G4-FIX F7 statedTask (VD-F15..F15f)', () => {
  for (const c of vd.statedTask) {
    it(`VD-${c.id} resolves NO_TASK statedTask per SPEC`, () => {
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
      if (c.expect === null) {
        expect(res?.readings.R001).toEqual({ purpose: 'NO_TASK', quote: null });
      } else {
        expect(res?.readings.R001).toEqual({ purpose: 'STATES_TASK', quote: c.expect });
      }
    });
  }

  it('does not upgrade fabricated quote (drops key) or instruction-like STATES_TASK downgraded to NO_TASK', () => {
    const reason = 'Nhờ anh phê duyệt để vẽ nhãn hộp quà cho khách.';
    const ctx: AnalysisContextV2 = {
      requests: [{ ref: 'R001', softwareName: 'SketchPad', planName: 'Pro', termLabel: null, reason, replyNote: null }],
      facts: [],
      relationTasks: [],
      pairTasks: [],
      questionSlots: [],
    };
    const fabricated = postCheck(ctx, {
      readings: { R001: { purpose: 'STATES_TASK', quote: 'not in reason' } },
      relations: {},
      pairs: {},
      questions: {},
    });
    expect(fabricated?.readings).not.toHaveProperty('R001');

    const approvalLike = postCheck(ctx, {
      readings: { R001: { purpose: 'STATES_TASK', quote: reason } },
      relations: {},
      pairs: {},
      questions: {},
    });
    expect(approvalLike?.readings.R001).toEqual({ purpose: 'NO_TASK', quote: null });
  });
});
