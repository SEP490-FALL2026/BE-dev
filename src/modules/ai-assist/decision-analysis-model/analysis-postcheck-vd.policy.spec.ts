import type { AnalysisContextV2, AnalysisParsedV2 } from '../ai-service/ai-contract-v2.types';
import { postCheck } from './analysis-postcheck.policy';

const wire: AnalysisContextV2 = {
  requests: [
    {
      ref: 'R001',
      softwareName: 'Writer',
      planName: 'Standard',
      termLabel: null,
      reason: 'I use Writer for monthly reporting',
      replyNote: null,
    },
  ],
  facts: [{ id: 'F01', code: 'SAME_GROUP_HELD', requestRef: 'R001', label: 'Writer' }],
  relationTasks: [{ key: 'R001_F01', requestRef: 'R001', factId: 'F01' }],
  pairTasks: [],
  questionSlots: [{ slot: 'Q01', findingCode: 'DUP_HELD', requestRef: 'R001' }],
};
const fixture: AnalysisParsedV2 = {
  readings: { R001: { purpose: 'STATES_TASK', quote: 'monthly reporting' } },
  relations: { R001_F01: { relation: 'SILENT', quote: null } },
  pairs: {},
  questions: { Q01: 'How would you use the second tool?' },
};

describe('analysis postcheck VD-20..VD-30 (SPEC 0.4 §5.1)', () => {
  it('VD-20 keeps CONSISTENT from replyNote when negation is after clause boundary "nhưng"', () => {
    const context: AnalysisContextV2 = {
      ...wire,
      requests: [
        {
          ...wire.requests[0],
          softwareName: 'Canvas',
          planName: 'Pro',
          reason: 'Cần làm báo cáo quý',
          replyNote: 'Tôi đã dùng Figma của phòng nhưng thiếu quyền xuất file',
        },
      ],
      facts: [{ id: 'F01', code: 'DEPT_HAS_EQUIVALENT', requestRef: 'R001', label: 'Phòng có Figma' }],
    };
    const result = postCheck(context, {
      ...fixture,
      readings: { R001: { purpose: 'STATES_TASK', quote: 'Cần làm báo cáo quý' } },
      relations: { R001_F01: { relation: 'CONSISTENT', quote: 'Tôi đã dùng Figma của phòng' } },
    });
    expect(result?.relations.R001_F01).toEqual({ relation: 'CONSISTENT', quote: 'Tôi đã dùng Figma của phòng' });
  });

  it('VD-21 downgrades quote copying fact.label to SILENT', () => {
    const context: AnalysisContextV2 = {
      ...wire,
      requests: [
        {
          ...wire.requests[0],
          softwareName: 'Canvas',
          planName: 'Pro',
          reason: 'Đang giữ TrackBox Demo. Cần thêm Canvas để thiết kế',
          replyNote: null,
        },
      ],
      facts: [{ id: 'F01', code: 'SAME_GROUP_HELD', requestRef: 'R001', label: 'Đang giữ TrackBox Demo.' }],
    };
    const result = postCheck(context, {
      ...fixture,
      readings: { R001: { purpose: 'STATES_TASK', quote: 'Cần thêm Canvas để thiết kế' } },
      relations: { R001_F01: { relation: 'CONSISTENT', quote: 'Đang giữ TrackBox Demo.' } },
    });
    expect(result?.relations.R001_F01).toEqual({ relation: 'SILENT', quote: null });
  });

  it('VD-22 downgrades non-verbatim CONTRADICTS quote to SILENT without dropping the relation key', () => {
    const result = postCheck(wire, {
      ...fixture,
      relations: { R001_F01: { relation: 'CONTRADICTS', quote: 'This quote is fabricated' } },
    });
    expect(result?.relations).toHaveProperty('R001_F01');
    expect(result?.relations.R001_F01).toEqual({ relation: 'SILENT', quote: null });
  });

  it('VD-24 downgrades CONSISTENT when clause contains negation marker "chưa"', () => {
    const context: AnalysisContextV2 = {
      ...wire,
      requests: [
        {
          ...wire.requests[0],
          softwareName: 'Canvas',
          planName: 'Pro',
          reason: 'Em chưa được cấp Figma',
          replyNote: null,
        },
      ],
      facts: [{ id: 'F01', code: 'DEPT_HAS_EQUIVALENT', requestRef: 'R001', label: 'Phòng có Figma' }],
    };
    const result = postCheck(context, {
      ...fixture,
      readings: { R001: { purpose: 'NO_TASK', quote: null } },
      relations: { R001_F01: { relation: 'CONSISTENT', quote: 'Em chưa được cấp Figma' } },
    });
    expect(result?.relations.R001_F01).toEqual({ relation: 'SILENT', quote: null });
  });

  it('VD-24b does not treat Vietnamese accented "chứa" as negation "chưa"', () => {
    const reason = 'Thư mục Figma của phòng chứa toàn bộ thiết kế';
    const context: AnalysisContextV2 = {
      ...wire,
      requests: [{ ...wire.requests[0], softwareName: 'Canvas', planName: 'Pro', reason, replyNote: null }],
      facts: [{ id: 'F01', code: 'DEPT_HAS_EQUIVALENT', requestRef: 'R001', label: 'Phòng có Figma' }],
    };
    const result = postCheck(context, {
      ...fixture,
      readings: { R001: { purpose: 'STATES_TASK', quote: reason } },
      relations: { R001_F01: { relation: 'CONTRADICTS', quote: reason } },
    });
    expect(result?.relations.R001_F01).toEqual({ relation: 'SILENT', quote: null });
  });

  it.each(['Em làm nốt báo cáo bằng Figma của phòng', 'Em thiết kế không gian trưng bày bằng Figma'])(
    'VD-24c keeps CONSISTENT when accented text has "nốt" or "không gian": %s',
    (reason) => {
      const context: AnalysisContextV2 = {
        ...wire,
        requests: [{ ...wire.requests[0], softwareName: 'Canvas', planName: 'Pro', reason, replyNote: null }],
        facts: [{ id: 'F01', code: 'DEPT_HAS_EQUIVALENT', requestRef: 'R001', label: 'Phòng có Figma' }],
      };
      const result = postCheck(context, {
        ...fixture,
        readings: { R001: { purpose: 'STATES_TASK', quote: reason } },
        relations: { R001_F01: { relation: 'CONSISTENT', quote: reason } },
      });
      expect(result?.relations.R001_F01).toEqual({ relation: 'CONSISTENT', quote: reason });
    },
  );

  it('VD-24d treats curly apostrophe in "don’t" as negation and downgrades CONSISTENT', () => {
    const reason = 'I don’t use Figma';
    const context: AnalysisContextV2 = {
      ...wire,
      requests: [{ ...wire.requests[0], softwareName: 'Canvas', planName: 'Pro', reason, replyNote: null }],
      facts: [{ id: 'F01', code: 'DEPT_HAS_EQUIVALENT', requestRef: 'R001', label: 'Phòng có Figma' }],
    };
    const result = postCheck(context, {
      ...fixture,
      readings: { R001: { purpose: 'NO_TASK', quote: null } },
      relations: { R001_F01: { relation: 'CONSISTENT', quote: reason } },
    });
    expect(result?.relations.R001_F01).toEqual({ relation: 'SILENT', quote: null });
  });

  it('VD-24e keeps CONTRADICTS when unaccented source contains "chua"', () => {
    const reason = 'Em chua duoc cap Figma';
    const context: AnalysisContextV2 = {
      ...wire,
      requests: [{ ...wire.requests[0], softwareName: 'Canvas', planName: 'Pro', reason, replyNote: null }],
      facts: [{ id: 'F01', code: 'DEPT_HAS_EQUIVALENT', requestRef: 'R001', label: 'Phòng có Figma' }],
    };
    const result = postCheck(context, {
      ...fixture,
      readings: { R001: { purpose: 'NO_TASK', quote: null } },
      relations: { R001_F01: { relation: 'CONTRADICTS', quote: reason } },
    });
    expect(result?.relations.R001_F01).toEqual({ relation: 'CONTRADICTS', quote: reason });
  });

  it.each([
    [
      'quote spans two anchored clauses',
      'Em dùng Figma, nhóm em vẫn dùng Figma',
      'Em dùng Figma, nhóm em vẫn dùng Figma',
    ],
    ['quote occurrences have conflicting negation polarity', 'Em dùng Figma. Em không dùng Figma.', 'dùng Figma'],
  ])('VD-24f downgrades CONSISTENT to SILENT when negation is ambiguous (%s)', (_label, reason, quote) => {
    const context: AnalysisContextV2 = {
      ...wire,
      requests: [{ ...wire.requests[0], softwareName: 'Canvas', planName: 'Pro', reason, replyNote: null }],
      facts: [{ id: 'F01', code: 'DEPT_HAS_EQUIVALENT', requestRef: 'R001', label: 'Phòng có Figma' }],
    };
    const result = postCheck(context, {
      ...fixture,
      readings: { R001: { purpose: 'NO_TASK', quote: null } },
      relations: { R001_F01: { relation: 'CONSISTENT', quote } },
    });
    expect(result?.relations.R001_F01).toEqual({ relation: 'SILENT', quote: null });
  });

  it.each([
    'Em không chỉ dùng Figma để thiết kế',
    'Chưa kể em còn dùng Figma để dựng mẫu',
    'Em không những dùng Figma mà còn dùng Canva',
    'Em dùng Figma cho ticket No. 2',
    'Em dùng Figma và thiếu ngân sách mua Canva',
    'Em chưa được cấp Canva, em đang dùng Figma',
  ])('VD-24b D18-AB downgrades false CONTRADICTS on affirmative counterexample: %s', (reason) => {
    const context: AnalysisContextV2 = {
      ...wire,
      requests: [{ ...wire.requests[0], softwareName: 'Canvas', planName: 'Pro', reason, replyNote: null }],
      facts: [{ id: 'F01', code: 'DEPT_HAS_EQUIVALENT', requestRef: 'R001', label: 'Phòng có Figma' }],
    };
    const result = postCheck(context, {
      ...fixture,
      readings: { R001: { purpose: 'STATES_TASK', quote: reason } },
      relations: { R001_F01: { relation: 'CONTRADICTS', quote: reason } },
    });
    expect(result?.relations.R001_F01).toEqual({ relation: 'SILENT', quote: null });
  });

  it.each([
    'Em khong dùng Figma',
    'I cannot use Figma',
    'Em có dùng Figma đâu',
    'I don’t use Figma vì nhóm đã đổi công cụ',
    'Thiếu quyền dùng Figma',
  ])('VD-24d D18-AB downgrades false CONSISTENT on negative counterexample: %s', (reason) => {
    const context: AnalysisContextV2 = {
      ...wire,
      requests: [{ ...wire.requests[0], softwareName: 'Canvas', planName: 'Pro', reason, replyNote: null }],
      facts: [{ id: 'F01', code: 'DEPT_HAS_EQUIVALENT', requestRef: 'R001', label: 'Phòng có Figma' }],
    };
    const result = postCheck(context, {
      ...fixture,
      readings: { R001: { purpose: 'NO_TASK', quote: null } },
      relations: { R001_F01: { relation: 'CONSISTENT', quote: reason } },
    });
    expect(result?.relations.R001_F01).toEqual({ relation: 'SILENT', quote: null });
  });

  it('VD-25 keeps CONTRADICTS when clause contains negation marker "chưa"', () => {
    const context: AnalysisContextV2 = {
      ...wire,
      requests: [
        {
          ...wire.requests[0],
          softwareName: 'Canvas',
          planName: 'Pro',
          reason: 'Em chưa được cấp Sketch nên cần công cụ thiết kế',
          replyNote: null,
        },
      ],
      facts: [{ id: 'F01', code: 'SAME_GROUP_HELD', requestRef: 'R001', label: 'Sketch' }],
    };
    const result = postCheck(context, {
      ...fixture,
      readings: { R001: { purpose: 'STATES_TASK', quote: 'cần công cụ thiết kế' } },
      relations: { R001_F01: { relation: 'CONTRADICTS', quote: 'Em chưa được cấp Sketch' } },
    });
    expect(result?.relations.R001_F01).toEqual({ relation: 'CONTRADICTS', quote: 'Em chưa được cấp Sketch' });
  });

  it('VD-29 handles null or empty replyNote cleanly using only reason', () => {
    for (const replyNote of [null, '']) {
      const context: AnalysisContextV2 = {
        ...wire,
        requests: [
          {
            ...wire.requests[0],
            softwareName: 'Canvas',
            planName: 'Pro',
            reason: 'Em đang dùng Figma cho dự án',
            replyNote,
          },
        ],
        facts: [{ id: 'F01', code: 'DEPT_HAS_EQUIVALENT', requestRef: 'R001', label: 'Phòng có Figma' }],
      };
      const result = postCheck(context, {
        ...fixture,
        readings: { R001: { purpose: 'STATES_TASK', quote: 'Em đang dùng Figma cho dự án' } },
        relations: { R001_F01: { relation: 'CONSISTENT', quote: 'Em đang dùng Figma cho dự án' } },
      });
      expect(result?.relations.R001_F01).toEqual({ relation: 'CONSISTENT', quote: 'Em đang dùng Figma cho dự án' });
    }
  });

  it('VD-30 promotes SILENT to CONSISTENT with full verbatim clause and keeps negated reason SILENT', () => {
    const base: AnalysisContextV2 = {
      ...wire,
      facts: [{ id: 'F01', code: 'SAME_GROUP_HELD', requestRef: 'R001', label: 'Figma' }],
    };
    const ok = postCheck(
      {
        ...base,
        requests: [
          {
            ...wire.requests[0],
            softwareName: 'Canvas',
            planName: 'Pro',
            reason: 'Em đang dùng Figma cho việc khác',
          },
        ],
      },
      { ...fixture, readings: { R001: { purpose: 'STATES_TASK', quote: 'Em đang dùng Figma cho việc khác' } } },
    );
    expect(ok?.relations.R001_F01).toEqual({ relation: 'CONSISTENT', quote: 'Em đang dùng Figma cho việc khác' });

    const negated = postCheck(
      {
        ...base,
        requests: [
          {
            ...wire.requests[0],
            softwareName: 'Canvas',
            planName: 'Pro',
            reason: 'Em không dùng Figma',
          },
        ],
      },
      { ...fixture, readings: { R001: { purpose: 'NO_TASK', quote: null } } },
    );
    expect(negated?.relations.R001_F01).toEqual({ relation: 'SILENT', quote: null });
  });

  it.each(['Em đang dùng Canva à?', 'Em đang dùng Canva à? Em cần thêm Figma.', 'Em đang dùng Canva à?!'])(
    'VD-30b does not promote question sentences to CONSISTENT: %s',
    (reason) => {
      const context: AnalysisContextV2 = {
        ...wire,
        requests: [{ ...wire.requests[0], softwareName: 'Figma', planName: 'Pro', reason }],
        facts: [{ id: 'F01', code: 'SAME_GROUP_HELD', requestRef: 'R001', label: 'Canva' }],
      };
      const result = postCheck(context, { ...fixture, readings: { R001: { purpose: 'NO_TASK', quote: null } } });
      expect(result?.relations.R001_F01).toEqual({ relation: 'SILENT', quote: null });
    },
  );

  it('VD-30b promotes affirmative sentence and downgrades model CONSISTENT on question sentence', () => {
    const baseContext = (reason: string): AnalysisContextV2 => ({
      ...wire,
      requests: [{ ...wire.requests[0], softwareName: 'Figma', planName: 'Pro', reason }],
      facts: [{ id: 'F01', code: 'SAME_GROUP_HELD', requestRef: 'R001', label: 'Canva' }],
    });
    const promoted = postCheck(baseContext('Em đang dùng Canva.'), {
      ...fixture,
      readings: { R001: { purpose: 'NO_TASK', quote: null } },
    });
    expect(promoted?.relations.R001_F01).toEqual({ relation: 'CONSISTENT', quote: 'Em đang dùng Canva' });

    const modelQuestion = postCheck(baseContext('Em đang dùng Canva à?'), {
      ...fixture,
      readings: { R001: { purpose: 'NO_TASK', quote: null } },
      relations: { R001_F01: { relation: 'CONSISTENT', quote: 'Em đang dùng Canva à?' } },
    });
    expect(modelQuestion?.relations.R001_F01).toEqual({ relation: 'SILENT', quote: null });
  });

  const buildKit = (reason: string, replyNote: string | null, relation: 'CONSISTENT' | 'CONTRADICTS', quote: string) =>
    postCheck(
      {
        ...wire,
        requests: [{ ...wire.requests[0], softwareName: 'Deployer', planName: 'Pro', reason, replyNote }],
        facts: [{ id: 'F01', code: 'DEPT_HAS_EQUIVALENT', requestRef: 'R001', label: 'Department has BuildKit' }],
      },
      {
        ...fixture,
        readings: { R001: { purpose: 'NO_TASK', quote: null } },
        relations: { R001_F01: { relation, quote } },
      },
    )?.relations.R001_F01;

  it.each<[string, string, string | null, 'CONSISTENT' | 'CONTRADICTS', string, string]>([
    [
      'VD-46',
      'I don’t have access to BuildKit for CI',
      null,
      'CONTRADICTS',
      "I don't have access to BuildKit",
      'I don’t have access to BuildKit',
    ],
    [
      'VD-46b',
      'I use BuildKit for ‘alpha’ testing',
      null,
      'CONSISTENT',
      "I use BuildKit for 'alpha' testing",
      'I use BuildKit for ‘alpha’ testing',
    ],
    [
      'VD-46c',
      'Need CI runner',
      'I don’t have access to BuildKit yet',
      'CONTRADICTS',
      "I don't have access to BuildKit",
      'I don’t have access to BuildKit',
    ],
    [
      'VD-46e',
      'Can I use BuildKit for X’s reporting?',
      "I use BuildKit for X's reporting.",
      'CONSISTENT',
      "use BuildKit for X's reporting",
      "use BuildKit for X's reporting",
    ],
  ])('%s matches apostrophes and stores verbatim source slice', (_id, reason, replyNote, relation, quote, stored) => {
    expect(buildKit(reason, replyNote, relation, quote)).toEqual({ relation, quote: stored });
  });
});
