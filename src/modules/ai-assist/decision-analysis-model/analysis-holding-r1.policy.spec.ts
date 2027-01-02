import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AnalysisContextV2 } from '../ai-service/ai-contract-v2.types';
import { excludesHeldTool, holdingClaimOf, isDirectPrefix } from './analysis-holding.policy';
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

  it('VD-S10 keeps a single shared escapeRegExp in ai-assist', () => {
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

  it('MUT-W4-7 classifies "không còn quyền" directly as DENIED via holdingClaimOf', () => {
    expect(holdingClaimOf('Em không còn quyền Figma.', ['Figma'])).toBe('DENIED');
  });

  it('excludesHeldTool inspects only the clause and rejects dual denial after stripping exclusion (SPEC 0.10 S5)', () => {
    const reason = 'Phòng khác không có Canva trừ phòng mẫu. Em không có công cụ nào ngoài Canva.';
    expect(excludesHeldTool('Em không có công cụ nào ngoài Canva', ['Canva'], reason)).toBe(true);
    expect(excludesHeldTool('Em không có Canva và không có công cụ nào ngoài bản Canva miễn phí', ['Canva'])).toBe(
      false,
    );
  });
});

describe('SPEC 0.13 S5 allowlist and no-S10 checks (VD-S5p..u)', () => {
  const checkCanva = (reason: string, relation: 'CONSISTENT' | 'CONTRADICTS', quote = reason) =>
    postCheck(
      {
        requests: [
          { ref: 'R001', softwareName: 'PlanBoard', planName: 'Pro', termLabel: null, reason, replyNote: null },
        ],
        facts: [{ id: 'F01', code: 'SAME_GROUP_HELD', requestRef: 'R001', label: 'Canva' }],
        relationTasks: [{ key: 'R001_F01', requestRef: 'R001', factId: 'F01' }],
        pairTasks: [],
        questionSlots: [],
      },
      {
        readings: { R001: { purpose: 'NO_TASK', quote: null } },
        relations: { R001_F01: { relation, quote } },
        pairs: {},
        questions: {},
      },
    )?.relations.R001_F01;

  it.each([
    'Em không có công cụ nào ngoài Canva mà Canva cũng vừa bị thu hồi',
    'Em không có phần mềm gì ngoài Canva mà ghế Canva của em đã bị thu hồi',
  ])('VD-S5p keeps CONTRADICTS when exclusion clause also states held tool was revoked: %s', (reason) => {
    expect(checkCanva(reason, 'CONTRADICTS')).toEqual({ relation: 'CONTRADICTS', quote: reason });
  });

  it.each([
    'Ngoài Canva đã hết hạn thì em không có công cụ gì',
    'Em không còn công cụ nào ngoài Canva đã trả lại tháng trước',
    'Ngoài Canva đã bị khóa em không có phần mềm nào',
    'I have no tools apart from Canva which expired in June',
    'em khong co cong cu gi ngoai Canva da bi cat tu thang 9',
  ])('VD-S5q keeps CONTRADICTS when extra words after excluded tool are not allowlisted: %s', (reason) => {
    expect(checkCanva(reason, 'CONTRADICTS')).toEqual({ relation: 'CONTRADICTS', quote: reason });
  });

  it.each([
    'Em không có công cụ nào, ngoai Canva',
    'Em không có công cụ nào, tru Canva',
    'Em không có công cụ nào, ngoài Canva đang dùng cho khách 한국',
  ])('VD-S5r silences general denial when sentence contains an exception word regardless of marks: %s', (reason) => {
    expect(checkCanva(reason, 'CONTRADICTS', 'Em không có công cụ nào')).toEqual({ relation: 'SILENT', quote: null });
  });

  it.each(['Ghế Canva của em đã bị thu hồi', 'Quyền admin Canva của em đã bị thu hồi', 'Canva của Minh đã bị thu hồi'])(
    'VD-S5s keeps dev behavior without S10 on revoked-seat sentences: %s',
    (reason) => {
      expect(checkCanva(reason, 'CONTRADICTS')).toEqual({ relation: 'SILENT', quote: null });
      expect(checkCanva(reason, 'CONSISTENT')).toEqual({ relation: 'CONSISTENT', quote: reason });
    },
  );

  it('VD-S5s keeps CONTRADICTS when exclusion clause mentions thu hoi', () => {
    const reason = 'Ngoài Canva em không có công cụ nào khác nên khi ghế Canva của em bị thu hồi em không làm được gì';
    expect(checkCanva(reason, 'CONTRADICTS')).toEqual({ relation: 'CONTRADICTS', quote: reason });
  });

  it.each<[string, string]>([
    [
      'Ngoài Canva em đã trả lại tháng trước thì em không có công cụ gì',
      'Ngoài Canva em đã trả lại tháng trước thì em không có công cụ gì',
    ],
    [
      'Ngoài Canva em không còn vào được thì em không có công cụ gì',
      'Ngoài Canva em không còn vào được thì em không có công cụ gì',
    ],
    ['Apart from Canva I lost in March I have no apps', 'Apart from Canva I lost in March I have no apps'],
    ['Em không có công cụ gì ngoài Canva, mà Canva em trả rồi', 'Em không có công cụ gì ngoài Canva'],
    ['Em không có công cụ gì ngoài Canva. Tài khoản đó hết hạn tuần trước rồi', 'Em không có công cụ gì ngoài Canva'],
  ])('VD-S5t keeps CONTRADICTS when subject has extra words or later text loses access: %s', (reason, quote) => {
    expect(checkCanva(reason, 'CONTRADICTS', quote)).toEqual({ relation: 'CONTRADICTS', quote });
  });

  it('VD-S5u keeps CONTRADICTS when remaining clause is not a general tool denial', () => {
    const reason = 'Em không biết dùng gì ngoài Canva';
    expect(checkCanva(reason, 'CONTRADICTS')).toEqual({ relation: 'CONTRADICTS', quote: reason });
  });
});
