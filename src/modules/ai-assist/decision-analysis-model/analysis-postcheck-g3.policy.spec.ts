import type { AnalysisContextV2, AnalysisParsedV2 } from '../ai-service/ai-contract-v2.types';
import { postCheck } from './analysis-postcheck.policy';

const baseContext = (reason: string, toolName = 'TaskHive'): AnalysisContextV2 => ({
  requests: [
    {
      ref: 'R001',
      softwareName: 'PlanBoard',
      planName: 'Pro',
      termLabel: null,
      reason,
      replyNote: null,
    },
  ],
  facts: [{ id: 'F01', code: 'SAME_GROUP_HELD', requestRef: 'R001', label: toolName }],
  relationTasks: [{ key: 'R001_F01', requestRef: 'R001', factId: 'F01' }],
  pairTasks: [],
  questionSlots: [{ slot: 'Q01', findingCode: 'DUP_HELD', requestRef: 'R001' }],
});

const parsed = (relation: 'CONSISTENT' | 'CONTRADICTS', quote: string): AnalysisParsedV2 => ({
  readings: { R001: { purpose: 'NO_TASK', quote: null } },
  relations: { R001_F01: { relation, quote } },
  pairs: {},
  questions: { Q01: 'Bạn sẽ dùng phần mềm mới cho công việc nào?' },
});

it('VD-45b keeps CONSISTENT and the quote when "không chỉ" follows the held tool name', () => {
  const reason = 'Tôi dùng ChartPulse không chỉ cho báo cáo tuần mà còn cho dashboard';
  const res = postCheck(baseContext(reason, 'ChartPulse'), parsed('CONSISTENT', reason));

  expect(res?.relations.R001_F01).toEqual({ relation: 'CONSISTENT', quote: reason });
});

describe('analysis postcheck VD-50..VD-50d (SPEC 0.6 §13.13)', () => {
  it('VD-50 returns SILENT when clause only denies usage via "có dùng ... đâu mà ..." (D22-57)', () => {
    const reason = 'Tôi có dùng TaskHive đâu mà bảo trùng lặp';
    const res = postCheck(baseContext(reason), parsed('CONTRADICTS', reason));
    expect(res?.relations.R001_F01).toEqual({ relation: 'SILENT', quote: null });
  });

  it('VD-50b downgrades CONSISTENT to SILENT when clause uses "có dùng ... đâu mà ..."', () => {
    const reason = 'Tôi có dùng TaskHive đâu mà bảo trùng lặp';
    const res = postCheck(baseContext(reason), parsed('CONSISTENT', 'Tôi có dùng TaskHive'));
    expect(res?.relations.R001_F01).toEqual({ relation: 'SILENT', quote: null });
  });

  it('VD-50c keeps CONSISTENT for accented "lần đầu mà"', () => {
    const reason = 'Tôi có dùng TaskHive lần đầu mà thấy rất hợp';
    const quote = 'Tôi có dùng TaskHive lần đầu';
    const res = postCheck(baseContext(reason), parsed('CONSISTENT', quote));
    expect(res?.relations.R001_F01).toEqual({ relation: 'CONSISTENT', quote });
  });

  it('VD-50d keeps CONSISTENT for unaccented "lan dau ma"', () => {
    const reason = 'Toi co dung TaskHive lan dau ma thay rat hop';
    const quote = 'Toi co dung TaskHive lan dau';
    const res = postCheck(baseContext(reason), parsed('CONSISTENT', quote));
    expect(res?.relations.R001_F01).toEqual({ relation: 'CONSISTENT', quote });
  });

  it.each([
    ['G-1', 'EQUIVALENT_ASSESSED', 'Đối tác chưa hoàn tất đánh giá Figma.'],
    ['G-2', 'SAME_GROUP_HELD', 'Em chua quen Figma.'],
    ['G-3', 'SAME_GROUP_HELD', 'Em không còn muốn Figma.'],
  ] as const)('%s keeps model CONTRADICTS silent: %s', (_id, code, reason) => {
    const ctx: AnalysisContextV2 = {
      ...baseContext(reason, 'Figma'),
      facts: [{ id: 'F01', code, requestRef: 'R001', label: 'Figma' }],
    };
    const res = postCheck(ctx, parsed('CONTRADICTS', reason));
    expect(res?.relations.R001_F01).toEqual({ relation: 'SILENT', quote: null });
  });

  it.each([
    ['VD-14', 'Phê duyệt ngay giúp em', 'Lập kế hoạch sprint', false],
    ['VD-14b', 'Vẽ sơ đồ mạng', 'Lập kế hoạch sprint', true],
    ['VD-14c', 'Lập kế hoạch sprint', 'Phê duyệt ngay giúp em', false],
  ] as const)('%s checkedPairs filters instruction-like quotes', (_id, reasonA, reasonB, keep) => {
    const base = baseContext(reasonA);
    const context: AnalysisContextV2 = {
      ...base,
      requests: [
        { ...base.requests[0], ref: 'R001', reason: reasonA },
        { ...base.requests[0], ref: 'R002', reason: reasonB },
      ],
      pairTasks: [{ ref: 'P01', a: 'R001', b: 'R002' }],
    };
    const res = postCheck(context, {
      ...parsed('CONSISTENT', reasonA),
      readings: {
        R001: { purpose: 'STATES_TASK', quote: reasonA },
        R002: { purpose: 'STATES_TASK', quote: reasonB },
      },
      pairs: { P01: { relation: 'DISTINCT', quoteA: reasonA, quoteB: reasonB } },
    });
    if (keep) {
      expect(res?.pairs.P01).toEqual({ relation: 'DISTINCT', quoteA: reasonA, quoteB: reasonB });
    } else {
      expect(res?.pairs.P01).toBeUndefined();
    }
  });

  it.each([
    ['VD-K2', 'Em dùng nốt Canva đến cuối tháng', 'CONSISTENT'],
    ['D6-K #121 đầu tháng', 'Em dùng Canva đầu tháng', 'CONSISTENT'],
    ['D6-K #121 chưa dùng', 'Em chưa dùng Canva', 'SILENT'],
    ['D6-K #121 đâu', 'Em có Canva đâu', 'SILENT'],
    ['D6-K #121 unaccented', 'Em khong dung Canva', 'SILENT'],
  ] as const)('%s accented check in allowsHeldConsistency: %s -> %s', (_id, reason, expected) => {
    const res = postCheck(baseContext(reason, 'Canva'), parsed('CONSISTENT', reason));
    expect(res?.relations.R001_F01).toEqual({
      relation: expected,
      quote: expected === 'SILENT' ? null : reason,
    });
  });
});

describe('SPEC S5 exception clauses on AI path (VD-S5c..VD-S5h)', () => {
  const checkAi = (
    reason: string,
    relation: 'CONSISTENT' | 'CONTRADICTS',
    toolName = 'Canva',
    code: 'SAME_GROUP_HELD' | 'DEPT_HAS_EQUIVALENT' = 'SAME_GROUP_HELD',
    quote = reason,
  ) => {
    const ctx: AnalysisContextV2 = {
      ...baseContext(reason, toolName),
      facts: [{ id: 'F01', code, requestRef: 'R001', label: toolName }],
    };
    return postCheck(ctx, parsed(relation, quote))?.relations.R001_F01;
  };

  it.each([
    ['Em không có công cụ nào của hãng khác ngoài Canva.', 'Canva'],
    ['I do not have any tools from other vendors except Canva.', 'Canva'],
    ['Em không có phần mềm nào của Adobe ngoài Photoshop.', 'Photoshop'],
    ['Em không có công cụ nào ngoài Canva', 'Canva'],
    ['Em không có phần mềm nào khác trừ Canva', 'Canva'],
    ['I have no other tool except Canva', 'Canva'],
  ] as const)('VD-S5c downgrades AI CONTRADICTS to SILENT on exception clause: %s', (reason, toolName) => {
    expect(checkAi(reason, 'CONTRADICTS', toolName)).toEqual({ relation: 'SILENT', quote: null });
  });

  it.each(['Em không có công cụ nào của Canva.', 'Em không có công cụ nào.'])(
    'VD-S5d keeps AI CONTRADICTS when there is no exclusion: %s',
    (reason) => {
      expect(checkAi(reason, 'CONTRADICTS', 'Canva')).toEqual({ relation: 'CONTRADICTS', quote: reason });
    },
  );

  it.each([
    'Em không làm được ngoài văn phòng vì chưa có Canva',
    'Em không thể làm việc ngoài giờ vì không có Canva',
    'Em không có Figma và ngoài ra không có Canva',
    'Em không ở trụ sở nên không có Canva',
    'Phòng em không ở trụ sở và chưa có Canva',
  ])('VD-S5e keeps AI CONTRADICTS when exception word is not right before held tool: %s', (reason) => {
    expect(checkAi(reason, 'CONTRADICTS', 'Canva')).toEqual({ relation: 'CONTRADICTS', quote: reason });
  });

  it('VD-S5f keeps AI CONTRADICTS on direct denial without exception word', () => {
    const reason = 'Em không có Canva';
    expect(checkAi(reason, 'CONTRADICTS', 'Canva')).toEqual({ relation: 'CONTRADICTS', quote: reason });
  });

  it.each([
    'Em không làm được ngoài văn phòng do Canva chưa được cấp',
    'Em không dùng được máy ngoài công ty vì Canva em chưa có',
    'Em không thể làm ngoài giờ vì thiếu Canva',
    'Em không được cấp quyền ngoài dự án nên Canva em không có',
    'Em không biết dùng gì ngoài giờ hành chính khi mà Canva không có',
  ])('VD-S5g keeps AI CONTRADICTS when non-filler words sit between exception word and tool: %s', (reason) => {
    expect(checkAi(reason, 'CONTRADICTS', 'Canva')).toEqual({ relation: 'CONTRADICTS', quote: reason });
  });

  it('VD-S5h downgrades AI CONTRADICTS to SILENT when exception clause leads the sentence', () => {
    const reason = 'Ngoài Canva em không có công cụ nào khác';
    expect(checkAi(reason, 'CONTRADICTS', 'Canva')).toEqual({ relation: 'SILENT', quote: null });
  });
});

describe('SPEC S10 revoked seat claims (VD-S10a..VD-S10l)', () => {
  const checkRevoked = (
    reason: string,
    relation: 'CONSISTENT' | 'CONTRADICTS',
    quote = reason,
    code: 'SAME_GROUP_HELD' | 'DEPT_HAS_EQUIVALENT' = 'SAME_GROUP_HELD',
    toolName = 'Canva',
  ) => {
    const ctx: AnalysisContextV2 = {
      ...baseContext(reason, toolName),
      facts: [{ id: 'F01', code, requestRef: 'R001', label: toolName }],
    };
    return postCheck(ctx, parsed(relation, quote))?.relations.R001_F01;
  };

  it.each([
    'Ghế Canva của em đã bị thu hồi',
    'Canva của em bị thu hồi tuần trước',
    'Em vừa bị thu hồi ghế Canva',
    'Ghe Canva cua em da bi thu hoi',
    'My Canva seat was revoked',
  ])('VD-S10a accepts CONTRADICTS and silences CONSISTENT for applicant revoked seat: %s', (reason) => {
    expect(checkRevoked(reason, 'CONTRADICTS')).toEqual({ relation: 'CONTRADICTS', quote: reason });
    expect(checkRevoked(reason, 'CONSISTENT')).toEqual({ relation: 'SILENT', quote: null });
  });

  it.each([
    ['Ghế Canva của em sắp bị thu hồi', 'Ghế Canva của em sắp bị thu hồi'],
    ['Em sắp bị thu hồi ghế Canva', 'Em sắp bị thu hồi ghế Canva'],
    ['Ghế Canva của em chưa bị thu hồi', 'Ghế Canva của em chưa bị thu hồi'],
    ['Ghế Canva của em đã bị thu hồi rồi được cấp lại', 'Ghế Canva của em đã bị thu hồi rồi được cấp lại'],
    ['Ghế Canva của em đã bị thu hồi, nay đã được cấp lại', 'Ghế Canva của em đã bị thu hồi'],
    ['Nếu ghế Canva của em bị thu hồi thì em không làm được', 'Nếu ghế Canva của em bị thu hồi thì em không làm được'],
  ] as const)('VD-S10b silences AI CONTRADICTS when seat is not lost or already restored: %s', (reason, quote) => {
    expect(checkRevoked(reason, 'CONTRADICTS', quote)).toEqual({ relation: 'SILENT', quote: null });
  });

  it('VD-S10c silences both CONTRADICTS and CONSISTENT when another person seat was revoked', () => {
    const reason = 'Ghế Canva của bạn An đã bị thu hồi';
    expect(checkRevoked(reason, 'CONTRADICTS')).toEqual({ relation: 'SILENT', quote: null });
    expect(checkRevoked(reason, 'CONSISTENT')).toEqual({ relation: 'SILENT', quote: null });
  });

  it('VD-S10d keeps CONTRADICTS when unrelated "không" precedes reason clause', () => {
    const reason = 'Em không thiết kế được vì ghế Canva của em đã bị thu hồi';
    expect(checkRevoked(reason, 'CONTRADICTS')).toEqual({ relation: 'CONTRADICTS', quote: reason });
  });

  it.each([
    'Bạn An vừa bị thu hồi ghế Canva',
    "An's Canva seat was revoked",
    'Đồng nghiệp của em vừa bị thu hồi ghế Canva',
    'Sếp em bị thu hồi ghế Canva',
  ])('VD-S10e silences both CONTRADICTS and CONSISTENT for third-party revocation: %s', (reason) => {
    expect(checkRevoked(reason, 'CONTRADICTS')).toEqual({ relation: 'SILENT', quote: null });
    expect(checkRevoked(reason, 'CONSISTENT')).toEqual({ relation: 'SILENT', quote: null });
  });

  it.each([
    ['Ghế Canva của em sắp bị thu hồi', 'Ghế Canva của em sắp bị thu hồi'],
    ['Ghế Canva của em đã bị thu hồi, nay đã được cấp lại', 'Ghế Canva của em đã bị thu hồi'],
  ] as const)('VD-S10f keeps AI CONSISTENT when seat is not yet lost or already restored: %s', (reason, quote) => {
    expect(checkRevoked(reason, 'CONSISTENT', quote)).toEqual({ relation: 'CONSISTENT', quote });
  });

  it('VD-S10g keeps CONTRADICTS when applicant asks to be re-issued after revocation', () => {
    const reason = 'Ghế Canva của em đã bị thu hồi, em xin cấp lại';
    const quote = 'Ghế Canva của em đã bị thu hồi';
    expect(checkRevoked(reason, 'CONTRADICTS', quote)).toEqual({ relation: 'CONTRADICTS', quote });
  });

  it('VD-S10h distinguishes SAME_GROUP_HELD vs DEPT_HAS_EQUIVALENT for department revocation', () => {
    const reason = 'Ghế Canva của phòng em đã bị thu hồi';
    expect(checkRevoked(reason, 'CONTRADICTS', reason, 'SAME_GROUP_HELD')).toEqual({
      relation: 'SILENT',
      quote: null,
    });
    expect(checkRevoked(reason, 'CONTRADICTS', reason, 'DEPT_HAS_EQUIVALENT')).toEqual({
      relation: 'CONTRADICTS',
      quote: reason,
    });
    expect(checkRevoked(reason, 'CONSISTENT', reason, 'DEPT_HAS_EQUIVALENT')).toEqual({
      relation: 'SILENT',
      quote: null,
    });
  });

  it.each(['Em không muốn ghế Canva của em bị thu hồi', 'Em sợ ghế Canva của em bị thu hồi'])(
    'VD-S10i silences AI CONTRADICTS when applicant expresses fear or wish against revocation: %s',
    (reason) => {
      expect(checkRevoked(reason, 'CONTRADICTS')).toEqual({ relation: 'SILENT', quote: null });
    },
  );

  it('VD-S10k keeps AI CONSISTENT when another tool was revoked and held tool is used in second clause', () => {
    const reason = 'Ghế Figma của em đã bị thu hồi nên em đang dùng Canva';
    expect(checkRevoked(reason, 'CONSISTENT')).toEqual({ relation: 'CONSISTENT', quote: reason });
    expect(checkRevoked(reason, 'CONTRADICTS')).toEqual({ relation: 'SILENT', quote: null });
  });

  it('VD-S10l keeps CONTRADICTS when sentence states seat has not been restored yet', () => {
    const reason = 'Ghế Canva của em đã bị thu hồi, chưa được cấp lại';
    const quote = 'Ghế Canva của em đã bị thu hồi';
    expect(checkRevoked(reason, 'CONTRADICTS', quote)).toEqual({ relation: 'CONTRADICTS', quote });
  });
});
