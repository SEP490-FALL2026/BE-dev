import type { AnalysisContextV2, AnalysisParsedV2 } from '../ai-service/ai-contract-v2.types';
import { findingsOf } from '../decision-analysis/rules/analysis-findings.policy';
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

describe('analysis postcheck relations', () => {
  describe('a department-equivalent fact that carries only the application name', () => {
    const deptContext = (
      software: string,
      plan: string,
      reason: string,
      label = 'ChatGPT',
      code: AnalysisContextV2['facts'][number]['code'] = 'DEPT_HAS_EQUIVALENT',
    ): AnalysisContextV2 => ({
      ...wire,
      requests: [{ ...wire.requests[0], softwareName: software, planName: plan, reason }],
      facts: [{ ...wire.facts[0], code, label }],
    });
    const relationOf = (context: AnalysisContextV2, relation: string, quote: string | null) =>
      postCheck(context, { ...fixture, relations: { R001_F01: { relation, quote } } })?.relations.R001_F01;
    const silent = { relation: 'SILENT', quote: null };

    it.each([
      ['X04', 'Plus', 'Em dùng ChatGPT Plus để soạn tài liệu.', 'ChatGPT Plus'],
      ['X04 short quote', 'Plus', 'Em dùng ChatGPT Plus để soạn tài liệu.', 'ChatGPT'],
      ['N03', 'Team', 'Em dùng ChatGPT để soạn tài liệu API cho khách.', 'ChatGPT'],
      ['X13', 'Team', 'Em dùng ChatGPT Team để soạn tài liệu.', 'ChatGPT Team'],
      [
        'N05',
        'Plus',
        'Em chưa dùng công cụ AI nào cho lập trình, cần ChatGPT Plus để viết code giao diện React.',
        'ChatGPT Plus',
      ],
    ] as const)(
      'downgrades a model CONSISTENT that only repeats the requested application: %s',
      (_probe, plan, reason, quote) => {
        expect(relationOf(deptContext('ChatGPT', plan, reason), 'CONSISTENT', quote)).toEqual(silent);
      },
    );

    it('keeps a model SILENT silent', () => {
      const context = deptContext('ChatGPT', 'Plus', 'Em dùng ChatGPT Plus để soạn tài liệu.');
      expect(relationOf(context, 'SILENT', null)).toEqual(silent);
    });

    it('keeps CONSISTENT when the reason names a different application of the same group (N02)', () => {
      const reason = 'Em đã có Google Workspace để làm việc nhóm.';
      const context = deptContext('Microsoft 365', 'Business Standard', reason, 'Google Workspace');
      expect(relationOf(context, 'CONSISTENT', 'Em đã có Google Workspace')).toEqual({
        relation: 'CONSISTENT',
        quote: 'Em đã có Google Workspace',
      });
    });

    it('downgrades usage-only denial "chưa dùng ChatGPT" to SILENT (D22-57)', () => {
      const reason = 'Em chưa dùng ChatGPT bao giờ, cần ChatGPT Plus để soạn tài liệu.';
      expect(relationOf(deptContext('ChatGPT', 'Plus', reason), 'CONTRADICTS', 'chưa dùng ChatGPT')).toEqual(silent);
    });

    it('downgrades the X03 reason that names the held plan, because the label does not carry the plan', () => {
      const context = deptContext('ChatGPT', 'Plus', 'Em đang dùng ChatGPT Team nhưng cần Plus.');
      expect(relationOf(context, 'CONSISTENT', 'ChatGPT Team')).toEqual(silent);
    });

    it('recognizes the requested application behind an alias list in the fact label', () => {
      const label = 'Microsoft 365 (aliases: M365, Office 365, O365, MS365, Office365)';
      const context = deptContext('Microsoft 365', 'Business Standard', 'Em dùng Microsoft 365 để làm báo cáo.', label);
      expect(relationOf(context, 'CONSISTENT', 'Microsoft 365')).toEqual(silent);
    });

    it('compares the fact with the Request it belongs to, not with the first Request of a ticket', () => {
      const context: AnalysisContextV2 = {
        ...wire,
        requests: [
          { ...wire.requests[0], softwareName: 'Writer', reason: 'Em dùng ChatGPT để soạn tài liệu.' },
          {
            ...wire.requests[0],
            ref: 'R002',
            softwareName: 'ChatGPT',
            planName: 'Plus',
            reason: 'Em dùng ChatGPT Plus.',
          },
        ],
        facts: [
          { id: 'F01', code: 'DEPT_HAS_EQUIVALENT', requestRef: 'R001', label: 'ChatGPT' },
          { id: 'F02', code: 'DEPT_HAS_EQUIVALENT', requestRef: 'R002', label: 'ChatGPT' },
        ],
        relationTasks: [
          { key: 'R001_F01', requestRef: 'R001', factId: 'F01' },
          { key: 'R002_F02', requestRef: 'R002', factId: 'F02' },
        ],
      };
      const relations = {
        R001_F01: { relation: 'CONSISTENT', quote: 'Em dùng ChatGPT' },
        R002_F02: { relation: 'CONSISTENT', quote: 'ChatGPT Plus' },
      };
      const readings = { ...fixture.readings, R002: { purpose: 'NO_TASK', quote: null } };
      expect(postCheck(context, { ...fixture, readings, relations })?.relations).toEqual({
        R001_F01: { relation: 'CONSISTENT', quote: 'Em dùng ChatGPT' },
        R002_F02: silent,
      });
    });

    it('still anchors the held plan when the fact label carries it (EQUIVALENT_ASSESSED)', () => {
      const usingOnly = deptContext(
        'ChatGPT',
        'Plus',
        'Em đang dùng ChatGPT Team nhưng cần Plus.',
        'ChatGPT (plan: Team)',
        'EQUIVALENT_ASSESSED',
      );
      expect(relationOf(usingOnly, 'CONSISTENT', 'ChatGPT Team')).toEqual(silent);

      const assessed = deptContext(
        'ChatGPT',
        'Plus',
        'Em đã đánh giá ChatGPT Team nhưng cần Plus.',
        'ChatGPT (plan: Team)',
        'EQUIVALENT_ASSESSED',
      );
      expect(relationOf(assessed, 'CONSISTENT', 'ChatGPT Team')).toEqual({
        relation: 'CONSISTENT',
        quote: 'ChatGPT Team',
      });
    });
  });

  describe('plan-prefix anchors in model CONSISTENT and CONTRADICTS readings', () => {
    const check = (
      softwareName: string,
      planName: string,
      label: string,
      reason: string,
      relation: 'CONSISTENT' | 'CONTRADICTS',
      quote: string,
    ) => {
      const context: AnalysisContextV2 = {
        ...wire,
        requests: [{ ...wire.requests[0], softwareName, planName, reason }],
        facts: [{ ...wire.facts[0], label }],
      };
      return postCheck(context, {
        ...fixture,
        relations: { R001_F01: { relation, quote } },
      })?.relations.R001_F01;
    };

    it('drops CONSISTENT for X08 "gọi Teams" so DUP_HELD stays ASK_MORE', () => {
      const reason = 'Em có gọi Teams với khách hàng nhưng cần Figma để dựng wireframe cho cổng nội bộ.';
      const reading = check('Figma', 'Professional', 'Canva (plan: Teams)', reason, 'CONSISTENT', reason);
      expect(reading).toEqual({ relation: 'SILENT', quote: null });

      const findings = findingsOf(
        {
          requestId: 'r-x08',
          stepId: 's-x08',
          role: 'NEED',
          ticketId: null,
          employeeId: 'ito1',
          subjectKind: 'REQUEST',
          planId: 'figma',
          planName: 'Professional',
          softwareName: 'Figma',
          businessReason: reason,
          replyNote: null,
          quantity: 1,
          facts: [
            {
              code: 'SAME_GROUP_HELD',
              source: 'system',
              label: 'Teams',
              toolName: 'Canva',
              observedAt: '2026-12-03T00:00:00Z',
            },
          ],
          policyChecks: [],
        },
        { facts: [{ factCode: 'SAME_GROUP_HELD', relation: reading!.relation }] },
      );
      expect(findings.find((item) => item.code === 'DUP_HELD')?.level).toBe('ASK_MORE');
    });

    it('drops CONSISTENT for X02 "bạn team lead"', () => {
      const reason = 'Em có bạn team lead đã dùng Jira nên cần để phối hợp xử lý sự cố.';
      expect(check('Jira', 'Standard', 'GitHub (plan: Team)', reason, 'CONSISTENT', reason)).toEqual({
        relation: 'SILENT',
        quote: null,
      });
    });

    it('keeps CONSISTENT for accented "gói Teams" (NFC and NFD)', () => {
      const nfc = 'Em đang có gói Teams nhưng cần Figma để vẽ wireframe.';
      const nfd = nfc.normalize('NFD');
      expect(check('Figma', 'Professional', 'Canva (plan: Teams)', nfc, 'CONSISTENT', 'gói Teams')).toEqual({
        relation: 'CONSISTENT',
        quote: 'gói Teams',
      });
      expect(
        check('Figma', 'Professional', 'Canva (plan: Teams)', nfd, 'CONSISTENT', 'gói Teams'.normalize('NFD')),
      ).toEqual({
        relation: 'CONSISTENT',
        quote: 'gói Teams'.normalize('NFD'),
      });
    });

    it('keeps CONSISTENT for accented "bản Team"', () => {
      const reason = 'Em đang có bản Team của GitHub nhưng cần Jira để quản lý backlog.';
      expect(check('Jira', 'Standard', 'GitHub (plan: Team)', reason, 'CONSISTENT', 'bản Team')).toEqual({
        relation: 'CONSISTENT',
        quote: 'bản Team',
      });
    });

    it('drops CONSISTENT for unaccented "goi Teams"', () => {
      const reason = 'Em dang co goi Teams nhung can Figma de ve wireframe.';
      expect(check('Figma', 'Professional', 'Canva (plan: Teams)', reason, 'CONSISTENT', 'goi Teams')).toEqual({
        relation: 'SILENT',
        quote: null,
      });
    });

    it('drops CONTRADICTS when the quote only matches unaccented "gọi Teams"', () => {
      const reason = 'Em có gọi Teams với khách hàng nhưng không dùng công cụ thiết kế nào.';
      expect(check('Figma', 'Professional', 'Canva (plan: Teams)', reason, 'CONTRADICTS', 'Em có gọi Teams')).toEqual({
        relation: 'SILENT',
        quote: null,
      });
    });

    it('keeps CONSISTENT for non-prefix anchor "Canva Teams"', () => {
      const reason = 'Em đang dùng Canva Teams nhưng cần Figma để dựng prototype.';
      expect(check('Figma', 'Professional', 'Canva (plan: Teams)', reason, 'CONSISTENT', 'Canva Teams')).toEqual({
        relation: 'CONSISTENT',
        quote: 'Canva Teams',
      });
    });
  });

  describe('SPEC 0.9b S5/S10 supplement (VD-S5m, VD-S10v, VD-S10w)', () => {
    const checkCanva = (reason: string, quote = reason) =>
      postCheck(
        {
          ...wire,
          requests: [{ ...wire.requests[0], softwareName: 'PlanBoard', planName: 'Pro', reason }],
          facts: [{ id: 'F01', code: 'SAME_GROUP_HELD', requestRef: 'R001', label: 'Canva' }],
        },
        { ...fixture, relations: { R001_F01: { relation: 'CONTRADICTS', quote } } },
      )?.relations.R001_F01;

    it.each<[string, 'CONTRADICTS' | 'SILENT']>([
      ['Ngoài Canva chưa được cấp thì em còn thiếu Figma', 'CONTRADICTS'],
      ['Em không có Canva ngoài bản Canva miễn phí', 'CONTRADICTS'],
      ['I do not have Canva except the free Canva plan', 'CONTRADICTS'],
      ['Em không có công cụ nào ngoài Canva', 'SILENT'],
      ['Ngoài Canva em không có gì', 'SILENT'],
      ['Ngoài Canva chưa có công cụ nào', 'SILENT'],
    ])('VD-S5m keeps CONTRADICTS when held tool is already denied and SILENT on true exclusion: %s', (reason, rel) => {
      expect(checkCanva(reason)).toEqual({ relation: rel, quote: rel === 'SILENT' ? null : reason });
    });

    it.each<[string, 'CONTRADICTS' | 'SILENT']>([
      ['Canva em bị thu hồi rồi', 'CONTRADICTS'],
      ['Hiện em đã bị thu hồi ghế Canva', 'CONTRADICTS'],
      ['Em đã bị thu hồi quyền dùng Canva', 'CONTRADICTS'],
      ['My Canva was already revoked', 'CONTRADICTS'],
      ['My Canva seat got revoked', 'CONTRADICTS'],
      ['Hiện bạn An đã bị thu hồi ghế Canva', 'SILENT'],
      ['Canva em sắp bị thu hồi', 'SILENT'],
      ['Her Canva seat got revoked', 'SILENT'],
    ])('VD-S10v accepts applicant revocation phrasings and silences others/pending: %s', (reason, rel) => {
      expect(checkCanva(reason)).toEqual({ relation: rel, quote: rel === 'SILENT' ? null : reason });
    });

    it.each<[string, 'CONTRADICTS' | 'SILENT']>([
      ['Canva của em đã bị thu hồi, giờ dùng lại được rồi', 'SILENT'],
      ['Canva của em đã bị thu hồi, nay đã dùng lại được', 'SILENT'],
      ['Canva của em đã bị thu hồi, chưa dùng lại được', 'CONTRADICTS'],
      ['Canva của em đã bị thu hồi, em xin cấp lại để dùng lại được', 'CONTRADICTS'],
    ])('VD-S10w treats usable-again phrasings as restored unless negated or requested: %s', (reason, rel) => {
      const quote = 'Canva của em đã bị thu hồi';
      expect(checkCanva(reason, quote)).toEqual({ relation: rel, quote: rel === 'SILENT' ? null : quote });
    });
  });

  describe('SPEC 0.10 S10 rewrite (VD-S10x..z and other-tool CONSISTENT)', () => {
    const check = (
      reason: string,
      relation: 'CONSISTENT' | 'CONTRADICTS',
      quote = reason,
      code: AnalysisContextV2['facts'][number]['code'] = 'SAME_GROUP_HELD',
    ) =>
      postCheck(
        {
          ...wire,
          requests: [{ ...wire.requests[0], softwareName: 'PlanBoard', planName: 'Pro', reason }],
          facts: [{ id: 'F01', code, requestRef: 'R001', label: 'Canva' }],
        },
        { ...fixture, relations: { R001_F01: { relation, quote } } },
      )?.relations.R001_F01;

    it.each([
      'Anh Nam chuyển phòng nên ghế Canva đã bị thu hồi',
      'Ghế Canva bị thu hồi của bạn An đang trống, em xin dùng',
      'Ghế Canva được thu hồi về kho đang còn trống nên em xin dùng',
      'Chị Hoa nghỉ thai sản và ghế Canva đã bị thu hồi',
      'Em chưa từng dùng Canva sau khi ghế của bạn An bị thu hồi',
    ])('VD-S10x keeps dev SILENT when revocation lacks explicit applicant owner: %s', (reason) => {
      expect(check(reason, 'CONTRADICTS')).toEqual({ relation: 'SILENT', quote: null });
    });

    it.each<[string, string]>([
      [
        'Em không đăng nhập được Canva vì ghế bị thu hồi, em đã xin cấp lại nhưng chưa được duyệt',
        'Em không đăng nhập được Canva vì ghế bị thu hồi',
      ],
      [
        'Em không đăng nhập được Canva vì ghế bị thu hồi, em làm phiếu này để được cấp lại',
        'Em không đăng nhập được Canva vì ghế bị thu hồi',
      ],
      [
        'Em không đăng nhập được Canva vì ghế bị thu hồi. Em đã trả lại laptop cũ cho IT.',
        'Em không đăng nhập được Canva vì ghế bị thu hồi',
      ],
      [
        'Em không đăng nhập được Canva vì ghế bị thu hồi, tuần sau sẽ được cấp lại',
        'Em không đăng nhập được Canva vì ghế bị thu hồi',
      ],
      [
        'Em không đăng nhập được Canva vì ghế bị thu hồi, ghế đó đã cấp lại cho bạn An',
        'Em không đăng nhập được Canva vì ghế bị thu hồi',
      ],
      ['Ghế Canva của em đã bị thu hồi, em đã xin cấp lại nhưng chưa được duyệt', 'Ghế Canva của em đã bị thu hồi'],
      ['My Canva seat was revoked and has not been restored', 'My Canva seat was revoked and has not been restored'],
    ])(
      'VD-S10y keeps CONTRADICTS when restoration is requested, future, or for another target: %s',
      (reason, quote) => {
        expect(check(reason, 'CONTRADICTS', quote)).toEqual({ relation: 'CONTRADICTS', quote });
      },
    );

    it.each<[string, AnalysisContextV2['facts'][number]['code'], 'CONSISTENT' | 'CONTRADICTS']>([
      ['Em sợ trễ hạn vì không mở được Canva do ghế bị thu hồi', 'SAME_GROUP_HELD', 'CONTRADICTS'],
      ['Em sợ không kịp vì ghế Canva của em đã bị thu hồi', 'SAME_GROUP_HELD', 'CONTRADICTS'],
      ['Vi mot so ly do em khong mo duoc Canva do ghe bi thu hoi', 'SAME_GROUP_HELD', 'CONTRADICTS'],
      ['I changed teams so cannot open Canva as the seat was revoked', 'SAME_GROUP_HELD', 'CONTRADICTS'],
      ['Em chưa dùng thử Canva vì ghế bị thu hồi', 'EQUIVALENT_ASSESSED', 'CONTRADICTS'],
      ['Em đã dùng thử Canva trước khi ghế Canva của em bị thu hồi', 'EQUIVALENT_ASSESSED', 'CONSISTENT'],
    ])('VD-S10z keeps prior behavior for unrelated fear/so and EQUIVALENT_ASSESSED: %s', (reason, code, rel) => {
      expect(check(reason, rel, reason, code)).toEqual({ relation: rel, quote: reason });
    });

    it('keeps AI CONSISTENT when another tool was revoked and held tool is needed (item 6)', () => {
      const reason = 'Ghế Figma bị thu hồi nên em cần Canva';
      expect(check(reason, 'CONSISTENT')).toEqual({ relation: 'CONSISTENT', quote: reason });
    });

    it.each([
      'Em không có Canva Pro ngoài bản Canva miễn phí',
      'Em không có ghế Canva nào ngoài bản Canva miễn phí',
      'Canva em không có ngoài bản Canva dùng thử',
      'Ngoài Canva chưa được IT cấp thì em còn thiếu Figma',
      'Ngoài Canva đang thiếu thì em cũng chưa có Figma',
      'Em không còn Canva để dùng trừ bản Canva miễn phí',
    ])('VD-S5n keeps CONTRADICTS when clause lacks a general tool denial: %s', (reason) => {
      expect(check(reason, 'CONTRADICTS')).toEqual({ relation: 'CONTRADICTS', quote: reason });
    });
  });
});
