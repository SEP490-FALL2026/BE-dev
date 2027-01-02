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

  it.each([
    'Phòng chưa dự trù Canva nên em không có',
    'Quý này chưa dự trù Canva nên em chưa được cấp',
    'Em làm ở phòng đối ngoại Canva chưa được cấp',
  ])('VD-S5i keeps AI CONTRADICTS when accented text has trù/ngoại instead of trừ/ngoài: %s', (reason) => {
    expect(checkAi(reason, 'CONTRADICTS', 'Canva')).toEqual({ relation: 'CONTRADICTS', quote: reason });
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

  it.each([
    'Em không có Canva vì đã bị thu hồi',
    'Em không còn ghế Canva do bị thu hồi tháng trước',
    'Em chưa có Canva vì tài khoản cũ bị thu hồi',
    'Canva em không có vì bị thu hồi rồi',
    'Em khong con Canva vi da bi thu hoi thang truoc',
    'I no longer have Canva since it was revoked',
    'I can no longer sign in to Canva now that my emergency seat was revoked',
    'Em không có Canva dù ghế Canva chưa bị thu hồi',
  ])('VD-S10m keeps CONTRADICTS when existing denial or fallback negation holds: %s', (reason) => {
    expect(checkRevoked(reason, 'CONTRADICTS')).toEqual({ relation: 'CONTRADICTS', quote: reason });
  });

  it('VD-S10m keeps CONTRADICTS on verbatim saved AI case for Velnori 215', () => {
    const reason = 'I can no longer sign in to Velnori 215 now that my emergency seat was revoked';
    expect(checkRevoked(reason, 'CONTRADICTS', reason, 'SAME_GROUP_HELD', 'Velnori 215')).toEqual({
      relation: 'CONTRADICTS',
      quote: reason,
    });
  });

  it.each([
    'Em không làm được vì ghế Canva của phòng em đã bị thu hồi',
    'Em xin Figma vì ghế Canva của phòng em đã bị thu hồi',
    'Em xin Figma vì phòng em đã bị thu hồi ghế Canva',
  ])('VD-S10n uses matched department revocation subject over leading self pronoun: %s', (reason) => {
    expect(checkRevoked(reason, 'CONTRADICTS', reason, 'SAME_GROUP_HELD')).toEqual({ relation: 'SILENT', quote: null });
    expect(checkRevoked(reason, 'CONTRADICTS', reason, 'DEPT_HAS_EQUIVALENT')).toEqual({
      relation: 'CONTRADICTS',
      quote: reason,
    });
  });

  it.each([
    'Bạn An có ghế Canva bị thu hồi',
    'Anh Nam báo Canva đã bị thu hồi',
    'Đồng nghiệp em dùng Canva bị thu hồi nên nhờ em làm giúp',
    'Laptop cài Canva đã bị thu hồi',
  ])('VD-S10p silences CONTRADICTS when unowned tool revocation is mid-clause: %s', (reason) => {
    expect(checkRevoked(reason, 'CONTRADICTS')).toEqual({ relation: 'SILENT', quote: null });
  });

  it.each([
    ['Canva của em đã bị thu hồi, nay đã được IT cấp lại', 'Canva của em đã bị thu hồi'],
    ['Canva của em đã bị thu hồi, em đã xin và được cấp lại', 'Canva của em đã bị thu hồi'],
    ['Canva của em đã bị thu hồi, không lâu sau đã được cấp lại', 'Canva của em đã bị thu hồi'],
    ['Canva của em đã bị thu hồi, hôm nay IT cấp lại rồi', 'Canva của em đã bị thu hồi'],
    ['Ghế Canva của em đã bị thu hồi. Hôm nay đã được cấp lại.', 'Ghế Canva của em đã bị thu hồi'],
  ] as const)('VD-S10q silences CONTRADICTS when seat is restored anywhere later in reason: %s', (reason, quote) => {
    expect(checkRevoked(reason, 'CONTRADICTS', quote)).toEqual({ relation: 'SILENT', quote: null });
  });

  it.each([
    'Canva của em đã bị thu hồi, đang chờ được cấp lại',
    'Canva của em đã bị thu hồi, hy vọng sớm được cấp lại',
    'Canva của em đã bị thu hồi, em cần được cấp lại',
    'Canva của em đã bị thu hồi, mong được cấp lại sớm',
  ])('VD-S10r keeps CONTRADICTS when blocker stands immediately before restored phrase: %s', (reason) => {
    expect(checkRevoked(reason, 'CONTRADICTS')).toEqual({ relation: 'CONTRADICTS', quote: reason });
  });

  it.each([
    'Em đang giữ Canva vì ghế Figma đã bị thu hồi',
    'Em đang dùng Canva do Figma của em bị thu hồi',
    'Em vẫn dùng Canva và ghế Figma của em đã bị thu hồi',
    'I still use Canva because my Figma seat was revoked',
    'Ghế Figma của em đã bị thu hồi vì em đã có Canva',
  ])('VD-S10s keeps CONSISTENT when applicant affirms holding Canva while Figma was revoked: %s', (reason) => {
    expect(checkRevoked(reason, 'CONSISTENT')).toEqual({ relation: 'CONSISTENT', quote: reason });
  });

  it.each([
    'Vì một số lý do ghế Canva của em đã bị thu hồi',
    'Theo hồ sơ thì ghế Canva của em đã bị thu hồi',
    'Như em đã nêu ở phiếu trước thì ghế Canva của em đã bị thu hồi',
    'I moved teams so my Canva seat was revoked',
  ])('VD-S10t keeps CONTRADICTS on accented số/sơ/nêu and English so: %s', (reason) => {
    expect(checkRevoked(reason, 'CONTRADICTS')).toEqual({ relation: 'CONTRADICTS', quote: reason });
  });

  it.each([
    ['Ghế Canva của em đã được thu hồi', 'CONTRADICTS'],
    ['Em đã được thu hồi ghế Canva', 'CONTRADICTS'],
    ['Ghế Canva của em chưa được thu hồi', 'SILENT'],
  ] as const)('VD-S10u handles "được thu hồi" phrasing: %s -> %s', (reason, expected) => {
    expect(checkRevoked(reason, 'CONTRADICTS')).toEqual({
      relation: expected,
      quote: expected === 'SILENT' ? null : reason,
    });
  });
});
