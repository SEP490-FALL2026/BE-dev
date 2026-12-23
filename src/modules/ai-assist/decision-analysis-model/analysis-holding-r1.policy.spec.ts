import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AnalysisContextV2 } from '../ai-service/ai-contract-v2.types';
import { isDirectPrefix } from './analysis-holding.policy';
import { postCheck } from './analysis-postcheck.policy';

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

const vdR1 = JSON.parse(readFileSync('test/fixtures/ai-g4-fix/vd-r1.json', 'utf8')) as {
  relations: VdRelationCase[];
  statedTask: Array<{ id: string; reason: string; expect: string | null }>;
};
const vdR2 = JSON.parse(readFileSync('test/fixtures/ai-g4-fix/vd-r2.json', 'utf8')) as {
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

describe('analysis G4-FIX R1d relations (VD-R11a..R13)', () => {
  for (const c of vdR1.relations) {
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

  it('keeps SILENT on NOT_USING + DANGLING_DENIAL_RE when model returns CONSISTENT', () => {
    const reason = 'Em không dùng PlanBoard Pro và chưa được cấp tài khoản';
    const ctx = makeContext({
      id: 'R1-REV-1',
      code: 'SAME_GROUP_HELD',
      label: 'Đang giữ PlanBoard',
      softwareName: 'SketchPad',
      planName: 'Pro',
      reason,
      replyNote: null,
      quote: reason,
      models: ['CONSISTENT'],
      expect: 'SILENT',
    });
    const res = postCheck(ctx, {
      readings: { R001: { purpose: 'NO_TASK', quote: null } },
      relations: { R001_F01: { relation: 'CONSISTENT', quote: reason } },
      pairs: {},
      questions: {},
    });
    expect(res?.relations.R001_F01.relation).toBe('SILENT');
  });
});

describe('analysis G4-FIX R2a relations (Q1, VD-S9)', () => {
  for (const c of vdR2.relations) {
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

  it('VD-S9 rejects blocked department modifiers and forbidden words in isDirectPrefix', () => {
    for (const bad of ['Phòng ban', 'Phòng khác', 'Phòng này', 'Phòng kia', 'Em cần', 'Nhóm em xin']) {
      expect(isDirectPrefix(bad)).toBe(false);
    }
    for (const good of ['Phòng kế toán', 'Hiện nay em']) {
      expect(isDirectPrefix(good)).toBe(true);
    }
  });
});

function listNonSpecTsFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...listNonSpecTsFiles(full));
    else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts')) files.push(full);
  }
  return files;
}

describe('analysis G4-FIX R2b statedTask and structure (Q2, VD-S10)', () => {
  for (const c of vdR2.statedTask) {
    it(`VD-${c.id} resolves NO_TASK statedTask per SPEC 0.7`, () => {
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

  it('VD-S10 keeps a single shared escapeRegExp in ai-assist and extracts statedTaskOf into analysis-stated-task.policy.ts', () => {
    const statedTaskPath = 'src/modules/ai-assist/decision-analysis-model/analysis-stated-task.policy.ts';
    expect(existsSync(statedTaskPath)).toBe(true);
    expect(readFileSync(statedTaskPath, 'utf8')).toMatch(/export function statedTaskOf\(/u);
    expect(
      readFileSync('src/modules/ai-assist/decision-analysis-model/analysis-holding.policy.ts', 'utf8'),
    ).not.toMatch(/function statedTaskOf\(/u);
    const defs = listNonSpecTsFiles('src/modules/ai-assist').filter((file) =>
      /(?:function\s+escapeRegExp\b|const\s+escapeRegExp\s*=)/u.test(readFileSync(file, 'utf8')),
    );
    expect(defs).toHaveLength(1);
  });
});

describe('analysis G4-FIX R1d statedTask (VD-R15a..R15e, VD-R23)', () => {
  for (const c of vdR1.statedTask) {
    it(`VD-${c.id} resolves NO_TASK statedTask per SPEC 0.6`, () => {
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

  it('VD-R23 keeps NO_TASK when concrete purpose is inside a sentence containing APPROVAL_WORDS', () => {
    const reason = 'Xin SketchPad để vẽ nhãn hộp quà, nhờ anh phê duyệt.';
    const ctx: AnalysisContextV2 = {
      requests: [{ ref: 'R001', softwareName: 'SketchPad', planName: 'Pro', termLabel: null, reason, replyNote: null }],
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

  it('VD-R25 evaluates direct prefix linearly under 200ms for 1000-repetition strings', () => {
    expect(isDirectPrefix('Hiện nay em cũng')).toBe(true);
    for (const chunk of ['hiện nay ', 'em đang vẫn còn ', 'phòng a b ']) {
      const sample = chunk.repeat(1000);
      const start = performance.now();
      const matched = isDirectPrefix(sample);
      const elapsedMs = performance.now() - start;
      expect(matched).toBe(false);
      expect(elapsedMs).toBeLessThan(200);
    }
  });
});
