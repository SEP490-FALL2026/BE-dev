import type { AnalysisReadings } from '../decision-analysis.types';
import type { AnalysisFact, AnalysisFacts } from '../analysis-facts.types';
import { findingsOf } from './analysis-findings.policy';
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
  ] satisfies [string, AnalysisFact[], AnalysisReadings | null, string, string][])(
    'derives %s at the specified level',
    (_name, facts, readings, code, level) => {
      const findings = findingsOf({ ...request, facts }, readings);
      expect(findings.map((finding) => finding.code)).toContain(code);
      expect(levelOf(findings)).toBe(level);
    },
  );

  it.each([
    ['Tôi không có công cụ thiết kế, cần dựng mẫu cho khách hàng.', 'không có công cụ thiết kế'],
    ["I don't have any design software and need one to create a prototype.", "don't have any design software"],
  ])('reads a possession denial of same-group tool with the model disabled', (businessReason, quote) => {
    const held = fact('SAME_GROUP_HELD', {
      label: 'Professional',
      toolName: 'Figma',
      groupName: 'Thiết kế & sáng tạo',
    });
    const findings = findingsOf({ ...request, businessReason, facts: [held] }, null);
    expect(findings).toContainEqual(
      expect.objectContaining({
        code: 'DUP_HELD',
        level: 'ASK_MORE',
        aiReading: { relation: 'CONTRADICTS', quote, quoteB: null },
      }),
    );
  });

  it.each([
    'Tôi chưa từng dùng công cụ thiết kế nào, cần Figma để tạo mẫu.',
    'I have never used any design tools and need one to design a prototype.',
  ])('keeps usage-only denial at CONSIDER without quote (A8): %s', (businessReason) => {
    const held = fact('SAME_GROUP_HELD', {
      label: 'Professional',
      toolName: 'Figma',
      groupName: 'Thiết kế & sáng tạo',
    });
    const findings = findingsOf({ ...request, businessReason, facts: [held] }, null);
    expect(findings).toContainEqual(expect.objectContaining({ code: 'DUP_HELD', level: 'CONSIDER', aiReading: null }));
  });

  it.each([
    "I don't have any spreadsheet tools. I need Figma for mockups.",
    'Tôi không có công cụ nào khác ngoài Figma.',
    'Tôi chưa dùng công cụ nào ngoại trừ Figma.',
    'Tôi không có công cụ nào phù hợp cho dự án này.',
  ])('keeps a qualified denial at CONSIDER: %s', (businessReason) => {
    const held = fact('SAME_GROUP_HELD', {
      label: 'Professional',
      toolName: 'Figma',
      groupName: 'Thiết kế & sáng tạo',
    });
    expect(levelOf(findingsOf({ ...request, businessReason, facts: [held] }, null))).toBe('CONSIDER');
  });

  it.each([
    'Khách hàng không có công cụ thiết kế, nên tôi cần Figma.',
    'Đối tác chưa từng dùng công cụ thiết kế nào, nên tôi cần Figma.',
    'Không phải em chưa dùng công cụ thiết kế nào.',
    'không có công cụ để vẽ mockup cho dự án.',
    'Em không có công cụ thiết kế để vẽ 3D.',
    'Em chưa dùng công cụ thiết kế nào để dựng 3D.',
    'Em chưa bao giờ dùng công cụ thiết kế nào?',
    'It is not that I never used any design tools.',
  ])('leaves a third-party or qualified denial at CONSIDER: %s', (businessReason) => {
    const held = fact('SAME_GROUP_HELD', { label: 'Canva', groupName: 'Thiết kế & sáng tạo' });
    expect(levelOf(findingsOf({ ...request, businessReason, facts: [held] }, null))).toBe('CONSIDER');
  });

  it.each([
    ['Microsoft 365', 'Văn phòng & cộng tác', 'Em chưa từng dùng phần mềm nào của Google nên cần làm quen.'],
    ['Canva', 'Thiết kế & sáng tạo', 'Em chưa dùng công cụ thiết kế nào của Adobe.'],
    ['Canva', 'Thiết kế & sáng tạo', 'Em không có công cụ thiết kế của Adobe nên cần mua.'],
    ['Canva', 'Thiết kế & sáng tạo', 'Em chưa dùng ứng dụng thiết kế nào trên điện thoại.'],
    ['Canva', 'Thiết kế & sáng tạo', 'Em không có công cụ thiết kế 3D nên cần Adobe.'],
    ['Canva', 'Thiết kế & sáng tạo', 'Em không có công cụ thiết kế/đồ họa 2D nên cần Adobe.'],
    ['Canva', 'Thiết kế & sáng tạo', 'I have never used any design tools from Adobe, so I need it.'],
  ])(
    'does not fire on a denial about another owner or an unfinished scope (%s): %s',
    (toolName, groupName, businessReason) => {
      const held = fact('SAME_GROUP_HELD', { label: 'Pro', toolName, groupName });
      expect(levelOf(findingsOf({ ...request, businessReason, facts: [held] }, null))).toBe('CONSIDER');
    },
  );

  it('still fires on a possession denial that names the held tool', () => {
    const held = fact('SAME_GROUP_HELD', { label: 'Pro', toolName: 'Canva', groupName: 'Thiết kế & sáng tạo' });
    const findings = findingsOf(
      { ...request, businessReason: 'Em không có công cụ thiết kế của Canva nên cần Figma.', facts: [held] },
      null,
    );
    expect(findings).toContainEqual(
      expect.objectContaining({
        code: 'DUP_HELD',
        level: 'ASK_MORE',
        aiReading: { relation: 'CONTRADICTS', quote: 'không có công cụ thiết kế', quoteB: null },
      }),
    );
  });

  it.each([
    ['Canva', 'Thiết kế & sáng tạo', 'Em chưa từng dùng công cụ thiết kế nào của Canva.'],
    ['Google Workspace', 'Văn phòng & cộng tác', 'Em chưa từng dùng phần mềm nào của Google.'],
    ['Canva', 'Thiết kế & sáng tạo', 'Em chưa từng dùng phần mềm nào của Canva.'],
    ['Canva', 'Thiết kế & sáng tạo', 'I have never used any design tools from Canva and need one.'],
  ])(
    'keeps usage-only denial naming held tool at CONSIDER without quote (A8) (%s): %s',
    (toolName, groupName, businessReason) => {
      const held = fact('SAME_GROUP_HELD', { label: 'Pro', toolName, groupName });
      const findings = findingsOf({ ...request, businessReason, facts: [held] }, null);
      expect(findings).toContainEqual(
        expect.objectContaining({ code: 'DUP_HELD', level: 'CONSIDER', aiReading: null }),
      );
    },
  );

  it.each([
    'Em chưa dùng phần mềm nào hỗ trợ dựng video 3D nên cần Adobe.',
    'Em chưa dùng ứng dụng nào tốt như Figma.',
    'Em chưa dùng công cụ nào chuyên về dựng phim nên cần Adobe.',
    'Em chưa dùng ứng dụng nào có tính năng cộng tác thời gian thực.',
    'I have never used any design tools that support 3D.',
  ])('does not fire when a qualifying clause follows nào or the tools: %s', (businessReason) => {
    const held = fact('SAME_GROUP_HELD', { label: 'Pro', toolName: 'Canva', groupName: 'Thiết kế & sáng tạo' });
    expect(levelOf(findingsOf({ ...request, businessReason, facts: [held] }, null))).toBe('CONSIDER');
  });

  it.each([
    'Em chưa dùng phần mềm nào cả.',
    'Em chưa dùng phần mềm nào nên cần học Adobe.',
    'Em chưa dùng phần mềm nào của Microsoft.',
    'Em chưa dùng công cụ thiết kế nào bao giờ, cần Figma.',
    'I have never used any design tools and need one.',
    'I have never used any design tools before.',
  ])('keeps usage-only denial at clause end at CONSIDER without quote (A8): %s', (businessReason) => {
    const toolName = businessReason.includes('Microsoft') ? 'Microsoft 365' : 'Canva';
    const groupName = toolName === 'Canva' ? 'Thiết kế & sáng tạo' : 'Văn phòng & cộng tác';
    const held = fact('SAME_GROUP_HELD', { label: 'Pro', toolName, groupName });
    expect(findingsOf({ ...request, businessReason, facts: [held] }, null)).toContainEqual(
      expect.objectContaining({ code: 'DUP_HELD', level: 'CONSIDER', aiReading: null }),
    );
  });

  it.each(['NFC', 'NFD'] as const)('keeps chưa bao giờ dùng in %s at CONSIDER without quote (A8)', (form) => {
    const businessReason = 'Em chưa bao giờ dùng công cụ thiết kế nào.'.normalize(form);
    const held = fact('SAME_GROUP_HELD', { label: 'Canva', groupName: 'Thiết kế & sáng tạo' });
    const findings = findingsOf({ ...request, businessReason, facts: [held] }, null);
    expect(findings[0]).toMatchObject({ level: 'CONSIDER', aiReading: null });
  });

  it('asks about two held plans when only one has an affirmative reading', () => {
    const facts = [fact('SAME_GROUP_HELD', { planId: 'a' }), fact('SAME_GROUP_HELD', { planId: 'b' })];
    const readings: AnalysisReadings = { facts: [{ factCode: 'SAME_GROUP_HELD', relation: 'CONSISTENT' }] };
    expect(findingsOf({ ...request, facts }, readings)[0]).toMatchObject({ code: 'DUP_HELD', level: 'ASK_MORE' });
  });

  it('allows a reason about learning a named tool without a same-group holding', () => {
    expect(findingsOf({ ...request, businessReason: 'chưa dùng Figma bao giờ nên cần học' }, null)).toEqual([]);
  });

  it('uses the term and reason directly even without model readings', () => {
    const source = {
      ...request,
      businessReason: 'Cần phần mềm cho dự án trong hai tháng',
      facts: [fact('TERM', { value: 12 })],
    };
    const term = findingsOf(source, null).find((finding) => finding.code === 'REASON_CONTRADICTS_DATA');
    expect(term).toMatchObject({ level: 'ASK_MORE', aiReading: { quote: 'hai tháng' } });
    expect(
      findingsOf(
        { ...source, facts: [fact('TERM', { value: null })] },
        {
          facts: [{ factCode: 'TERM', relation: 'CONTRADICTS' }],
        },
      ),
    ).toEqual([]);
  });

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

  it('never lowers the minimum risk from deterministic findings', () => {
    const levels = ['NO_ISSUE_FOUND', 'CONSIDER', 'ASK_MORE'];
    const codes = ['SAME_GROUP_HELD', 'DEPT_HAS_EQUIVALENT', 'EQUIVALENT_ASSESSED', 'TERM'] as const;
    const subsets = Array.from({ length: 2 ** codes.length }, (_, mask) =>
      codes.filter((_, index) => (mask & (1 << index)) !== 0),
    );
    for (const selected of subsets) {
      const source = { ...request, facts: selected.map((code) => fact(code)) };
      const minimum = Math.max(0, ...findingsOf(source, null).map(({ level }) => levels.indexOf(level)));
      for (const relation of ['SILENT', 'CONTRADICTS', 'CONSISTENT'] as const) {
        for (const reason of ['STATES_TASK', 'NO_TASK'] as const) {
          const facts = selected.map((factCode) => ({ factCode, relation }));
          expect(levels.indexOf(levelOf(findingsOf(source, { reason, facts })))).toBeGreaterThanOrEqual(minimum);
        }
      }
    }
  });

  it('has no issue on a complete reason with no findings', () => {
    expect(levelOf(findingsOf(request, null))).toBe('NO_ISSUE_FOUND');
  });
});
